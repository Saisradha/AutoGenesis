import { NextResponse } from "next/server";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://127.0.0.1:5000";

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

  const primaryUrl = `${BACKEND_URL}${path}`;
  
  // Alternative fallback hostname in case IPv4 / IPv6 alias fails in Windows / Node fetch
  const fallbackHost = BACKEND_URL.includes("127.0.0.1")
    ? BACKEND_URL.replace("127.0.0.1", "localhost")
    : BACKEND_URL.replace("localhost", "127.0.0.1");
  const fallbackUrl = `${fallbackHost}${path}`;

  const urlsToTry = [primaryUrl, fallbackUrl];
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

  // Quick retry on primary URL after a tiny delay if initial attempts failed
  try {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return await fetch(primaryUrl, {
      ...restOptions,
      headers: fetchHeaders,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch (finalErr) {
    if (restOptions.signal?.aborted || (finalErr instanceof Error && (finalErr.name === "AbortError" || finalErr.message.includes("aborted")))) {
      throw finalErr;
    }
    const errToReport = finalErr || lastError;
    const msg = errToReport instanceof Error ? errToReport.message : String(errToReport);
    console.error(`Backend fetch failed for URL: ${primaryUrl}. Error:`, errToReport);

    throw new Error(
      `Backend connection failed (${msg}). Please verify that the backend server is running and accessible at ${BACKEND_URL}`
    );
  }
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
