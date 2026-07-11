const fetch = require("node-fetch");
const { SYSTEM_EXECUTOR } = require("./prompts");
const { computeDiff } = require("./editor");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = process.env.AI_MODEL || "openrouter/free";

/**
 * Execute a single task step from the planned execution list.
 * Includes error recovery loops and automatic retries.
 */
async function executePlanTask(projectId, task, compressedContext, maxRetries = 2) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set.");

  let attempts = 0;
  let lastError = null;

  while (attempts <= maxRetries) {
    try {
      console.log(`[AI Task Executor] Executing task: "${task.title}" (Attempt ${attempts + 1}/${maxRetries + 1})`);
      
      const promptContent = `
PLAN GOAL: ${task.planGoal || "Implement feature"}
CURRENT TASK: ${task.title}
TASK DESCRIPTION: ${task.description}
TARGET FILES TO WORK ON: ${JSON.stringify(task.filesToEdit || [])}

${lastError ? `[RETRY WARNING - PREVIOUS ATTEMPT FAILED WITH ERROR]: ${lastError.message}\nPlease analyze this failure, fix the bugs/schema errors, and produce a corrected code output.` : ""}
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
          model: MODEL,
          messages: [
            { role: "system", content: SYSTEM_EXECUTOR },
            { role: "user", content: `CONTEXT:\n${compressedContext}\n\nINSTRUCTION:\n${promptContent}` },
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
        throw new Error("Empty execution choices content returned");
      }

      const parsed = JSON.parse(text.trim());
      if (!parsed.explanation || !Array.isArray(parsed.files)) {
        throw new Error("Invalid executor payload format (missing explanation or files array)");
      }

      // Compute diffs for edits
      const updatedFiles = parsed.files.map((file) => {
        // Find existing context content to build diffs if editing
        let beforeContent = "";
        
        // Match path inside context or look on disk
        // For simplicity, editor can calculate it when merging.
        return {
          ...file,
          diff: computeDiff(beforeContent, file.content),
        };
      });

      return {
        status: "success",
        explanation: parsed.explanation,
        files: updatedFiles,
      };

    } catch (error) {
      console.warn(`[AI Task Executor] Attempt ${attempts + 1} failed:`, error.message);
      lastError = error;
      attempts++;
      // Wait before retrying
      if (attempts <= maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
  }

  // All retries failed
  return {
    status: "failed",
    error: lastError ? lastError.message : "Execution failed after maximum retries",
  };
}

module.exports = {
  executePlanTask,
};
