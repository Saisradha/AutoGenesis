import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Public Safe Auth Diagnostic Endpoint
 *
 * Verifies Supabase authentication endpoint accessibility and latency
 * WITHOUT leaking any secrets, service keys, tokens, or credentials.
 */
export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const hasUrl = !!supabaseUrl && supabaseUrl.startsWith("https://");
  const hasAnonKey = !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!hasUrl) {
    return NextResponse.json(
      {
        status: "misconfigured",
        healthy: false,
        message: "NEXT_PUBLIC_SUPABASE_URL is missing or invalid.",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }

  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
  const startTime = Date.now();
  try {
    const healthTarget = `${supabaseUrl}/auth/v1/health`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const res = await fetch(healthTarget, {
      signal: controller.signal,
      cache: "no-store",
      headers: anonKey ? { apikey: anonKey } : undefined,
    });
    clearTimeout(timeoutId);

    const latencyMs = Date.now() - startTime;
    const isHealthy = res.ok || res.status === 200;

    return NextResponse.json({
      status: isHealthy ? "healthy" : "degraded",
      healthy: isHealthy,
      httpStatus: res.status,
      latencyMs,
      hasAnonKey,
      authProviderStatus: isHealthy ? "operational" : "unexpected_response",
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    const latencyMs = Date.now() - startTime;
    const isTimeout = err?.name === "AbortError" || String(err).includes("aborted");

    return NextResponse.json(
      {
        status: "unreachable",
        healthy: false,
        isTimeout,
        latencyMs,
        hasAnonKey,
        error: isTimeout
          ? "Supabase Auth healthcheck timed out after 4000ms"
          : "Network unreachable or DNS failure",
        advice:
          "Check your internet connection or verify if your Supabase project is active or paused in the Supabase dashboard.",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
