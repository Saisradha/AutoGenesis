import { NextResponse } from "next/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

export async function GET() {
  try {
    const response = await backendFetch("/health", {
      method: "GET",
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) {
      return NextResponse.json({ status: "offline", error: "Backend not ready" }, { status: 503 });
    }

    const data = await response.json();
    return NextResponse.json({ status: "ok", backend: data });
  } catch (error: unknown) {
    return handleBackendError(error);
  }
}
