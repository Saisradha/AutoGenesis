import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";
import { extractRequirements } from "@/lib/ai/stackDetector";
import { generateProjectWithLLM, type LLMStreamEvent } from "@/lib/ai/llmProvider";
import { validateGeneratedProject } from "@/lib/ai/codeValidator";
import { runSelfRepairLoop } from "@/lib/ai/repairEngine";
import { createGenerationIdentity } from "@/lib/ai/fingerprint";
import { TransactionalGenerationWorkspace } from "@/lib/ai/transactionalWorkspace";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Executes direct serverless LLM generation pipeline with streaming SSE,
 * automated multi-stack validation, and bounded self-repair.
 *
 * Enforces Non-Negotiable Rules #1, #2, #4, #5, #7, #12, #13, #14:
 * - Real LLM generation is the sole code synthesis path.
 * - ZERO random template fallbacks.
 * - Strict stack fidelity (Python requests generate Python; Java requests generate Java).
 * - Full validation and repair loop.
 */
function streamDirectLLMGeneration(
  prompt: string,
  framework: string,
  projectId?: string,
  userId?: string,
  correlationId?: string,
  synthesisPrompt = prompt
) {
  const encoder = new TextEncoder();
  const identity = createGenerationIdentity(projectId || "anonymous", prompt, correlationId);
  const generationId = identity.generationId;
  const promptHash = identity.promptHash;
  const spec = extractRequirements(prompt, framework);

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (eventData: Record<string, any>) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(eventData)}\n\n`));
        } catch {
          // Controller might already be closed
        }
      };

      try {
        sendEvent({
          type: "status",
          stage: "planning",
          message: `Requirements extracted: Stack = ${spec.language} (${spec.backend || spec.frontend || "Core"}) | Domain = ${spec.domain}`,
          generationId,
        });

        // 1. Pure LLM Generation
        const generatedResult = await generateProjectWithLLM(synthesisPrompt, spec, {
          generationId,
          projectId,
          userId,
          onEvent: (event: LLMStreamEvent) => {
            if (event.type === "status") {
              sendEvent({
                type: "status",
                stage: event.stage || "generating",
                message: event.message,
                model: event.model,
                generationId,
              });
            } else if (event.type === "token") {
              sendEvent({
                type: "token",
                content: event.content,
                generationId,
              });
            }
          },
        });

        sendEvent({
          type: "status",
          stage: "writing",
          message: `Validating ${generatedResult.files.length} generated files against target stack (${spec.language})...`,
          generationId,
        });

        // 2. Automated Multi-Stack Validation (Rule #12)
        let validation = validateGeneratedProject(spec, generatedResult.files);
        let finalProject = generatedResult;

        // 3. Self-Repair Loop if validation issues found (Rule #13)
        if (!validation.valid) {
          sendEvent({
            type: "status",
            stage: "repairing",
            message: `Validation found discrepancies: ${validation.issues.map((i) => i.message).join("; ")}. Triggering AI repair pass...`,
            generationId,
          });

          const repairResult = await runSelfRepairLoop(generatedResult, spec, validation, {
            maxAttempts: 2,
            onProgress: (attempt, msg) => {
              sendEvent({
                type: "status",
                stage: "repairing",
                message: msg,
                generationId,
              });
            },
          });

          finalProject = repairResult.project;
          validation = repairResult.finalValidation;
        }

        // 4. Transactional Generation Workspace Quality Gate (Contract, Stack, Semantic Relevance, Provenance)
        const workspace = new TransactionalGenerationWorkspace({
          projectId: projectId || "anonymous",
          generationId,
          userId: userId || "anonymous",
          prompt,
          framework,
          provider: "openrouter",
          model: finalProject.modelUsed || "openai/gpt-4o-mini",
        });
        workspace.stageFiles(finalProject.files);

        const qualityGate = workspace.verifyAndPromote();

        if (qualityGate.passed && qualityGate.promotedFiles) {
          sendEvent({
            type: "complete",
            projectName: finalProject.projectName,
            description: finalProject.description,
            steps: finalProject.steps,
            files: qualityGate.promotedFiles,
            model: finalProject.modelUsed,
            generationId,
            promptHash,
            provenance: qualityGate.provenance,
          });
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        } else {
          // Non-negotiable: Never fake success or fall back to templates
          const errorMsg = `Code generation quality gate failed: ${qualityGate.error}`;
          sendEvent({
            type: "error",
            stage: "failed",
            message: errorMsg,
            generationId,
            promptHash,
          });
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        }
      } catch (err: any) {
        console.error(`[${generationId}] Generation stream error:`, err);
        const errMsg = err instanceof Error ? err.message : "Code generation failed.";
        sendEvent({
          type: "error",
          stage: "failed",
          message: errMsg,
          generationId,
        });
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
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
      "X-Correlation-Id": generationId,
    },
  });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || user.is_anonymous) return NextResponse.json({ error: "Sign in to generate a project." }, { status: 401 });

    // 2. Parse request body
    const correlationId =
      request.headers.get("x-correlation-id") ||
      request.headers.get("x-request-id") ||
      `corr_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

    const body = await request.json();
    const { prompt, framework, projectId } = body;

    if (typeof prompt !== "string" || !prompt.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400, headers: { "X-Correlation-Id": correlationId } });
    }

    const planning = body.planning;
    if (planning != null && (typeof planning.prd !== "string" || typeof planning.plan !== "string" ||
        planning.prd.length + planning.plan.length > 128000)) return NextResponse.json({ error: "Invalid planning documents." }, { status: 400 });
    const synthesisPrompt = planning ? [prompt, "Product requirements", planning.prd, "Implementation plan", planning.plan].join("\n\n") : prompt;

    if (typeof projectId !== "string" || !projectId) return NextResponse.json({ error: "Select a saved project." }, { status: 400 });
    const { data: project, error } = await supabase.from("projects").select("id")
      .eq("id", projectId).eq("user_id", user.id).maybeSingle();
    if (error) return NextResponse.json({ error: "Project access could not be verified." }, { status: 503 });
    if (!project) return NextResponse.json({ error: "Project unavailable." }, { status: 403 });

    // 4. Try backend service if active; otherwise use direct serverless LLM generation pipeline
    const controller = new AbortController();
    let timeoutId = setTimeout(() => controller.abort(), 300_000);

    request.signal.addEventListener("abort", () => {
      clearTimeout(timeoutId);
      controller.abort();
    });

    let response: Response | null = null;
    try {
      response = await backendFetch("/api/generate", {
        method: "POST",
        headers: { "X-Correlation-Id": correlationId },
        body: { prompt, planning, framework, projectId, userId: user?.id },
        signal: controller.signal,
      });
    } catch {
      // Backend unavailable; directly stream real LLM generation
      clearTimeout(timeoutId);
      return streamDirectLLMGeneration(prompt, framework || "auto", projectId, user?.id, correlationId, synthesisPrompt);
    }

    if (!response || !response.ok) {
      clearTimeout(timeoutId);
      if (response && response.status < 500) {
        return NextResponse.json({ error: response.status === 429 ? "Generation is rate limited." : "The workspace service declined this request." },
          { status: response.status >= 400 ? response.status : 502 });
      }
      return streamDirectLLMGeneration(prompt, framework || "auto", projectId, user?.id, correlationId, synthesisPrompt);
    }

    // Proxy SSE stream from Express backend
    const backendReader = response.body?.getReader();
    if (!backendReader) {
      clearTimeout(timeoutId);
      return streamDirectLLMGeneration(prompt, framework || "auto", projectId, user?.id, correlationId, synthesisPrompt);
    }

    const stream = new ReadableStream({
      async start(streamController) {
        const encoder = new TextEncoder();
        try {
          while (true) {
            const { done, value } = await backendReader.read();
            if (done) break;

            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => controller.abort(), 300_000);

            streamController.enqueue(value);
          }
        } catch (err) {
          const isAborted = controller.signal.aborted || request.signal.aborted;
          const errMsg = err instanceof Error ? err.message : "Stream interrupted";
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
        "X-Correlation-Id": correlationId,
      },
    });
  } catch (error: unknown) {
    console.error("API proxy /api/generate error:", error);
    return handleBackendError(error);
  }
}
