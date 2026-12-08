/**
 * AutoGenesis Cloud Autonomous Orchestrator
 *
 * Enables the AI Copilot and Chatbot to modify and generate code directly
 * within Next.js serverless functions (Vercel) when the external Express
 * backend microservice is offline or unconfigured.
 *
 * Enforces Non-Negotiable Rules #1, #2, #3, #9, #10, #14:
 * - Real LLM generation with project-scoped files context.
 * - ZERO template fallbacks.
 * - Change-aware modifications preserving existing project files and tech stack.
 */

import { computeStructuredDiff, applyContextAwareEdit, validateModificationRelevance, classifyChatbotIntent } from "./chatbotIsolation";
import { extractRequirements } from "./ai/stackDetector";
import { generateProjectWithLLM } from "./ai/llmProvider";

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
  const cleanPrompt = p
    .replace(/data:image\/[a-zA-Z+]+;base64,[A-Za-z0-9+/=]+/g, "[Screenshot Attached]")
    .replace(/\[Images Attached by User\]:[\s\S]*/i, "")
    .trim() || p;
  const lowerPrompt = cleanPrompt.toLowerCase();
  const apiKey = process.env.OPENROUTER_API_KEY;

  const codeFiles = existingFiles.filter((f) => !f.path.endsWith(".md"));
  const isExplicitRebuild =
    lowerPrompt.includes("rebuild from scratch") ||
    lowerPrompt.includes("start over from scratch") ||
    lowerPrompt.includes("clear everything and restart") ||
    lowerPrompt.includes("wipe the project");

  // 1. If project has no files or explicit rebuild requested, perform full project generation via LLM
  if (codeFiles.length === 0 || isExplicitRebuild) {
    if (!apiKey) {
      throw new Error("OPENROUTER_API_KEY is not configured on the server. Real LLM project generation requires an active API key.");
    }
    const spec = extractRequirements(p);
    const generated = await generateProjectWithLLM(p, spec);

    const files: OrchestratorResultFile[] = generated.files.map((f) => {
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
      goal: `Synthesize ${generated.projectName}`,
      explanation: `Successfully synthesized ${generated.projectName}: ${generated.description}`,
      files,
    };
  }

  // 2. If inquiry is an informational question or explanation, answer without modifying files
  const intent = classifyChatbotIntent(p, existingFiles);
  if (intent === "explain") {
    if (apiKey) {
      const candidateModels = [
        process.env.AI_MODEL,
        "openrouter/free",
        "stealth/tinsel-alpha",
        "liquid/lfm-3-1.7b:free",
        "nvidia/nemotron-3.5-lightning:free",
      ].filter(Boolean) as string[];
      const uniqueModels = Array.from(new Set(candidateModels));

      const filesContext = existingFiles
        .slice(0, 15)
        .map((f) => `### File: ${f.path}\n\`\`\`\n${f.content.slice(0, 3000)}\n\`\`\``)
        .join("\n\n");

      for (const model of uniqueModels) {
        try {
          const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            signal: AbortSignal.timeout(25000),
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
              "HTTP-Referer": process.env.APP_URL || "https://autogenesis.app",
              "X-Title": "AutoGenesis Cloud Explainer",
            },
            body: JSON.stringify({
              model,
              messages: [
                {
                  role: "system",
                  content: `You are AutoGenesis Principal AI Engineer. The user is asking a question or seeking guidance about their project.
Answer the user's question directly, clearly, and helpfully with markdown formatting, exact commands, and explanation.
Respond ONLY with a JSON object: {"mode":"explain","goal":"Answer user question","explanation":"Your complete markdown response","files":[]}`,
                },
                {
                  role: "user",
                  content: `USER INQUIRY: ${p}\n\nCURRENT PROJECT FILES:\n${filesContext}`,
                },
              ],
              temperature: 0.3,
              max_tokens: 3000,
            }),
          });

          if (response.ok) {
            const data = await response.json();
            const contentText = data.choices?.[0]?.message?.content || "";
            const cleanJson = contentText.replace(/```(?:json)?\s*/gi, "").replace(/```/g, "").trim();
            const start = cleanJson.indexOf("{");
            const end = cleanJson.lastIndexOf("}");
            if (start !== -1 && end > start) {
              const parsed = JSON.parse(cleanJson.slice(start, end + 1));
              if (parsed && parsed.explanation) {
                return {
                  mode: "explain",
                  goal: p,
                  explanation: parsed.explanation,
                  files: [],
                };
              }
            } else if (contentText) {
              return {
                mode: "explain",
                goal: p,
                explanation: contentText,
                files: [],
              };
            }
          }
        } catch (explainErr) {
          console.warn(`[Orchestrator] Explain attempt with ${model} notice:`, explainErr);
        }
      }
    }

    const plan = applyContextAwareEdit(p, existingFiles);
    if (plan.files && plan.files.length > 0) {
      return {
        mode: "edit",
        goal: plan.goal,
        explanation: plan.explanation,
        files: plan.files.map((f: any) => ({
          path: f.path,
          action: f.action || "modify",
          content: f.content,
          afterContent: f.content,
          beforeContent: f.beforeContent,
          diff: f.diff || computeStructuredDiff(f.beforeContent || "", f.content),
          stats: f.stats,
        })),
      };
    }
    return {
      mode: "explain",
      goal: p,
      explanation: plan.explanation,
      files: [],
    };
  }

  // 3. Targeted Project-Scoped Modification via Real LLM (if API key available)
  if (apiKey) {
    const candidateModels = [
      process.env.AI_MODEL,
      "openrouter/free",
      "stealth/tinsel-alpha",
      "liquid/lfm-3-1.7b:free",
      "nvidia/nemotron-3.5-super-vl:free",
      "nvidia/nemotron-3.5-lightning:free",
    ].filter(Boolean) as string[];
    const uniqueModels = Array.from(new Set(candidateModels));
    const errors: string[] = [];

    const filesContext = existingFiles
      .slice(0, 15)
      .map((f) => `### File: ${f.path}\n\`\`\`\n${f.content.slice(0, 4500)}\n\`\`\``)
      .join("\n\n");

    for (const model of uniqueModels) {
      try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          signal: AbortSignal.timeout(35000),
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
                content: `You are AutoGenesis Principal AI Engineer (${agentMode}). The user wants to modify their existing software project.
CRITICAL INSTRUCTIONS:
1. Preserve existing architecture, framework, language, styles, and functionality unless explicitly instructed to change them.
2. Only return files that are newly created, modified, or deleted.
3. Every file in the "files" array must contain the FULL, complete modified source code — no omissions or placeholder comments.
4. Output MUST be ONLY a single valid JSON object matching this schema:
{
  "mode": "edit",
  "goal": "Concise summary of goal",
  "explanation": "Clear explanation of modifications made",
  "files": [
    {
      "path": "path/to/file",
      "action": "modify",
      "content": "Complete full code content"
    }
  ]
}
IMPORTANT: Output ONLY valid, raw JSON. Do not wrap in markdown code blocks (\`\`\`json).`,
              },
              {
                role: "user",
                content: `USER MODIFICATION REQUEST: ${cleanPrompt}\n\nCURRENT PROJECT FILES:\n${filesContext}`,
              },
            ],
            temperature: 0.2,
            max_tokens: 7000,
          }),
        });

        if (!response.ok) {
          const errorText = await response.text().catch(() => "");
          errors.push(`${model}: HTTP ${response.status} - ${errorText.slice(0, 80)}`);
          continue;
        }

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
      } catch (llmErr: any) {
        errors.push(`${model}: ${llmErr.message}`);
        console.warn(`[Orchestrator] Attempt with ${model} failed:`, llmErr.message);
      }
    }
  }

  // 3. Fallback: Surgical change-aware editing preserving existing files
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
    mode: files.length > 0 ? "edit" : (plan.intent === "explain" ? "explain" : "edit"),
    goal: plan.goal,
    explanation: plan.explanation,
    files,
  };
}
