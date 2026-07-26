const { getSystemPromptForMode, getPromptForAgent } = require("./prompts");
const { computeDiff, computeDiffStats } = require("./editor");
const { readFileContent } = require("./context");
const path = require("path");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const FALLBACK_MODELS = [
  process.env.AI_MODEL || "openrouter/free",
  "google/gemini-2.0-flash-exp:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "qwen/qwen-2.5-coder-32b-instruct:free",
  "deepseek/deepseek-r1:free",
];

/**
 * Phase 5 — Enhanced executor with before/after tracking and patch output.
 * Reads existing file content before generation to compute accurate diffs.
 */
async function executePlanTask(projectId, task, compressedContext, mode = "edit", maxRetries = 3, agentMode = "software-engineer") {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set.");

  const workspacePath = path.join(__dirname, "..", "workspaces", projectId);
  const baseSystemPrompt = getSystemPromptForMode(mode);
  const agentPrompt = getPromptForAgent(agentMode);
  const systemPrompt = agentPrompt ? `${baseSystemPrompt}\n\n${agentPrompt}` : baseSystemPrompt;

  let attempts = 0;
  let lastError = null;

  while (attempts <= maxRetries) {
    const targetModel = FALLBACK_MODELS[attempts % FALLBACK_MODELS.length];
    try {
      console.log(`[AI Executor] "${task.title}" (Attempt ${attempts + 1}/${maxRetries + 1}, Model: ${targetModel})`);

      // Build file content context for files being edited
      let fileContentsContext = "";
      if (task.filesToEdit && task.filesToEdit.length > 0) {
        task.filesToEdit.forEach((fp) => {
          const content = readFileContent(workspacePath, fp);
          if (content !== null) {
            fileContentsContext += `\n--- Current Content of: ${fp} ---\n${content}\n`;
          }
        });
      }

      const promptContent = `
PLAN GOAL: ${task.planGoal || "Implement feature"}
CURRENT TASK: ${task.title}
TASK DESCRIPTION: ${task.description}
TARGET FILES: ${JSON.stringify(task.filesToEdit || [])}

${fileContentsContext ? `=== CURRENT FILE CONTENTS ===\n${fileContentsContext}` : ""}

${lastError ? `[RETRY - PREVIOUS ATTEMPT FAILED]: ${lastError.message}\nFix the issue and produce corrected output.` : ""}
`;

      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "AutoGenesis AI Executor",
        },
        body: JSON.stringify({
          model: targetModel,
          messages: [
            { role: "system", content: systemPrompt },
            {
              role: "user",
              content: `WORKSPACE CONTEXT:\n${compressedContext}\n\nINSTRUCTION:\n${promptContent}`,
            },
          ],
          max_tokens: 12000,
          temperature: 0.3,
          response_format: { type: "json_object" },
        }),
      });

      if (!response.ok) {
        const errBody = await response.text();
        throw new Error(`OpenRouter returned HTTP ${response.status}: ${errBody}`);
      }

      const data = await response.json();
      const text = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
      if (!text) {
        throw new Error("Empty execution response");
      }

      const parsed = JSON.parse(text.trim());
      if (!parsed.explanation || !Array.isArray(parsed.files)) {
        throw new Error("Invalid executor payload (missing explanation or files array)");
      }

      // Build file changes with before/after content and diffs
      const fileChanges = parsed.files.map((file) => {
        const beforeContent = readFileContent(workspacePath, file.path) || "";
        const afterContent = file.action === "delete" ? "" : (file.content || "");
        const diff = computeDiff(beforeContent, afterContent);
        const stats = computeDiffStats(diff);

        return {
          path: file.path,
          action: file.action || "edit",
          beforeContent,
          afterContent,
          diff,
          stats,
        };
      });

      return {
        status: "success",
        explanation: parsed.explanation,
        files: fileChanges,
      };
    } catch (error) {
      console.warn(`[AI Executor] Attempt ${attempts + 1} failed:`, error.message);
      lastError = error;
      attempts++;
      if (attempts <= maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
  }

  return {
    status: "failed",
    error: lastError ? lastError.message : "Execution failed after maximum retries",
    files: [],
  };
}

module.exports = {
  executePlanTask,
};
