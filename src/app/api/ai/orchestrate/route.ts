import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";
import { runAutonomousOrchestration } from "@/lib/autonomousOrchestrator";

export const maxDuration = 300;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    if (!projectId) {
      return NextResponse.json({ error: "projectId is required" }, { status: 400 });
    }

    try {
      const response = await backendFetch(`/api/ai/orchestrate/active?projectId=${encodeURIComponent(projectId)}`);
      if (response && response.ok) {
        const data = await response.json();
        return NextResponse.json(data);
      }
    } catch {
      // Backend not running or offline
    }
    return NextResponse.json({ active: false });
  } catch {
    return NextResponse.json({ active: false });
  }
}

export async function POST(request: Request) {
  try {
    let supabase: any = null;
    let user: any = null;
    try {
      supabase = await createClient();
      const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
      user = data?.user || null;
    } catch (e) {
      console.warn("Supabase client unavailable in orchestrate:", e);
    }

    const correlationId =
      request.headers.get("x-correlation-id") ||
      request.headers.get("x-request-id") ||
      `corr_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

    const { projectId, prompt, memoryItems, agentMode, executionId, currentFiles } = await request.json();
    if (!projectId && !executionId) {
      return NextResponse.json({ error: "projectId or executionId is required" }, { status: 400, headers: { "X-Correlation-Id": correlationId } });
    }

    // Enforce project authorization for isolation safely
    if (projectId && user && supabase && !projectId.startsWith("local-") && !projectId.startsWith("demo-")) {
      try {
        const { data: project } = await supabase
          .from("projects")
          .select("id, user_id")
          .eq("id", projectId)
          .maybeSingle();
        if (project && project.user_id && project.user_id !== user.id) {
          return NextResponse.json(
            { error: "Forbidden: You do not have access to this project." },
            { status: 403, headers: { "X-Correlation-Id": correlationId } }
          );
        }
      } catch {}
    }

    // 1. Attempt calling Express backend if available
    let response: Response | null = null;
    try {
      response = await backendFetch("/api/ai/orchestrate", {
        method: "POST",
        headers: { "X-Correlation-Id": correlationId },
        body: { projectId, prompt, memoryItems, agentMode, executionId },
      });
    } catch (fetchErr) {
      console.warn(`[${correlationId}] Backend orchestrator unavailable, engaging autonomous cloud stream:`, fetchErr);
    }

    // 2. If backend succeeded, proxy the backend stream
    if (response && response.ok && response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const encoder = new TextEncoder();

      let textBuffer = "";
      let orchestrationResult: any = null;

      const stream = new ReadableStream({
        async start(controller) {
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;

              const chunk = decoder.decode(value, { stream: true });
              controller.enqueue(encoder.encode(chunk));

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

            if (orchestrationResult && projectId) {
              const filesChangedSummary = (orchestrationResult.files || []).map((f: any) => ({
                path: f.path,
                action: f.action,
                linesAdded: f.stats?.linesAdded || 0,
                linesRemoved: f.stats?.linesRemoved || 0,
              }));

              const snapshotSummary = (orchestrationResult.files || []).map((f: any) => ({
                path: f.path,
                content: f.beforeContent,
              }));

              let insertedTaskId: string | undefined = undefined;
              try {
                const { data } = await supabase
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
                if (data) insertedTaskId = data.id;
              } catch {}

              if (insertedTaskId) {
                const metaEvent = `data: ${JSON.stringify({ type: "meta", taskId: insertedTaskId })}\n\n`;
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
          "X-Correlation-Id": correlationId,
        },
      });
    }

    // 3. Fallback: Standalone Cloud Autonomous Stream (Supports OpenRouter API or built-in engine)
    const execId = executionId || `orch_cloud_${Date.now()}`;
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "init", executionId: execId, projectId, status: "running" })}\n\n`));

          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: "progress",
                step: "analyzing",
                message: "Analyzing workspace files and requested modifications...",
                executionId: execId,
              })}\n\n`
            )
          );
          await new Promise((r) => setTimeout(r, 250));

          // Fetch current project files from request payload or database
          let existingFiles: Array<{ path: string; content: string }> = [];
          if (Array.isArray(currentFiles) && currentFiles.length > 0) {
            existingFiles = currentFiles;
          } else if (projectId && supabase) {
            try {
              const { data: dbFiles } = await supabase
                .from("files")
                .select("path, content")
                .eq("project_id", projectId);
              if (dbFiles && Array.isArray(dbFiles)) {
                existingFiles = dbFiles;
              }
            } catch {}
          }

          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: "progress",
                step: "planning",
                message: "Synthesizing code modifications and feature updates...",
                executionId: execId,
              })}\n\n`
            )
          );
          await new Promise((r) => setTimeout(r, 350));

          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: "progress",
                step: "generating",
                message: "Generating code patches...",
                executionId: execId,
              })}\n\n`
            )
          );

          const result = await runAutonomousOrchestration(prompt, existingFiles, agentMode || "software-engineer");

          let taskId: string | undefined = undefined;
          if (projectId) {
            try {
              const { data: taskData } = await supabase
                .from("ai_task_history")
                .insert({
                  project_id: projectId,
                  prompt,
                  mode: result.mode || "edit",
                  status: "pending",
                  files_changed: result.files.map((f) => ({ path: f.path, action: f.action })),
                  snapshot: result.files.map((f) => ({ path: f.path, content: f.beforeContent || "" })),
                  agent_mode: agentMode || "software-engineer",
                })
                .select("id")
                .single();
              if (taskData) taskId = taskData.id;
            } catch (dbErr) {
              console.warn("Could not insert ai_task_history:", dbErr);
            }
          }

          if (taskId) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "meta", taskId })}\n\n`));
          }

          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "complete", result, executionId: execId })}\n\n`));
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        } catch (streamErr: any) {
          console.error("Autonomous cloud orchestrator stream error:", streamErr);
          const errMsg = streamErr instanceof Error ? streamErr.message : "Orchestration failed";
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "error", message: errMsg })}\n\n`));
        } finally {
          try {
            controller.close();
          } catch {}
        }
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
    console.error("API proxy /api/ai/orchestrate error:", error);
    return handleBackendError(error);
  }
}
