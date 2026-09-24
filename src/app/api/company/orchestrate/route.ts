import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

export async function POST(request: Request) {
  try {
    // 1. Authenticate user
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const correlationId =
      request.headers.get("x-correlation-id") ||
      request.headers.get("x-request-id") ||
      `corr_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

    // 2. Parse request body
    const body = await request.json();
    const { projectId, prompt } = body;

    if (!projectId || !prompt) {
      return NextResponse.json(
        { error: "projectId and prompt are required" },
        { status: 400, headers: { "X-Correlation-Id": correlationId } }
      );
    }

    // 3. Call Express backend to get generation
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 300_000); // 5 min timeout for full multi-agent sprint execution

    let response: Response;
    try {
      response = await backendFetch("/api/company/orchestrate", {
        method: "POST",
        headers: { "X-Correlation-Id": correlationId },
        body: { projectId, prompt },
        signal: controller.signal,
      });
    } catch (fetchErr: any) {
      clearTimeout(timeoutId);
      return handleBackendError(fetchErr);
    }

    if (!response.ok) {
      clearTimeout(timeoutId);
      const errorMsg = await response.text();
      return NextResponse.json(
        { error: errorMsg || "Company orchestration failed at backend" },
        { status: response.status }
      );
    }

    // 4. Proxy the SSE stream
    const backendReader = response.body?.getReader();
    if (!backendReader) {
      clearTimeout(timeoutId);
      return NextResponse.json(
        { error: "No response body from backend" },
        { status: 502 }
      );
    }

    const stream = new ReadableStream({
      async start(streamController) {
        const encoder = new TextEncoder();
        try {
          while (true) {
            const { done, value } = await backendReader.read();
            if (done) break;
            streamController.enqueue(value);
          }
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : "Stream interrupted";
          console.error("Company SSE proxy stream error:", errMsg);
          const errorEvent = `data: ${JSON.stringify({
            type: "error",
            message: `Stream interrupted: ${errMsg}`,
          })}\n\n`;
          streamController.enqueue(encoder.encode(errorEvent));
        } finally {
          clearTimeout(timeoutId);
          backendReader.releaseLock();
          streamController.close();
        }
      },
      cancel() {
        clearTimeout(timeoutId);
        backendReader.cancel().catch(() => {});
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "X-Correlation-Id": correlationId,
      },
    });
  } catch (error: unknown) {
    console.error("API proxy /api/company/orchestrate error:", error);
    return handleBackendError(error);
  }
}
