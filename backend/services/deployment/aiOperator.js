const fs = require("fs");
const path = require("path");
const { getAdapter } = require("./adapters");
const { readFileContent } = require("../../ai/context");
const aiPatcher = require("../../ai/patcher");
const { computeDiff, computeDiffStats } = require("../../ai/editor");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = process.env.AI_MODEL || "openrouter/free";
const WORKSPACES_DIR = path.join(__dirname, "..", "..", "..", "workspaces");

/**
 * Production AI self-healing operator.
 * Diagnoses container or compilation errors, patches files, verifies and redeploys.
 */
async function diagnoseAndRepairDeployment(projectId, errorLog, affectedFiles = [], provider = "docker") {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set.");

  const workspacePath = path.join(WORKSPACES_DIR, projectId);

  console.log(`[AI Operator] Starting self-healing diagnostics for project ${projectId}...`);

  // 1. Gather code context for files listed in the error log
  let codeContext = "";
  affectedFiles.forEach(file => {
    const content = readFileContent(workspacePath, file);
    if (content !== null) {
      codeContext += `\n--- Content of ${file} ---\n${content}\n`;
    }
  });

  const prompt = `
You are the Autonomous Production Operator AI.
A deployment has crashed or failed build compilation with the following logs:
${errorLog}

=== CODE CONTEXT OF AFFECTED FILES ===
${codeContext}

Analyze the error logs, identify the bug/syntax failure, and output the correct file content to repair the project.

YOU MUST RESPOND ONLY WITH A VALID JSON OBJECT:
{
  "explanation": "Provide a brief diagnosis of the issue and how it is fixed",
  "files": [
    {
      "path": "path/to/repaired_file.ts",
      "content": "The COMPLETE repaired file content - no placeholders"
    }
  ]
}
`;

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
        "X-Title": "AutoGenesis Production AI Operator",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.1,
        max_tokens: 4000,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`OpenRouter returned status ${response.status}: ${err}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
    if (!text) throw new Error("No response from AI operator");

    const parsed = JSON.parse(text.trim());
    if (!parsed.files || !Array.isArray(parsed.files)) {
      throw new Error("Invalid AI repair format response");
    }

    // 2. Prepare file patches and write to workspace disk
    const patches = parsed.files.map(file => {
      const beforeContent = readFileContent(workspacePath, file.path) || "";
      const afterContent = file.content;
      const diff = computeDiff(beforeContent, afterContent);
      const stats = computeDiffStats(diff);

      return {
        path: file.path,
        action: "edit",
        beforeContent,
        afterContent,
        diff,
        stats,
      };
    });

    aiPatcher.applyChangesToDisk(projectId, patches);
    console.log(`[AI Operator] Patched ${patches.length} files successfully. Re-running deployment...`);

    // 3. Trigger redeployment with the provider adapter
    const adapter = getAdapter(provider);
    const deployResult = await adapter.deploy(projectId);

    return {
      success: true,
      diagnosis: parsed.explanation,
      patchesApplied: patches.map(p => p.path),
      deployment: deployResult,
    };
  } catch (err) {
    console.error("AI self-healing failed:", err.message);
    return {
      success: false,
      error: err.message,
    };
  }
}

module.exports = {
  diagnoseAndRepairDeployment,
};
