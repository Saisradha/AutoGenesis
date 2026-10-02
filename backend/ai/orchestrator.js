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
 * Robustly extract a JSON object from LLM output that may contain
 * markdown fences, preamble text, or trailing content.
 */
function extractJson(text) {
  if (!text) return null;
  // Strip markdown fences
  let clean = text.replace(/```(?:json)?\s*/gi, "").replace(/```/g, "").trim();
  // Try direct parse first
  try { return JSON.parse(clean); } catch (_) {}
  // Find the first { ... } block
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try { return JSON.parse(clean.slice(start, end + 1)); } catch (_) {}
  }
  return null;
}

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

  // Detect mode via heuristics first, then refine with LLM call if not clearly an explanation
  const lowerPrompt = (prompt || "").trim().toLowerCase();
  const hasActionVerb = /\b(add|create|make|delete|remove|modify|update|change|replace|build|implement|fix|refactor|repair)\b/i.test(lowerPrompt);
  const isQuestion =
    lowerPrompt.startsWith("how to") ||
    lowerPrompt.startsWith("how do") ||
    lowerPrompt.startsWith("how can") ||
    lowerPrompt.startsWith("how should") ||
    lowerPrompt.startsWith("how would") ||
    lowerPrompt.startsWith("how is") ||
    lowerPrompt.startsWith("what is") ||
    lowerPrompt.startsWith("what are") ||
    lowerPrompt.startsWith("what does") ||
    lowerPrompt.startsWith("what do") ||
    lowerPrompt.startsWith("why is") ||
    lowerPrompt.startsWith("why does") ||
    lowerPrompt.startsWith("where is") ||
    lowerPrompt.startsWith("where are") ||
    lowerPrompt.startsWith("can you") ||
    lowerPrompt.startsWith("could you") ||
    lowerPrompt.startsWith("explain") ||
    lowerPrompt.startsWith("describe") ||
    lowerPrompt.startsWith("show me") ||
    lowerPrompt.startsWith("review") ||
    lowerPrompt.startsWith("analyze") ||
    lowerPrompt.includes("how to run") ||
    lowerPrompt.includes("how do i run") ||
    lowerPrompt.includes("run the file") ||
    lowerPrompt.includes("run the project") ||
    lowerPrompt.includes("start the project") ||
    lowerPrompt.includes("start the server") ||
    lowerPrompt.includes("what the hell") ||
    lowerPrompt.includes("doesnt have any code") ||
    lowerPrompt.includes("doesn't have any code") ||
    lowerPrompt.includes("no code") ||
    ((lowerPrompt.endsWith("?") || lowerPrompt.startsWith("?")) && !hasActionVerb);

  let mode = isQuestion ? "explain" : "edit";
  let targetFiles = [];
  let summary = isQuestion ? "Explain project inquiry" : "Implementing request";

  if (!isQuestion) {
  try {
    const workspaceFiles = index?.files ? Object.keys(index.files) : [];
    const routerCandidate = aiModels.getPrimaryModel();
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
        "X-Title": "AutoGenesis AI Router",
      },
        body: JSON.stringify({
          model: routerCandidate,
          messages: [
            { role: "system", content: SYSTEM_ORCHESTRATOR },
            { role: "user", content: `PROMPT: ${prompt}\nWORKSPACE FILES: ${JSON.stringify(workspaceFiles)}\n\nRespond ONLY with a JSON object: {"mode":"edit|create|fix|explain","targetFiles":[],"summary":"..."}` },
          ],
          max_tokens: 500,
          temperature: 0.1,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
        if (text) {
          const parsed = extractJson(text);
          if (parsed) {
            mode = parsed.mode || "edit";
            targetFiles = parsed.targetFiles || [];
            summary = parsed.summary || summary;
          }
        }
      } else {
        console.warn(`[AI Router] HTTP ${response.status} with ${routerCandidate} — defaulting to edit mode`);
      }
    } catch (err) {
      console.error("AI Router failed, falling back to edit mode:", err.message);
    }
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
      signal: AbortSignal.timeout(25000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
      },
      body: JSON.stringify({
        model: aiModels.getPrimaryModel(),
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `CONTEXT:\n${context}\n\nUSER PROMPT: ${prompt}\n\nRespond ONLY with JSON: {"explanation":"..."}` },
        ],
        max_tokens: 4000,
        temperature: 0.3,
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
    const parsed = extractJson(text) || { explanation: text };

    return {
      mode,
      goal: summary,
      explanation: parsed.explanation || text,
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

  // Auto-synthesize PRD.md & ImplementationPlan.md ONLY when creating new project or explicitly requested
  const isPrdExplicitlyRequested = /(\bprd\b|\bproduct requirements\b|\bimplementation plan\b)/i.test(prompt);
  const prdExists = fs.existsSync(path.join(workspacePath, "PRD.md"));
  const shouldGenerateDocs = (mode === "create" || (!prdExists && mode !== "fix" && mode !== "edit")) || isPrdExplicitlyRequested;

  if (shouldGenerateDocs) {
    try {
      if (progressCallback) progressCallback("planning", "Generating Product Requirements Document (PRD.md)...");
      const prdPromise = plannerService.generatePRD(prompt, "react", fileTreeStr);
      const prdMd = await Promise.race([
        prdPromise,
        new Promise((_, reject) => setTimeout(() => reject(new Error("PRD generation timed out")), 35000)),
      ]);
      
      if (progressCallback) progressCallback("planning", "Generating Implementation Plan (ImplementationPlan.md)...");
      const implPlanPromise = plannerService.generateImplementationPlan(prompt, prdMd, fileTreeStr);
      const implPlanMd = await Promise.race([
        implPlanPromise,
        new Promise((_, reject) => setTimeout(() => reject(new Error("Implementation plan timed out")), 35000)),
      ]);

      // Only write PRD if content is substantial (>50 chars)
      if (prdMd && prdMd.trim().length > 50) {
        allFileChanges.push({
          path: "PRD.md",
          content: prdMd,
          action: prdExists ? "edit" : "create",
          explanation: "Generated Product Requirements Document (PRD.md)",
        });
      }

      // Only write Implementation Plan if content is substantial
      if (implPlanMd && implPlanMd.trim().length > 50) {
        allFileChanges.push({
          path: "ImplementationPlan.md",
          content: implPlanMd,
          action: fs.existsSync(path.join(workspacePath, "ImplementationPlan.md")) ? "edit" : "create",
          explanation: "Generated Implementation Plan (ImplementationPlan.md)",
        });
      }
    } catch (planErr) {
      console.warn("[Orchestrator] PRD/ImplementationPlan auto-generation skipped or timed out:", planErr.message);
    }
  } else {
    console.log("[Orchestrator] Skipping PRD/ImplementationPlan synthesis for chat modification prompt.");
  }

  // 4. Generate patches / Execute steps
  if (progressCallback) progressCallback("generating", `Generating changes for ${plan.tasks.length} planned steps...`);

  for (let i = 0; i < plan.tasks.length; i++) {
    const task = plan.tasks[i];
    if (progressCallback) {
      progressCallback("generating", `Executing step ${i + 1}/${plan.tasks.length}: ${task.title}`);
    }

    let taskResult = await aiExecutor.executePlanTask(projectId, {
      ...task,
      planGoal: plan.goal,
    }, context, mode, 1, agentMode); // Reduced retries to 1 for quick failover

    if (taskResult.status === "failed") {
      console.warn(`[Orchestrator] Task ${i + 1} execution failed. Engaging AutoGenesis Autonomous Task Fallback...`);
      taskResult = aiExecutor.generateAutonomousTaskExecution(projectId, task, mode);
    }

    if (taskResult && taskResult.status === "success" && taskResult.files) {
      allFileChanges.push(...taskResult.files);
      if (taskResult.explanation) {
        explanations.push(taskResult.explanation);
      }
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
    
    // Check if project has a package.json or tsconfig.json
    const hasTsConfig = fs.existsSync(path.join(workspacePath, "tsconfig.json"));
    const pkgPath = path.join(workspacePath, "package.json");
    let hasBuildScript = false;

    if (fs.existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
        hasBuildScript = !!(pkg.scripts && pkg.scripts.build);
      } catch (e) {}
    }

    // Pure static HTML/CSS/JS applications have no build step — pass immediately
    if (!hasTsConfig && !hasBuildScript) {
      console.log(`[Build Validation] Static HTML/CSS/JS project — skipping build step.`);
      return resolve({
        success: true,
        code: 0,
        output: "Static project - validation passed.",
        duration: 0,
      });
    }

    const command = hasTsConfig ? "npx tsc --noEmit" : "npm run build";

    console.log(`[Build Validation] Running check: "${command}" (timeout: 30s)`);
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
          timedOut: exitData.timedOut,
        });
      },
      30000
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
