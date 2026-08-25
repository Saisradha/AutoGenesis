const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const { getAdapter } = require("./adapters");
const { readFileContent } = require("../../ai/context");
const aiPatcher = require("../../ai/patcher");
const { computeDiff, computeDiffStats } = require("../../ai/editor");
const gitService = require("../gitService");
const logger = require("./logger");
const notifier = require("./notifier");
const monitoring = require("./monitoring");

const aiModels = require("../../config/aiModels");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const WORKSPACES_DIR = path.join(__dirname, "..", "..", "workspaces");

function runWorkspaceCommand(workspacePath, command) {
  try {
    const output = execSync(command, { cwd: workspacePath, stdio: "pipe", timeout: 15000 });
    return { success: true, log: output.toString().trim() };
  } catch (err) {
    return {
      success: false,
      log: err.stderr ? err.stderr.toString().trim() : (err.stdout ? err.stdout.toString().trim() : err.message)
    };
  }
}

function hasScript(workspacePath, scriptName) {
  try {
    const pkgPath = path.join(workspacePath, "package.json");
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      return pkg.scripts && pkg.scripts[scriptName];
    }
  } catch (e) {}
  return false;
}

/**
 * Production AI self-healing operator.
 * Implements full Self-Healing Pipeline: Anomaly -> AI Patch -> Lint -> Test -> Git Commit -> Git Push -> Preview Deploy -> Health Check -> Prod Deploy.
 */
async function diagnoseAndRepairDeployment(projectId, errorLog, affectedFiles = [], provider = "docker") {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set.");

  const workspacePath = path.join(WORKSPACES_DIR, projectId);
  const logPrefix = `[${new Date().toISOString()}] [AI-REPAIR]`;

  console.log(`[AI Operator] Starting self-healing diagnostics for project ${projectId}...`);
  logger.addLogs(projectId, [{
    source: "ai",
    severity: "warning",
    message: `${logPrefix} Anomaly detected. Initializing autonomous bug repair pipeline.`
  }]);

  // 1. Gather code context for files listed in the error log
  let codeContext = "";
  affectedFiles.forEach(file => {
    const content = readFileContent(workspacePath, file);
    if (content !== null) {
      codeContext += `\n--- Content of ${file} ---\n${content}\n`;
    }
  });

  // If no affected files specified, let's scan the workspace directory to find potential crashers
  if (affectedFiles.length === 0) {
    try {
      const files = fs.readdirSync(workspacePath);
      // Look for app.js, index.js, package.json, server.js, etc.
      const candidateFiles = files.filter(f => f.endsWith(".js") || f.endsWith(".ts") || f === "package.json");
      candidateFiles.slice(0, 3).forEach(file => {
        const content = readFileContent(workspacePath, file);
        if (content !== null) {
          codeContext += `\n--- Content of ${file} ---\n${content}\n`;
          affectedFiles.push(file);
        }
      });
    } catch (e) {}
  }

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
    // Phase 1 & 2: Query OpenRouter
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
        "X-Title": "AutoGenesis Production AI Operator",
      },
      body: JSON.stringify({
        model: aiModels.getPrimaryModel(),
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

    logger.addLogs(projectId, [{
      source: "ai",
      severity: "info",
      message: `${logPrefix} AI generated code patches. Explanation: ${parsed.explanation}`
    }]);

    // Phase 3: Prepare file patches and write to workspace disk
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
    logger.addLogs(projectId, [{
      source: "ai",
      severity: "info",
      message: `${logPrefix} Patched ${patches.length} files successfully on disk.`
    }]);

    // Phase 4: Run Code Linter
    let lintOutput = "Skipped (no lint script)";
    if (hasScript(workspacePath, "lint")) {
      logger.addLogs(projectId, [{ source: "ai", severity: "info", message: `${logPrefix} Running code linter checks...` }]);
      const result = runWorkspaceCommand(workspacePath, "npm run lint");
      lintOutput = result.log;
      if (!result.success) {
        logger.addLogs(projectId, [{
          source: "ai",
          severity: "warning",
          message: `${logPrefix} Linter warning/error check returned: ${lintOutput.substring(0, 200)}... Proceeding with caution.`
        }]);
      } else {
        logger.addLogs(projectId, [{ source: "ai", severity: "info", message: `${logPrefix} Code linting check passed.` }]);
      }
    }

    // Phase 5: Run Unit Tests
    let testOutput = "Skipped (no test script)";
    if (hasScript(workspacePath, "test")) {
      logger.addLogs(projectId, [{ source: "ai", severity: "info", message: `${logPrefix} Running quality verification tests...` }]);
      const result = runWorkspaceCommand(workspacePath, "npm test");
      testOutput = result.log;
      if (!result.success) {
        throw new Error(`Self-healing tests validation failed: ${testOutput.substring(0, 300)}`);
      }
      logger.addLogs(projectId, [{ source: "ai", severity: "info", message: `${logPrefix} All tests verification passed.` }]);
    }

    // Phase 6: Git Commit repair
    let commitHash = "local-fix";
    try {
      const committed = gitService.gitCommit(projectId, `fix(self-heal): resolve production crash - ${parsed.explanation.substring(0, 60)}`);
      if (committed) {
        const gitStatus = gitService.gitStatus(projectId);
        commitHash = gitStatus.lastCommit ? gitStatus.lastCommit.hash : "local-commit";
        logger.addLogs(projectId, [{
          source: "git",
          severity: "info",
          message: `${logPrefix} Git commit successfully created: ${commitHash}`
        }]);
      }
    } catch (e) {
      logger.addLogs(projectId, [{
        source: "git",
        severity: "warning",
        message: `${logPrefix} Git commit skipped or failed: ${e.message}`
      }]);
    }

    // Phase 7: Git Push to remote (if remote origin is connected)
    try {
      const gitStatus = gitService.gitStatus(projectId);
      if (gitStatus.connected) {
        logger.addLogs(projectId, [{ source: "git", severity: "info", message: `${logPrefix} Pushing repair commit to GitHub...` }]);
        // Mock remote url or pull from env
        const remoteUrl = process.env.GITHUB_WORKSPACE_REMOTE || "https://github.com/autogenesis/project.git";
        gitService.gitPush(projectId, remoteUrl);
        logger.addLogs(projectId, [{ source: "git", severity: "info", message: `${logPrefix} Push successful.` }]);
      }
    } catch (e) {
      logger.addLogs(projectId, [{
        source: "git",
        severity: "warning",
        message: `${logPrefix} Git push skipped: ${e.message}`
      }]);
    }

    // Phase 8: Create Preview Deployment to verify stability
    logger.addLogs(projectId, [{ source: "deploy", severity: "info", message: `${logPrefix} Building and deploying Preview Environment...` }]);
    const adapter = getAdapter(provider);
    const previewDeployment = await adapter.deploy(projectId, "preview");
    logger.addLogs(projectId, [{
      source: "deploy",
      severity: "info",
      message: `${logPrefix} Preview Deployment live: ${previewDeployment.url} (ID: ${previewDeployment.id})`
    }]);

    // Phase 9: Run Health Checks on Preview
    logger.addLogs(projectId, [{ source: "deploy", severity: "info", message: `${logPrefix} Running active health checks on Preview build...` }]);
    const stats = monitoring.getHealthStats(projectId, previewDeployment.id);
    if (stats.errorRate > 0.5 || stats.availability < 99.0) {
      throw new Error(`Preview environment failed health checks validation! Error rate: ${stats.errorRate}%, Availability: ${stats.availability}%`);
    }
    logger.addLogs(projectId, [{ source: "deploy", severity: "info", message: `${logPrefix} Preview health check passed.` }]);

    // Phase 10: Redeploy to Production
    logger.addLogs(projectId, [{ source: "deploy", severity: "info", message: `${logPrefix} Promoting fix to Production environment...` }]);
    const prodDeployment = await adapter.deploy(projectId, "production");

    // Save to deployments history
    const historyPath = path.join(workspacePath, ".autogenesis", "deployments.json");
    let history = [];
    if (fs.existsSync(historyPath)) {
      try {
        history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
      } catch (e) {}
    }
    history.push({
      ...prodDeployment,
      id: prodDeployment.id,
      branch: "main",
      durationSeconds: Math.round(prodDeployment.buildTimeMs / 1000),
      aiAgent: "Self-Healing Operator",
    });
    fs.writeFileSync(historyPath, JSON.stringify(history, null, 2), "utf8");

    logger.addLogs(projectId, [{
      source: "deploy",
      severity: "info",
      message: `${logPrefix} Production successfully promoted and online! URL: ${prodDeployment.url}`
    }]);

    // Dispatch incident resolved notifications
    await notifier.sendNotification(projectId, "ai_repair", {
      diagnosis: parsed.explanation,
      deploymentId: prodDeployment.id,
      url: prodDeployment.url,
    });

    return {
      success: true,
      diagnosis: parsed.explanation,
      patchesApplied: patches.map(p => p.path),
      commitHash,
      preview: previewDeployment,
      deployment: prodDeployment,
    };
  } catch (err) {
    console.error("AI self-healing failed:", err.message);
    logger.addLogs(projectId, [{
      source: "ai",
      severity: "error",
      message: `${logPrefix} Autonomous bug repair pipeline aborted: ${err.message}`
    }]);

    await notifier.sendNotification(projectId, "deployment_failure", {
      error: `Self-healing crash: ${err.message}`,
    });

    return {
      success: false,
      error: err.message,
    };
  }
}

module.exports = {
  diagnoseAndRepairDeployment,
};

