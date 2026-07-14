import { NextResponse } from "next/server";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://127.0.0.1:5000";

interface BackendFetchOptions extends Omit<RequestInit, "body"> {
  body?: any;
}

/**
 * Utility to fetch from the Express backend with robust error handling and friendly error messages.
 */
export async function backendFetch(
  path: string,
  options: BackendFetchOptions = {}
): Promise<Response> {
  const url = `${BACKEND_URL}${path}`;
  const { body, headers, ...restOptions } = options;

  const fetchHeaders: HeadersInit = {
    "Content-Type": "application/json",
    ...headers,
  };

  try {
    const response = await fetch(url, {
      ...restOptions,
      headers: fetchHeaders,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    return response;
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`Backend fetch failed for URL: ${url}. Error:`, error);
    
    // Throw a specific error that the caller can identify or format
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
