import { NextResponse } from "next/server";

export function getBackendUrl(): string {
  if (process.env.BACKEND_URL) {
    return process.env.BACKEND_URL.replace(/\/+$/, "");
  }
  const raw = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:5000";
  if (process.env.NODE_ENV !== "production" || raw.includes("autogenesis-backend-production.up.railway.app")) {
    return "http://127.0.0.1:5000";
  }
  return raw.replace(/\/+$/, "");
}

export function getClientBackendUrl(): string {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    const isLocalOrLan =
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname.startsWith("192.168.") ||
      hostname.startsWith("10.") ||
      hostname.startsWith("172.") ||
      hostname.endsWith(".local");

    const raw = process.env.NEXT_PUBLIC_BACKEND_URL || "";
    if (
      isLocalOrLan ||
      !raw ||
      raw.includes("autogenesis-backend-production.up.railway.app") ||
      raw.includes("127.0.0.1") ||
      raw.includes("localhost")
    ) {
      return `http://${hostname}:5000`;
    }
    return raw.replace(/\/+$/, "");
  }
  return getBackendUrl();
}

interface BackendFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

/**
 * Utility to fetch from the Express backend with robust error handling and friendly error messages.
 */
export async function backendFetch(
  path: string,
  options: BackendFetchOptions = {}
): Promise<Response> {
  const { body, headers, ...restOptions } = options;

  const fetchHeaders: HeadersInit = {
    "Content-Type": "application/json",
    ...headers,
  };

  const baseUrl = getBackendUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const primaryUrl = `${baseUrl}${normalizedPath}`;
  
  // Alternative fallback hostname in case IPv4 / IPv6 alias fails in Windows / Node fetch
  const fallbackHost = baseUrl.includes("127.0.0.1")
    ? baseUrl.replace("127.0.0.1", "localhost")
    : baseUrl.includes("localhost")
    ? baseUrl.replace("localhost", "127.0.0.1")
    : null;
  const fallbackUrl = fallbackHost ? `${fallbackHost}${normalizedPath}` : null;

  const urlsToTry = fallbackUrl ? [primaryUrl, fallbackUrl] : [primaryUrl];
  let lastError: unknown = null;

  for (const url of urlsToTry) {
    if (restOptions.signal?.aborted) {
      throw new Error("This operation was aborted");
    }
    try {
      const response = await fetch(url, {
        ...restOptions,
        headers: fetchHeaders,
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
      });
      return response;
    } catch (error: unknown) {
      lastError = error;
      if (restOptions.signal?.aborted || (error instanceof Error && (error.name === "AbortError" || error.message.includes("aborted")))) {
        throw error;
      }
    }
  }

  if (restOptions.signal?.aborted) {
    throw new Error("This operation was aborted");
  }

  // Retry loop for transient connection failures during server startup (ECONNREFUSED)
  const retryDelays = [300, 700, 1500];
  for (let i = 0; i < retryDelays.length; i++) {
    try {
      await new Promise((resolve) => setTimeout(resolve, retryDelays[i]));
      return await fetch(primaryUrl, {
        ...restOptions,
        headers: fetchHeaders,
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
      });
    } catch (retryErr) {
      lastError = retryErr;
      if (restOptions.signal?.aborted || (retryErr instanceof Error && (retryErr.name === "AbortError" || retryErr.message.includes("aborted")))) {
        throw retryErr;
      }
    }
  }

  const errToReport = lastError;
  const msg = errToReport instanceof Error ? errToReport.message : String(errToReport);
  console.error(`Backend fetch failed after retries for URL: ${primaryUrl}. Error:`, errToReport);

  throw new Error(
    `Backend connection failed (${msg}). Please verify that the backend server is running and accessible at ${baseUrl}`
  );
}

/**
 * Standard error response helper for API routes calling the backend.
 */
export function handleBackendError(error: unknown) {
  const message = error instanceof Error ? error.message : "Internal Server Error";
  const isConnectionFailure = message.includes("Backend connection failed");
  
  return NextResponse.json(
    { error: message },
    { status: isConnectionFailure ? 502 : 500 }
  );
}
