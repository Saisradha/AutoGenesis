/**
 * AutoGenesis Cloud Autonomous Orchestrator
 *
 * Enables the AI Copilot and Chatbot to modify and generate code directly
 * within Next.js serverless functions (Vercel) when the external Express
 * backend microservice is offline or unconfigured.
 */

import { generateAutonomousFallback } from "./autonomousFallback";
import { applyContextAwareEdit, validateModificationRelevance, classifyChatbotIntent, computeStructuredDiff } from "./chatbotIsolation";

export interface OrchestratorResultFile {
  path: string;
  action: "modify" | "create" | "delete";
  diff?: any;
  stats?: { linesAdded: number; linesRemoved: number };
  content: string;
  afterContent?: string;
  beforeContent?: string;
}

export interface OrchestrationResult {
  mode: string;
  goal: string;
  explanation: string;
  files: OrchestratorResultFile[];
}

export async function runAutonomousOrchestration(
  prompt: string,
  existingFiles: Array<{ path: string; content: string }>,
  agentMode: string = "software-engineer"
): Promise<OrchestrationResult> {
  const p = (prompt || "").trim();
  const lowerPrompt = p.toLowerCase();

  // 1. If OpenRouter API Key is provided in Next.js environment (e.g. Vercel env), try direct LLM execution
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (apiKey) {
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
        const filesContext = existingFiles
          .slice(0, 10)
          .map((f) => `### File: ${f.path}\n\`\`\`\n${f.content.slice(0, 4000)}\n\`\`\``)
          .join("\n\n");

        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          signal: AbortSignal.timeout(25000),
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": process.env.APP_URL || "https://autogenesis.app",
            "X-Title": "AutoGenesis Cloud Copilot",
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "system",
                content: `You are AutoGenesis Senior AI Engineer (${agentMode}). The user wants to modify their web project.
Analyze the current files and the user's prompt. Return a JSON object with:
{
  "mode": "edit",
  "goal": "Brief summary of goal",
  "explanation": "Friendly description of what was changed",
  "files": [
    {
      "path": "path/to/file",
      "action": "modify",
      "content": "Full new content of the modified file"
    }
  ]
}
Respond ONLY with valid JSON.`,
              },
              {
                role: "user",
                content: `USER REQUEST: ${p}\n\nCURRENT FILES:\n${filesContext || "(No existing files)"}`,
              },
            ],
            temperature: 0.2,
            max_tokens: 4000,
          }),
        });

        if (response.status === 401 || response.status === 403) {
          console.warn(`[OpenRouter] Non-retryable authentication error (${response.status}) on ${model}. Halting candidate loop.`);
          break;
        }

        if (response.ok) {
          const data = await response.json();
          const contentText = data.choices?.[0]?.message?.content || "";
          const cleanJson = contentText.replace(/```(?:json)?\s*/gi, "").replace(/```/g, "").trim();
          const start = cleanJson.indexOf("{");
          const end = cleanJson.lastIndexOf("}");
          if (start !== -1 && end > start) {
            const parsed = JSON.parse(cleanJson.slice(start, end + 1));
            if (parsed && Array.isArray(parsed.files) && parsed.files.length > 0) {
              const files: OrchestratorResultFile[] = parsed.files.map((pf: any) => {
                const prev = existingFiles.find((ef) => ef.path === pf.path)?.content || "";
                const diff = computeStructuredDiff(prev, pf.content);
                return {
                  path: pf.path,
                  action: pf.action || (prev ? "modify" : "create"),
                  content: pf.content,
                  afterContent: pf.content,
                  beforeContent: prev,
                  diff,
                  stats: {
                    linesAdded: diff.filter((l) => l.type === "added").length,
                    linesRemoved: diff.filter((l) => l.type === "removed").length,
                  },
                };
              });
              return {
                mode: parsed.mode || "edit",
                goal: parsed.goal || p,
                explanation: parsed.explanation || "Modified project files according to your request.",
                files,
              };
            }
          }
        }
      } catch (llmErr) {
        console.warn(`Direct OpenRouter call with ${model} failed, trying next candidate:`, llmErr);
      }
    }
  }

  // 2. High-fidelity Autonomous Synthesis & Context-Aware Editing
  const codeFiles = existingFiles.filter((f) => !f.path.endsWith(".md"));

  // Only synthesize a complete new project if no code files exist or user explicitly requests a rebuild
  const isExplicitRebuild =
    lowerPrompt.includes("rebuild from scratch") ||
    lowerPrompt.includes("start over from scratch") ||
    lowerPrompt.includes("clear everything and restart") ||
    lowerPrompt.includes("wipe the project");

  if (codeFiles.length === 0 || isExplicitRebuild) {
    const fallback = generateAutonomousFallback(p);
    const files: OrchestratorResultFile[] = fallback.files.map((f) => {
      const prev = existingFiles.find((ef) => ef.path === f.path)?.content || "";
      const diff = computeStructuredDiff(prev, f.content);
      return {
        path: f.path,
        action: prev ? "modify" : "create",
        content: f.content,
        afterContent: f.content,
        beforeContent: prev,
        diff,
        stats: {
          linesAdded: diff.filter((l) => l.type === "added").length,
          linesRemoved: diff.filter((l) => l.type === "removed").length,
        },
      };
    });

    return {
      mode: "create",
      goal: `Synthesize ${fallback.projectName}`,
      explanation: `Successfully synthesized ${fallback.projectName}: ${fallback.description}`,
      files,
    };
  }

  // 3. Surgical, change-aware editing preserving existing project code
  const plan = applyContextAwareEdit(p, existingFiles);

  const files: OrchestratorResultFile[] = plan.files.map((f: any) => {
    const diff = f.diff || computeStructuredDiff(f.beforeContent || "", f.content);
    const resolvedContent = f.afterContent !== undefined ? f.afterContent : f.content;
    return {
      path: f.path,
      action: f.action || "modify",
      content: resolvedContent,
      afterContent: resolvedContent,
      beforeContent: f.beforeContent,
      diff,
      stats: f.stats || {
        linesAdded: Array.isArray(diff) ? diff.filter((l: any) => l.type === "added").length : 0,
        linesRemoved: Array.isArray(diff) ? diff.filter((l: any) => l.type === "removed").length : 0,
      },
    };
  });

  const validation = validateModificationRelevance(p, existingFiles, files);
  if (!validation.valid) {
    console.warn("[Orchestrator] Modification validation warnings:", validation.issues);
  }

  return {
    mode: plan.intent === "explain" ? "explain" : "edit",
    goal: plan.goal,
    explanation: plan.explanation,
    files,
  };
}
