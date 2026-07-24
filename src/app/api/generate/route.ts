import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

export async function POST(request: Request) {
  try {
    // 1. Authenticate user
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Parse request body
    const body = await request.json();
    const { prompt, framework } = body;

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    // 3. Call Express backend to get generation
    const controller = new AbortController();
    let timeoutId = setTimeout(() => controller.abort(), 300_000); // 5 min timeout for LLM generation

    // Link request cancellation signal to controller
    request.signal.addEventListener("abort", () => {
      clearTimeout(timeoutId);
      controller.abort();
    });

    const response = await backendFetch("/api/generate", {
      method: "POST",
      body: { prompt, framework },
      signal: controller.signal,
    });

    if (!response.ok) {
      clearTimeout(timeoutId);
      const errorMsg = await response.text();
      return NextResponse.json(
        { error: errorMsg || "Generation failed at backend" },
        { status: response.status }
      );
    }

    // 4. Manually proxy the SSE stream to avoid undici "Error in input stream"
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

            // Reset timeout on every incoming backend chunk / heartbeat
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => controller.abort(), 300_000);

            streamController.enqueue(value);
          }
        } catch (err) {
          const isAborted = controller.signal.aborted || request.signal.aborted;
          const errMsg = err instanceof Error ? err.message : "Stream interrupted";
          if (!isAborted) {
            console.error("SSE proxy stream error:", errMsg);
          }
          const errorEvent = `data: ${JSON.stringify({
            type: "error",
            message: isAborted ? "Generation timed out or was cancelled." : `Stream interrupted: ${errMsg}`,
          })}\n\n`;
          try {
            streamController.enqueue(encoder.encode(errorEvent));
          } catch {}
        } finally {
          clearTimeout(timeoutId);
          backendReader.releaseLock();
          try {
            streamController.close();
          } catch {}
        }
      },
      cancel() {
        clearTimeout(timeoutId);
        controller.abort();
        backendReader.cancel().catch(() => {});
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error: unknown) {
    console.error("API proxy /api/generate error:", error);
    return handleBackendError(error);
  }
}
