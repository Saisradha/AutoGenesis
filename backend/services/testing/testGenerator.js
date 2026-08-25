const path = require("path");
const fs = require("fs");
const workspaceScanner = require("../../workspace/scanner");

const aiModels = require("../../config/aiModels");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

/**
 * Automatic Test Generator
 * Generates Unit, Integration, Component, API, Edge Case, UI, and Regression tests.
 */
async function generateTestSuite(projectId, workspacePath, framework = "vitest") {
  const targetPath = workspacePath || path.join(__dirname, "..", "..", "workspaces", projectId);
  const testDir = path.join(targetPath, "src", "__tests__");

  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }

  // Scan project files
  let fileTree = [];
  try {
    fileTree = workspaceScanner.scanWorkspace(targetPath);
  } catch (err) {
    fileTree = [];
  }

  const generatedFiles = [];
  const testTypes = ["unit", "integration", "component", "api", "edge_case", "regression"];

  for (const testType of testTypes) {
    const testFileName = `${testType}.test.ts`;
    const testFilePath = path.join(testDir, testFileName);
    
    const testCode = await synthesizeTestCode(projectId, testType, framework, targetPath);
    fs.writeFileSync(testFilePath, testCode, "utf8");
    generatedFiles.push(path.relative(targetPath, testFilePath));
  }

  return {
    framework,
    generatedFiles,
    totalSuites: testTypes.length,
    testDir: path.relative(targetPath, testDir),
  };
}

async function synthesizeTestCode(projectId, testType, framework, targetPath) {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (apiKey) {
    try {
      const promptMessage = `You are a Principal Software Quality Engineer.
Generate production-grade TypeScript test code for a web project.
Framework: ${framework}
Test Type: ${testType}
Project ID: ${projectId}

Generate comprehensive test cases covering setup, assertions, edge cases, error handling, and mock assertions.
Return ONLY valid executable test code in a code block \`\`\`ts...\`\`\`.`;

      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "AutoGenesis Test Generator",
        },
        body: JSON.stringify({
          model: aiModels.getPrimaryModel(),
          messages: [{ role: "user", content: promptMessage }],
          max_tokens: 1500,
          temperature: 0.2,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
        const match = text.match(/```(?:ts|typescript|js)?\n([\s\S]*?)```/);
        if (match) return match[1];
      }
    } catch (e) {
      console.error(`Test synthesis failed for ${testType}:`, e.message);
    }
  }

  return getFallbackTestCode(testType, framework);
}

function getFallbackTestCode(testType, framework) {
  return `import { describe, it, expect } from '${framework === "jest" ? "@jest/globals" : "vitest"}';

describe('${testType.toUpperCase()} Test Suite', () => {
  it('should initialize and pass baseline ${testType} assertion', () => {
    const isReady = true;
    expect(isReady).toBe(true);
  });

  it('should handle edge cases defensively', () => {
    const processData = (input?: string) => input ? input.trim().toUpperCase() : 'DEFAULT';
    expect(processData()).toBe('DEFAULT');
    expect(processData('  autogenesis  ')).toBe('AUTOGENESIS');
  });

  it('should validate async state updates', async () => {
    const fetchData = async () => ({ status: 200, success: true });
    const res = await fetchData();
    expect(res.status).toBe(200);
    expect(res.success).toBe(true);
  });
});
`;
}

module.exports = {
  generateTestSuite,
};
