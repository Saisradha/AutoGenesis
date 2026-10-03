import { NextResponse } from "next/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";
import { generatePromptPRD } from "@/lib/domainAwarePlanner";
import { createGenerationIdentity } from "@/lib/ai/fingerprint";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { prompt, framework, projectId, generationId: requestedGenId } = body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    const identity = createGenerationIdentity(projectId, prompt, requestedGenId);

    // 1. Try microservice backend if active
    let response: Response | null = null;
    try {
      response = await backendFetch("/api/plan/prd", {
        method: "POST",
        body: { prompt, framework, projectId, generationId: identity.generationId },
      });
    } catch {
      // Backend not running in this environment — proceed to serverless planner
    }

    if (response && response.ok) {
      const data = await response.json();
      return NextResponse.json({
        ...data,
        generationId: identity.generationId,
        promptHash: identity.promptHash,
        projectId: identity.projectId,
      });
    }

    // 2. Direct Serverless LLM Planning if OPENROUTER_API_KEY is available
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (apiKey && apiKey.trim()) {
      try {
        const model = process.env.AI_MODEL || "cohere/north-mini-code:free";
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          signal: AbortSignal.timeout(20000),
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": process.env.APP_URL || "https://autogenesis.app",
            "X-Title": "AutoGenesis Planner",
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "system",
                content:
                  "You are a Chief Product Officer. Produce a comprehensive, clean Markdown Product Requirements Document (PRD.md) strictly tailored to the user's specific prompt. DO NOT include markdown code fences around the whole document. NEVER generate romantic/miss-you content unless the user prompt explicitly requests a love letter or romantic keepsake.",
              },
              { role: "user", content: `Generate PRD for: "${prompt}" (Target Framework: ${framework || "auto"})` },
            ],
            temperature: 0.2,
            max_tokens: 3000,
          }),
        });

        if (res.ok) {
          const completion = await res.json();
          const prdText = completion.choices?.[0]?.message?.content?.trim();
          if (prdText && prdText.length > 100) {
            return NextResponse.json({
              success: true,
              prd: prdText,
              generationId: identity.generationId,
              promptHash: identity.promptHash,
              projectId: identity.projectId,
            });
          }
        }
      } catch (llmErr) {
        console.warn("[PRD Route] Direct LLM plan attempt failed, using domain-aware planner:", llmErr);
      }
    }

    // 3. Resilient Domain-Aware Planner Fallback (Zero Template Hijacking)
    const prd = generatePromptPRD(prompt, framework);
    return NextResponse.json({
      success: true,
      prd,
      generationId: identity.generationId,
      promptHash: identity.promptHash,
      projectId: identity.projectId,
    });
  } catch (error: unknown) {
    console.error("API proxy /api/plan/prd error:", error);
    return handleBackendError(error);
  }
}
