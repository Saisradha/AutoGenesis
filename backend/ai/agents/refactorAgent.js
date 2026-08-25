const path = require("path");
const fs = require("fs");
const { performSeniorReview } = require("./seniorReviewAgent");

const aiModels = require("../../config/aiModels");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

/**
 * AI Automatic Refactor Agent
 * Automatically refactors code when Senior Review score is below target threshold.
 */
async function autoRefactor(projectId, workspacePath, options = {}) {
  const targetThreshold = options.passThreshold || 90;
  const maxIterations = options.maxIterations || 3;
  const targetPath = workspacePath || path.join(__dirname, "..", "..", "workspaces", projectId);
  
  let currentReview = await performSeniorReview(projectId, targetPath, { passThreshold: targetThreshold });
  const iterationLogs = [];

  iterationLogs.push({
    iteration: 0,
    score: currentReview.overallScore,
    isAccepted: currentReview.isAccepted,
    warningsCount: currentReview.warnings?.length || 0,
  });

  let currentIteration = 1;

  while (currentReview.overallScore < targetThreshold && currentIteration <= maxIterations) {
    console.log(`[RefactorAgent] Iteration ${currentIteration}/${maxIterations}: Current score ${currentReview.overallScore} < threshold ${targetThreshold}`);

    // Determine files to refactor from review suggestions and warnings
    const targetFiles = extractTargetFiles(currentReview, targetPath);

    for (const filePath of targetFiles) {
      await refactorSingleFile(filePath, currentReview);
    }

    // Re-run review
    currentReview = await performSeniorReview(projectId, targetPath, { passThreshold: targetThreshold });
    
    iterationLogs.push({
      iteration: currentIteration,
      score: currentReview.overallScore,
      isAccepted: currentReview.isAccepted,
      warningsCount: currentReview.warnings?.length || 0,
    });

    currentIteration++;
  }

  return {
    finalReview: currentReview,
    iterations: iterationLogs,
    totalIterations: currentIteration - 1,
    success: currentReview.overallScore >= targetThreshold,
  };
}

function extractTargetFiles(reviewReport, targetPath) {
  const fileSet = new Set();
  
  if (reviewReport.improvementSuggestions) {
    for (const sug of reviewReport.improvementSuggestions) {
      if (sug.targetFile) fileSet.add(sug.targetFile);
    }
  }
  if (reviewReport.warnings) {
    for (const warn of reviewReport.warnings) {
      if (warn.file) fileSet.add(warn.file);
    }
  }

  const result = [];
  for (const relPath of fileSet) {
    const fullPath = path.isAbsolute(relPath) ? relPath : path.join(targetPath, relPath);
    if (fs.existsSync(fullPath)) {
      result.push(fullPath);
    }
  }

  return result;
}

async function refactorSingleFile(filePath, reviewReport) {
  try {
    const content = fs.readFileSync(filePath, "utf8");
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      // Basic rule-based cleanup fallback
      let updated = content;
      updated = updated.replace(/console\.log\(.*?\);?/g, "// log removed by refactor agent");
      fs.writeFileSync(filePath, updated, "utf8");
      return;
    }

    const promptMessage = `You are an expert AI Refactoring Specialist.
Refactor the following file to improve performance, readability, architecture, and remove duplication.
File: ${filePath}

File Content:
\`\`\`
${content}
\`\`\`

Review feedback to address:
${JSON.stringify(reviewReport.warnings, null, 2)}
${JSON.stringify(reviewReport.improvementSuggestions, null, 2)}

Instructions:
- Return ONLY the updated file content inside a code block \`\`\`...\`\`\`.
- Do not remove essential exports or break working logic.
- Simplify code, remove redundant logs, optimize imports.`;

    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
        "X-Title": "AutoGenesis Refactor Agent",
      },
      body: JSON.stringify({
        model: aiModels.getPrimaryModel(),
        messages: [{ role: "user", content: promptMessage }],
        max_tokens: 2500,
        temperature: 0.1,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      const reply = data.choices?.[0]?.message?.content || "";
      const match = reply.match(/```(?:\w+)?\n([\s\S]*?)```/);
      const newCode = match ? match[1] : reply;

      if (newCode && newCode.trim().length > 10) {
        fs.writeFileSync(filePath, newCode, "utf8");
      }
    }
  } catch (err) {
    console.error(`Refactor failed for file ${filePath}:`, err.message);
  }
}

module.exports = {
  autoRefactor,
};
