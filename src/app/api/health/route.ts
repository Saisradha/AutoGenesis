import { NextResponse } from "next/server";
import { backendFetch, getBackendUrl } from "@/utils/backendFetch";

export async function GET() {
  const backendUrl = getBackendUrl();

  // If no separate microservice URL is configured (e.g. on Vercel deployment),
  // AutoGenesis operates in resilient autonomous-cloud mode with built-in synthesis.
  if (!backendUrl) {
    return NextResponse.json({
      status: "ok",
      mode: "autonomous-cloud",
      healthy: true,
      timestamp: new Date().toISOString(),
    });
  }

  try {
    const response = await backendFetch("/health", {
      method: "GET",
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { status: "offline", error: "Backend service returned non-200 status" },
        { status: 503 }
      );
    }

    const data = await response.json();
    return NextResponse.json({
      status: "ok",
      mode: "dedicated-backend",
      backend: data,
    });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      {
        status: "offline",
        error:
          process.env.NODE_ENV === "production"
            ? "External AI backend microservice is currently unreachable."
            : `Local development backend is not running at ${backendUrl}`,
        detail: errMsg,
      },
      { status: 502 }
    );
  }
}
