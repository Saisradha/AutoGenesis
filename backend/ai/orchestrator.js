const path = require("path");
const fs = require("fs");
const { SYSTEM_ORCHESTRATOR } = require("./prompts");
const aiPlanner = require("./planner");
const aiExecutor = require("./executor");
const aiContext = require("./context");
const aiMemory = require("./memory");
const workspaceIndexer = require("../workspace/indexer");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = process.env.AI_MODEL || "openrouter/free";

/**
 * Phase 5 — Central AI Orchestrator.
 * Handles the complete pipeline: Analysis → Mode Routing → Planning → Execution Diffs.
 */
async function orchestrate(projectId, prompt, progressCallback, agentMode = "software-engineer") {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set.");

  const workspacePath = path.join(__dirname, "..", "workspaces", projectId);

  // 1. Analyze and Route Prompt
  if (progressCallback) progressCallback("analyzing", "Analyzing workspace and detecting mode...");
  
  let index = workspaceIndexer.getProjectIndex(projectId);
  if (!index) {
    index = workspaceIndexer.indexWorkspace(projectId, workspacePath);
  }

  // Detect mode via LLM call
  let mode = "edit";
  let targetFiles = [];
  let summary = "Implementing request";

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
        "X-Title": "AutoGenesis AI Router",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: SYSTEM_ORCHESTRATOR },
          { role: "user", content: `PROMPT: ${prompt}\nWORKSPACE FILES: ${JSON.stringify(Object.keys(index.files))}` },
        ],
        max_tokens: 500,
        temperature: 0.1,
        response_format: { type: "json_object" },
      }),
    });

    if (response.ok) {
      const data = await response.json();
      const text = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
      if (text) {
        const parsed = JSON.parse(text.trim());
        mode = parsed.mode || "edit";
        targetFiles = parsed.targetFiles || [];
        summary = parsed.summary || summary;
      }
    }
  } catch (err) {
    console.error("AI Router failed, falling back to edit mode:", err.message);
  }

  console.log(`[AI Orchestrator] Routed prompt to mode: "${mode}"`);

  // 2. Gather compressed context
  const memoryItems = aiMemory.loadMemory(projectId);
  const context = aiContext.getCompressedContext(projectId, workspacePath, prompt);

  // If explanation mode, explain directly and skip file changes planning/execution
  if (mode === "explain") {
    if (progressCallback) progressCallback("generating", "Formulating explanation...");
    const systemPrompt = require("./prompts").getSystemPromptForMode("explain");
    
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `CONTEXT:\n${context}\n\nUSER PROMPT: ${prompt}` },
        ],
        max_tokens: 4000,
        temperature: 0.3,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`OpenRouter returned status ${response.status}: ${err}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
    const parsed = JSON.parse(text.trim());

    return {
      mode,
      goal: summary,
      explanation: parsed.explanation,
      files: [],
    };
  }

  // 3. Plan modifications
  if (progressCallback) progressCallback("planning", "Building execution plan...");
  const plan = await aiPlanner.generateExecutionPlan(prompt, context, mode, agentMode);

  // 4. Generate patches / Execute steps
  if (progressCallback) progressCallback("generating", `Generating changes for ${plan.tasks.length} planned steps...`);
  
  const allFileChanges = [];
  const explanations = [];

  for (let i = 0; i < plan.tasks.length; i++) {
    const task = plan.tasks[i];
    if (progressCallback) {
      progressCallback("generating", `Executing step ${i + 1}/${plan.tasks.length}: ${task.title}`);
    }

    const taskResult = await aiExecutor.executePlanTask(projectId, {
      ...task,
      planGoal: plan.goal,
    }, context, mode, 2, agentMode);

    if (taskResult.status === "success" && taskResult.files) {
      allFileChanges.push(...taskResult.files);
      if (taskResult.explanation) {
        explanations.push(taskResult.explanation);
      }
    } else if (taskResult.status === "failed") {
      throw new Error(`Step execution failed: ${taskResult.error}`);
    }
  }

  // 5. Validation / Consolidation
  if (progressCallback) progressCallback("validating", "Validating generated patches...");

  // Deduplicate file changes (keep latest change per path)
  const dedupedMap = new Map();
  allFileChanges.forEach((change) => {
    dedupedMap.set(change.path, change);
  });
  const finalChanges = Array.from(dedupedMap.values());

  return {
    mode,
    goal: plan.goal,
    explanation: explanations.join("\n\n"),
    files: finalChanges,
  };
}

module.exports = {
  orchestrate,
};
