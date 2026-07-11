import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://127.0.0.1:5000";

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

    // 2. Parse request body
    const body = await request.json();
    const { prompt, framework } = body;

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    // 3. Call Express backend to get generation
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120_000); // 2 min total timeout

    let response: Response;
    try {
      response = await fetch(`${BACKEND_URL}/api/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt, framework }),
        signal: controller.signal,
      });
    } catch (fetchErr) {
      clearTimeout(timeoutId);
      const msg =
        fetchErr instanceof Error ? fetchErr.message : "Backend unreachable";
      return NextResponse.json(
        { error: `Backend connection failed: ${msg}` },
        { status: 502 }
      );
    }

    if (!response.ok) {
      clearTimeout(timeoutId);
      const errorMsg = await response.text();
      return NextResponse.json(
        { error: errorMsg || "Generation failed at backend" },
        { status: response.status }
      );
    }

    // 4. Manually proxy the SSE stream to avoid undici "Error in input stream"
    //    when Next.js directly forwards response.body on long-running connections.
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
          // If the backend stream errors, send an SSE error event instead of crashing
          const errMsg =
            err instanceof Error ? err.message : "Stream interrupted";
          console.error("SSE proxy stream error:", errMsg);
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
      },
    });
  } catch (error: unknown) {
    console.error("API proxy /api/generate error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

