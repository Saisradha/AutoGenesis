import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { projectId, prompt, memoryItems, agentMode } = await request.json();
    if (!projectId || !prompt) {
      return NextResponse.json({ error: "projectId and prompt are required" }, { status: 400 });
    }

    // Call Express orchestrate endpoint
    const response = await backendFetch("/api/ai/orchestrate", {
      method: "POST",
      body: { projectId, prompt, memoryItems, agentMode },
    });

    if (!response.ok) {
      const errorMsg = await response.text();
      return NextResponse.json({ error: errorMsg }, { status: response.status });
    }

    // Proxy the stream back to client
    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();

    let textBuffer = "";
    let orchestrationResult: any = null;

    const stream = new ReadableStream({
      async start(controller) {
        if (!reader) {
          controller.close();
          return;
        }

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            controller.enqueue(encoder.encode(chunk));

            // Parse chunk to capture the completed payload for database indexing
            textBuffer += chunk;
            const rawLines = textBuffer.split("\n");
            textBuffer = rawLines.pop() || "";

            for (const line of rawLines) {
              const trimmed = line.trim();
              if (trimmed.startsWith("data: ")) {
                const jsonStr = trimmed.slice(6).trim();
                if (jsonStr && jsonStr !== "[DONE]") {
                  try {
                    const event = JSON.parse(jsonStr);
                    if (event.type === "complete" && event.result) {
                      orchestrationResult = event.result;
                    }
                  } catch {}
                }
              }
            }
          }

          // Flush trailing buffer
          if (textBuffer.trim().startsWith("data: ")) {
            const jsonStr = textBuffer.trim().slice(6).trim();
            if (jsonStr && jsonStr !== "[DONE]") {
              try {
                const event = JSON.parse(jsonStr);
                if (event.type === "complete" && event.result) {
                  orchestrationResult = event.result;
                }
              } catch {}
            }
          }

          // If orchestration completed successfully, insert task record into Supabase
          if (orchestrationResult) {
            const filesChangedSummary = (orchestrationResult.files || []).map((f: any) => ({
              path: f.path,
              action: f.action,
              linesAdded: f.stats?.linesAdded || 0,
              linesRemoved: f.stats?.linesRemoved || 0,
            }));

            // Build snapshot map
            const snapshotSummary = (orchestrationResult.files || []).map((f: any) => ({
              path: f.path,
              content: f.beforeContent,
            }));

            const { data, error } = await supabase
              .from("ai_task_history")
              .insert({
                project_id: projectId,
                prompt,
                mode: orchestrationResult.mode || "edit",
                status: "pending",
                files_changed: filesChangedSummary,
                snapshot: snapshotSummary,
                agent_mode: agentMode,
              })
              .select("id")
              .single();

            if (error) {
              console.error("Failed to insert ai_task_history:", error.message);
            } else if (data) {
              // Write a trailing progress chunk containing the taskId
              const metaEvent = `data: ${JSON.stringify({ type: "meta", taskId: data.id })}\n\n`;
              controller.enqueue(encoder.encode(metaEvent));
            }
          }

          controller.close();
        } catch (err: any) {
          controller.error(err);
        }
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
    console.error("API proxy /api/ai/orchestrate error:", error);
    return handleBackendError(error);
  }
}
