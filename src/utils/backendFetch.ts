import { NextResponse } from "next/server";

export function getBackendUrl(): string {
  // Explicit server-side backend URL takes top precedence
  if (process.env.BACKEND_URL) {
    const trimmed = process.env.BACKEND_URL.replace(/\/+$/, "");
    if (trimmed && (process.env.NODE_ENV !== "production" || (!trimmed.includes("127.0.0.1") && !trimmed.includes("localhost")))) {
      return trimmed;
    }
  }

  // Public backend URL configured for external microservice
  const raw = process.env.NEXT_PUBLIC_BACKEND_URL;
  if (raw) {
    const trimmed = raw.replace(/\/+$/, "");
    if (
      trimmed &&
      !trimmed.includes("autogenesis-backend-production.up.railway.app") &&
      (process.env.NODE_ENV !== "production" || (!trimmed.includes("127.0.0.1") && !trimmed.includes("localhost")))
    ) {
      return trimmed;
    }
  }

  // Local development fallback
  if (process.env.NODE_ENV !== "production") {
    return "http://127.0.0.1:5000";
  }

  // Production: Do NOT silently point to localhost/127.0.0.1
  return "";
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

    // On local machine or local Wi-Fi LAN, target Express backend port 5000
    if (isLocalOrLan) {
      return `http://${hostname}:5000`;
    }

    // In production, check if an explicit public HTTPS backend is configured
    const raw = process.env.NEXT_PUBLIC_BACKEND_URL;
    if (
      raw &&
      !raw.includes("autogenesis-backend-production.up.railway.app") &&
      !raw.includes("127.0.0.1") &&
      !raw.includes("localhost")
    ) {
      return raw.replace(/\/+$/, "");
    }

    // In production without separate backend, use same-origin relative URLs
    return window.location.origin;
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
  const correlationId =
    (headers as Record<string, string>)?.[`X-Correlation-Id`] ||
    (headers as Record<string, string>)?.[`x-correlation-id`] ||
    `corr_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

  const fetchHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Correlation-Id": correlationId,
    ...((headers as Record<string, string>) || {}),
  };

  const baseUrl = getBackendUrl();
  if (!baseUrl) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AI backend microservice is not configured for this cloud deployment.");
    }
    throw new Error("Backend connection failed (Empty URL). Please verify that the backend server is running.");
  }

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
 * Provides user-friendly categorized messages rather than raw stack traces.
 */
export function handleBackendError(error: unknown) {
  const rawMsg = error instanceof Error ? error.message : typeof error === "string" ? error : "Internal Server Error";
  
  const lower = rawMsg.toLowerCase();
  if (lower.includes("not configured")) {
    return NextResponse.json(
      { error: "AI backend is not configured for this deployment." },
      { status: 503 }
    );
  }

  if (lower.includes("aborted") || lower.includes("timeout") || lower.includes("timed out")) {
    return NextResponse.json(
      { error: "The AI generation request timed out. Please retry." },
      { status: 504 }
    );
  }

  if (rawMsg.includes("Backend connection failed") || rawMsg.includes("ECONNREFUSED") || rawMsg.includes("fetch failed")) {
    return NextResponse.json(
      { error: "AI backend is currently unreachable. Please try again." },
      { status: 502 }
    );
  }

  return NextResponse.json(
    { error: error instanceof Error ? error.message : "Internal Server Error" },
    { status: 500 }
  );
}
