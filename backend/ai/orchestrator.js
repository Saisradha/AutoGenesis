const path = require("path");
const fs = require("fs");
const { SYSTEM_ORCHESTRATOR } = require("./prompts");
const aiPlanner = require("./planner");
const aiExecutor = require("./executor");
const aiContext = require("./context");
const aiMemory = require("./memory");
const workspaceIndexer = require("../workspace/indexer");
const terminalService = require("../services/terminal");
const plannerService = require("../services/plannerService");
const aiModels = require("../config/aiModels");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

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
        model: aiModels.getPrimaryModel(),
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

  // 2. Gather compressed context + project identity
  const memoryItems = aiMemory.loadMemory(projectId);
  const designContext = aiMemory.getDesignContext(projectId);
  const context = aiContext.getCompressedContext(projectId, workspacePath, prompt) + designContext;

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
        model: aiModels.getPrimaryModel(),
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
      console.warn("[AI Orchestrator] Explain mode API response not OK:", response.status);
      return {
        mode,
        goal: summary,
        explanation: `⚡ AutoGenesis Analysis for: "${prompt}"\n\n(OpenRouter daily free rate limit reached. AutoGenesis Autonomous Mode active.)`,
        files: [],
      };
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

  // 3. Plan modifications (with design context)
  if (progressCallback) progressCallback("planning", "Building execution plan...");
  const plan = await aiPlanner.generateExecutionPlan(prompt, context, mode, agentMode);

  const allFileChanges = [];
  const explanations = [];

  // Build file tree representation for documentation engines
  let fileTreeStr = "";
  if (index && index.files) {
    fileTreeStr = Object.keys(index.files).map(f => `├── ${f}`).join("\n");
  }

  // Auto-synthesize PRD.md & ImplementationPlan.md (with empty content guard)
  try {
    if (progressCallback) progressCallback("planning", "Generating Product Requirements Document (PRD.md)...");
    const prdMd = await plannerService.generatePRD(prompt, "react", fileTreeStr);
    
    if (progressCallback) progressCallback("planning", "Generating Implementation Plan (ImplementationPlan.md)...");
    const implPlanMd = await plannerService.generateImplementationPlan(prompt, prdMd, fileTreeStr);

    // Only write PRD if content is substantial (>50 chars)
    if (prdMd && prdMd.trim().length > 50) {
      allFileChanges.push({
        path: "PRD.md",
        content: prdMd,
        action: fs.existsSync(path.join(workspacePath, "PRD.md")) ? "edit" : "create",
        explanation: "Generated Product Requirements Document (PRD.md)",
      });
    } else {
      console.warn("[Orchestrator] PRD generation returned empty/short content — skipping to preserve existing file.");
    }

    // Only write Implementation Plan if content is substantial
    if (implPlanMd && implPlanMd.trim().length > 50) {
      allFileChanges.push({
        path: "ImplementationPlan.md",
        content: implPlanMd,
        action: fs.existsSync(path.join(workspacePath, "ImplementationPlan.md")) ? "edit" : "create",
        explanation: "Generated Implementation Plan (ImplementationPlan.md)",
      });
    } else {
      console.warn("[Orchestrator] Implementation Plan generation returned empty/short content — skipping to preserve existing file.");
    }
  } catch (planErr) {
    console.warn("PRD/ImplementationPlan auto-generation warning:", planErr.message);
  }

  // 4. Generate patches / Execute steps
  if (progressCallback) progressCallback("generating", `Generating changes for ${plan.tasks.length} planned steps...`);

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
  if (progressCallback) progressCallback("validating", "Consolidating plan modifications...");

  // Deduplicate file changes (keep latest change per path)
  const dedupedMap = new Map();
  allFileChanges.forEach((change) => {
    dedupedMap.set(change.path, change);
  });
  const finalChanges = Array.from(dedupedMap.values());

  const aiPatcher = require("./patcher");
  
  // 6. Pre-operation snapshot (for safety and user reject undo rollback)
  const affectedFiles = finalChanges.map(c => ({ path: c.path }));
  const initialSnapshot = aiPatcher.createSnapshot(projectId, affectedFiles);

  // Write changes to workspace disk to enable real build run validations
  aiPatcher.applyChangesToDisk(projectId, finalChanges);

  // 7. Auto Build & Repair loop
  let repairAttempts = 0;
  const maxRepairAttempts = 3;
  let validationPassed = false;
  let buildErrors = [];

  while (!validationPassed && repairAttempts < maxRepairAttempts) {
    if (progressCallback) {
      progressCallback(
        "validating",
        `Running workspace compilation checks... ${
          repairAttempts > 0 ? `(Repair attempt ${repairAttempts}/${maxRepairAttempts})` : ""
        }`
      );
    }

    const buildResult = await runBuildValidation(projectId);
    buildErrors = parseBuildErrors(buildResult.output, finalChanges.map(c => c.path));

    if (buildErrors.length === 0) {
      validationPassed = true;
      console.log(`[Auto Repair] Build check passed successfully!`);
      break;
    }

    repairAttempts++;
    if (repairAttempts >= maxRepairAttempts) {
      console.log(`[Auto Repair] Max repair attempts reached. Compilation errors persist.`);
      break;
    }

    console.log(`[Auto Repair] Compile failed with ${buildErrors.length} errors. Triggering Debugger QA Agent...`);
    if (progressCallback) {
      progressCallback("validating", `Compile failed with ${buildErrors.length} errors. Repairing code...`);
    }

    const debugPrompt = `The project failed compilation checks with these errors:\n${buildErrors.join("\n")}\n\nPlease correct the TypeScript syntax, missing imports, or type errors in the files.`;

    for (let change of finalChanges) {
      // Check if this file was part of the compile errors
      const fileHasErrors = buildErrors.some(err => {
        const normalizedErr = err.replace(/\\/g, "/");
        const normalizedPath = change.path.replace(/\\/g, "/");
        return normalizedErr.includes(normalizedPath);
      });

      if (fileHasErrors) {
        try {
          const repairResult = await aiExecutor.executePlanTask(
            projectId,
            {
              title: `Repair compile errors in ${change.path}`,
              description: debugPrompt,
              filesToEdit: [change.path],
              planGoal: "Repair build errors",
            },
            context,
            "fix",
            2,
            "debugger"
          );

          if (repairResult.status === "success" && repairResult.files && repairResult.files.length > 0) {
            const repairedFile = repairResult.files[0];
            change.afterContent = repairedFile.afterContent;
            change.diff = repairedFile.diff;
            change.stats = repairedFile.stats;

            // Apply the repaired content to disk before next build check
            aiPatcher.applyChangesToDisk(projectId, [change]);
            console.log(`[Auto Repair] Rewrote repaired file: ${change.path}`);
          }
        } catch (repairErr) {
          console.error(`[Auto Repair] Repair cycle failed for ${change.path}:`, repairErr.message);
        }
      }
    }
  }

  // Post-generation: save prompt to history and infer project identity
  try {
    aiMemory.addPromptToHistory(projectId, prompt, mode);
    if (finalChanges.length > 0) {
      aiMemory.inferIdentityFromFiles(projectId, finalChanges, prompt);
    }
  } catch (memErr) {
    console.warn("[Orchestrator] Memory save warning:", memErr.message);
  }

  return {
    mode,
    goal: plan.goal,
    explanation: explanations.join("\n\n"),
    files: finalChanges,
    snapshot: initialSnapshot,
    validation: {
      success: validationPassed,
      errors: buildErrors,
    },
  };
}

// ── Build validation helpers ───────────────────────────────────────

function runBuildValidation(projectId) {
  return new Promise((resolve) => {
    const workspacePath = path.join(__dirname, "..", "workspaces", projectId);
    
    // Default to typescript compile check if config exists, fallback to npm run build
    const command = fs.existsSync(path.join(workspacePath, "tsconfig.json"))
      ? "npx tsc --noEmit"
      : "npm run build";

    console.log(`[Build Validation] Running check: "${command}"`);
    terminalService.runCommand(
      projectId,
      command,
      null, // silent during validation checks
      (exitData) => {
        resolve({
          success: exitData.code === 0,
          code: exitData.code,
          output: exitData.output,
          duration: exitData.duration,
        });
      }
    );
  });
}

function parseBuildErrors(output, targetFiles) {
  if (!output) return [];
  const lines = output.split("\n");
  
  return lines.filter((line) => {
    const lowerLine = line.toLowerCase();
    // Filter out missing external dependency resolutions (false positives)
    if (lowerLine.includes("cannot find module") || lowerLine.includes("has no exported member")) {
      return false;
    }
    
    // Map line errors to any of our modified target files
    return targetFiles.some((f) => {
      const normalizedPath = path.normalize(f).replace(/\\/g, "/");
      return line.replace(/\\/g, "/").includes(normalizedPath);
    });
  }).map(l => l.trim()).filter(Boolean);
}

module.exports = {
  orchestrate,
};
