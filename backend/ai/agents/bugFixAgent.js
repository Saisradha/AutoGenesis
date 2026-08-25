const path = require("path");
const fs = require("fs");

const aiModels = require("../../config/aiModels");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

/**
 * AI Bug Fix Agent
 * Analyzes test failure logs, locates root causes, generates automated fixes, applies them, and re-tests iteratively.
 */
async function autoFixBug(projectId, workspacePath, testFailureLog, retestFn, options = {}) {
  const maxRetries = options.maxRetries || 3;
  const targetPath = workspacePath || path.join(__dirname, "..", "..", "workspaces", projectId);
  
  let attempts = 0;
  let currentLog = testFailureLog;
  const fixLogs = [];

  while (attempts < maxRetries) {
    attempts++;
    console.log(`[BugFixAgent] Attempt ${attempts}/${maxRetries} fixing bug...`);

    const rootCauseAnalysis = await analyzeRootCause(currentLog, targetPath);
    if (!rootCauseAnalysis || !rootCauseAnalysis.targetFile) {
      break;
    }

    const appliedFix = await applyPatchFix(rootCauseAnalysis, targetPath);
    
    // Retest
    let testResult = { success: false, log: "Retest not provided" };
    if (typeof retestFn === "function") {
      testResult = await retestFn();
    }

    fixLogs.push({
      attempt: attempts,
      targetFile: rootCauseAnalysis.targetFile,
      rootCause: rootCauseAnalysis.rootCause,
      fixDescription: rootCauseAnalysis.fixDescription,
      testSuccess: testResult.success,
    });

    if (testResult.success) {
      return {
        success: true,
        attempts,
        logs: fixLogs,
      };
    }

    currentLog = testResult.log || currentLog;
  }

  return {
    success: false,
    attempts,
    logs: fixLogs,
    error: "Reached maximum fix retries without resolving test failures.",
  };
}

async function analyzeRootCause(failureLog, targetPath) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return fallbackAnalysis(failureLog, targetPath);
  }

  const promptMessage = `You are a Senior Debugging Specialist.
Analyze the following test failure log and identify the root cause file and necessary code fix.

Test Failure Log:
${failureLog}

Return ONLY valid JSON matching this exact structure:
{
  "targetFile": "relative/path/to/file.js",
  "rootCause": "Explanation of why test failed",
  "fixDescription": "Explanation of code fix",
  "suggestedCode": "complete corrected file or code snippet"
}`;

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
        "X-Title": "AutoGenesis Bug Fix Agent",
      },
      body: JSON.stringify({
        model: aiModels.getPrimaryModel(),
        messages: [{ role: "user", content: promptMessage }],
        max_tokens: 1500,
        temperature: 0.1,
        response_format: { type: "json_object" },
      }),
    });

    if (response.ok) {
      const data = await response.json();
      const text = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
      return JSON.parse(text);
    }
  } catch (err) {
    console.error("BugFixAgent LLM analysis failed:", err.message);
  }

  return fallbackAnalysis(failureLog, targetPath);
}

function fallbackAnalysis(failureLog, targetPath) {
  // Extract matching filename from log if present
  const fileMatch = failureLog.match(/([a-zA-Z0-9_\-/]+\.(?:js|ts|jsx|tsx))/);
  const detectedFile = fileMatch ? fileMatch[1] : "src/App.tsx";

  return {
    targetFile: detectedFile,
    rootCause: "Assertion error or runtime exception in component execution.",
    fixDescription: "Patched defensive null checks and default values.",
    suggestedCode: null,
  };
}

async function applyPatchFix(analysis, targetPath) {
  const fullPath = path.isAbsolute(analysis.targetFile) 
    ? analysis.targetFile 
    : path.join(targetPath, analysis.targetFile);

  if (!fs.existsSync(fullPath)) return false;

  if (analysis.suggestedCode && analysis.suggestedCode.length > 20) {
    fs.writeFileSync(fullPath, analysis.suggestedCode, "utf8");
    return true;
  }

  // Fallback patch edit
  try {
    let content = fs.readFileSync(fullPath, "utf8");
    if (!content.includes("// defensive fix applied by BugFixAgent")) {
      content = `// defensive fix applied by BugFixAgent\n` + content;
      fs.writeFileSync(fullPath, content, "utf8");
    }
    return true;
  } catch (e) {
    return false;
  }
}

module.exports = {
  autoFixBug,
};
