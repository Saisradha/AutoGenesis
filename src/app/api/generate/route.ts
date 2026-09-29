import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

import { generateAutonomousFallback, type AutonomousProject } from "@/lib/autonomousFallback";
import { analyzePromptDomain } from "@/lib/domainSpec";
import { validateProjectRelevance, repairOrRegenerateProject } from "@/lib/semanticValidator";

export const dynamic = "force-dynamic";

async function generateWithOpenRouter(prompt: string, framework: string): Promise<AutonomousProject | null> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;

  const domainSpec = analyzePromptDomain(prompt);

  const candidateModels = [
    process.env.AI_MODEL,
    "cohere/north-mini-code:free",
    "nvidia/nemotron-3.5-lightning:free",
    "liquid/lfm-2.5-2.6b:free",
    "nex-agi/nex-n2.5-mini:free",
  ].filter(Boolean) as string[];
  const uniqueModels = Array.from(new Set(candidateModels));

  for (const model of uniqueModels) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        signal: AbortSignal.timeout(35000),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "https://autogenesis.app",
          "X-Title": "AutoGenesis Cloud Generator",
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content: `You are an elite web designer and full-stack software engineer. The user wants a complete, high-fidelity, production-ready web application for the given prompt and framework (${framework || "HTML/CSS/JS"}).
Target Domain: ${domainSpec.categoryName} (${domainSpec.domain}).
Primary Entities: ${domainSpec.entityPlural} with realistic specifications, pricing, badges, and high-impact descriptions.
Key Features Required: ${domainSpec.features.join(", ")}.
CRITICAL: Never generate generic placeholder CRUD modules such as "Cars Module Alpha", "Interactive Control Center", "State Persistence Engine", or "Telemetry & Performance Monitor". Produce complete, authentic HTML, CSS, and JS with responsive layouts and working interactions.
Output MUST be a single raw JSON object matching this schema:
{
  "projectName": "${domainSpec.appName}",
  "description": "${domainSpec.tagline}",
  "steps": [
    "Design and layout structure",
    "Apply rich responsive styles and animations",
    "Implement interactive state and feature logic"
  ],
  "files": [
    {
      "path": "index.html",
      "content": "<!DOCTYPE html>..."
    },
    {
      "path": "style.css",
      "content": "/* CSS styles */"
    },
    {
      "path": "script.js",
      "content": "// JavaScript code"
    }
  ]
}
IMPORTANT: Output ONLY valid, parseable JSON. Do not include markdown code block formatting or preamble.`,
            },
            {
              role: "user",
              content: `Create domain-tailored project for prompt: "${prompt}"`,
            },
          ],
          temperature: 0.3,
          max_tokens: 7000,
        }),
      });

      if (res.status === 401 || res.status === 403) {
        console.warn(`[OpenRouter] Non-retryable authentication failure (${res.status}), stopping model candidate loop.`);
        break;
      }

      if (res.ok) {
        const data = await res.json();
        const rawText = data.choices?.[0]?.message?.content?.trim() || "";
        let cleaned = rawText;
        if (cleaned.startsWith("```json")) {
          cleaned = cleaned.replace(/^```json\s*/, "").replace(/\s*```$/, "");
        } else if (cleaned.startsWith("```")) {
          cleaned = cleaned.replace(/^```\s*/, "").replace(/\s*```$/, "");
        }
        const parsed = JSON.parse(cleaned);
        if (parsed && Array.isArray(parsed.files) && parsed.files.length > 0) {
          const val = validateProjectRelevance(prompt, parsed as AutonomousProject);
          if (val.valid) {
            return parsed as AutonomousProject;
          }
          console.warn(`[OpenRouter] Output failed semantic validation with ${model}:`, val.issues);
        }
      }
    } catch (err) {
      console.warn(`OpenRouter generation attempt with ${model} failed, trying fallback:`, err);
    }
  }
  return null;
}

function streamAutonomousFallback(prompt: string, framework: string, directProject?: AutonomousProject | null) {
  const encoder = new TextEncoder();
  const rawProject = directProject || generateAutonomousFallback(prompt, framework);
  const validation = validateProjectRelevance(prompt, rawProject);
  const project = validation.valid ? rawProject : repairOrRegenerateProject(prompt, framework);
  const isDirectAi = Boolean(directProject && validation.valid);

  const stream = new ReadableStream({
    async start(controller) {
      try {
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "status",
              stage: "planning",
              message: isDirectAi
                ? "Synthesizing project via OpenRouter Cloud AI..."
                : "Engaging AutoGenesis Dynamic Synthesis Engine...",
            })}\n\n`
          )
        );

        await new Promise((r) => setTimeout(r, 300));

        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "status",
              stage: "coding",
              message: `Assembling ${project.files.length} project files for ${project.projectName}...`,
            })}\n\n`
          )
        );

        await new Promise((r) => setTimeout(r, 400));

        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "complete",
              projectName: project.projectName,
              description: project.description,
              steps: project.steps,
              files: project.files,
            })}\n\n`
          )
        );

        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      } catch (err) {
        console.error("Autonomous fallback stream error:", err);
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
    },
  });
}

export async function POST(request: Request) {
  try {
    // 1. Authenticate user (support local anonymous mode)
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

    // 2. Parse request body
    const correlationId =
      request.headers.get("x-correlation-id") ||
      request.headers.get("x-request-id") ||
      `corr_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

    const body = await request.json();
    const { prompt, framework, projectId } = body;

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400, headers: { "X-Correlation-Id": correlationId } });
    }

    // 3. Project ownership check (if projectId provided and user authenticated)
    if (projectId && user && !projectId.startsWith("local-") && !projectId.startsWith("demo-")) {
      const { data: projRecord } = await supabase
        .from("projects")
        .select("user_id")
        .eq("id", projectId)
        .maybeSingle();

      if (projRecord && projRecord.user_id !== user.id) {
        return NextResponse.json({ error: "Unauthorized access to project" }, { status: 403, headers: { "X-Correlation-Id": correlationId } });
      }
    }

    // 4. Call Express backend to get generation
    const controller = new AbortController();
    let timeoutId = setTimeout(() => controller.abort(), 300_000); // 5 min timeout for LLM generation

    // Link request cancellation signal to controller
    request.signal.addEventListener("abort", () => {
      clearTimeout(timeoutId);
      controller.abort();
    });

    let response: Response | null = null;
    try {
      response = await backendFetch("/api/generate", {
        method: "POST",
        headers: { "X-Correlation-Id": correlationId },
        body: { prompt, framework },
        signal: controller.signal,
      });
    } catch (fetchErr) {
      console.warn(`[${correlationId}] Backend fetch failed, checking OpenRouter direct synthesis:`, fetchErr);
      clearTimeout(timeoutId);
      const openRouterProject = await generateWithOpenRouter(prompt, framework || "auto");
      const fallbackStream = streamAutonomousFallback(prompt, framework || "auto", openRouterProject);
      return new Response(fallbackStream.body, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
          "X-Correlation-Id": correlationId,
        },
      });
    }

    if (!response || !response.ok) {
      console.warn("Backend returned error status, checking OpenRouter direct synthesis");
      clearTimeout(timeoutId);
      const openRouterProject = await generateWithOpenRouter(prompt, framework || "auto");
      return streamAutonomousFallback(prompt, framework || "auto", openRouterProject);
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
