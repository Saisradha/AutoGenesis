import { NextResponse } from "next/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";
import { generatePromptPlan } from "@/lib/domainAwarePlanner";
import { createGenerationIdentity } from "@/lib/ai/fingerprint";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { prompt, prdContent, projectId, framework, generationId: requestedGenId } = body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    const identity = createGenerationIdentity(projectId, prompt, requestedGenId);

    // 1. Try microservice backend if active
    let response: Response | null = null;
    try {
      response = await backendFetch("/api/plan/implementation-plan", {
        method: "POST",
        body: { prompt, prdContent, projectId, generationId: identity.generationId },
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
            "X-Title": "AutoGenesis Architect",
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "system",
                content:
                  "You are a Principal Software Architect. Produce a technical Implementation Plan (ImplementationPlan.md) in Markdown tailored strictly to the user prompt and PRD. Include architecture topology, dependency graph (mermaid), directory tree, and execution phases. NEVER generate romantic/miss-you content unless the user prompt explicitly requests a love letter or romantic keepsake.",
              },
              {
                role: "user",
                content: `Prompt: "${prompt}"\nFramework: ${framework || "auto"}\nPRD Excerpt: ${
                  prdContent ? prdContent.slice(0, 1000) : "N/A"
                }`,
              },
            ],
            temperature: 0.2,
            max_tokens: 3000,
          }),
        });

        if (res.ok) {
          const completion = await res.json();
          const planText = completion.choices?.[0]?.message?.content?.trim();
          if (planText && planText.length > 100) {
            return NextResponse.json({
              success: true,
              plan: planText,
              generationId: identity.generationId,
              promptHash: identity.promptHash,
              projectId: identity.projectId,
            });
          }
        }
      } catch (llmErr) {
        console.warn("[Plan Route] Direct LLM plan attempt failed, using domain-aware planner:", llmErr);
      }
    }

    // 3. Resilient Domain-Aware Plan Fallback (Zero Template Hijacking)
    const plan = generatePromptPlan(prompt, prdContent, framework);
    return NextResponse.json({
      success: true,
      plan,
      generationId: identity.generationId,
      promptHash: identity.promptHash,
      projectId: identity.projectId,
    });
  } catch (error: unknown) {
    console.error("API proxy /api/plan/implementation-plan error:", error);
    return handleBackendError(error);
  }
}
