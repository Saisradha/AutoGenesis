import { describe, it, expect } from "vitest";
import { validateGeneratedProject } from "@/lib/ai/codeValidator";
import { extractRequirements } from "@/lib/ai/stackDetector";
import { runSelfRepairLoop } from "@/lib/ai/repairEngine";
import { GeneratedProjectResult } from "@/lib/ai/llmProvider";

describe("Code Validator & Self-Repair Engine", () => {
  it("detects empty or stub files", () => {
    const spec = extractRequirements("Build a Python FastAPI backend");
    const files = [
      { path: "main.py", content: "" },
      { path: "requirements.txt", content: "# TODO: add packages later" },
    ];
    const result = validateGeneratedProject(spec, files);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === "EMPTY_FILE")).toBe(true);
  });

  it("detects syntax errors / unbalanced braces in generated code", () => {
    const spec = extractRequirements("Build a React dashboard");
    const files = [
      { path: "App.tsx", content: "export function App() { return <div><span>hello</div>; }" },
    ];
    // check balanced braces
    const brokenFiles = [
      { path: "index.js", content: "function broken() { if (true) { console.log('unclosed');" },
    ];
    const result = validateGeneratedProject(spec, brokenFiles);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === "SYNTAX_UNBALANCED_DELIMITERS")).toBe(true);
  });

  it("passes valid Python FastAPI project with all entrypoint and dependency requirements", () => {
    const spec = extractRequirements("Build a Python FastAPI backend with PostgreSQL");
    const files = [
      {
        path: "main.py",
        content: `from fastapi import FastAPI
app = FastAPI(title="Task Manager")

@app.get("/health")
def health():
    return {"status": "ok"}
`,
      },
      {
        path: "requirements.txt",
        content: `fastapi==0.110.0
uvicorn==0.28.0
asyncpg==0.29.0
sqlalchemy==2.0.28
`,
      },
    ];
    const result = validateGeneratedProject(spec, files);
    expect(result.valid).toBe(true);
    expect(result.issues.length).toBe(0);
    expect(result.passedChecks.length).toBeGreaterThan(0);
  });

  it("self repair loop succeeds immediately if initial project is already valid", async () => {
    const spec = extractRequirements("Build a Python FastAPI backend");
    const project: GeneratedProjectResult = {
      generationId: "gen_test_123",
      projectName: "fastapi-task",
      description: "FastAPI Task API",
      steps: ["Setup", "Build"],
      files: [
        { path: "main.py", content: "from fastapi import FastAPI\napp = FastAPI()" },
        { path: "requirements.txt", content: "fastapi\nuvicorn" },
      ],
      modelUsed: "test-model",
      spec,
    };
    const val = validateGeneratedProject(spec, project.files);
    const repairRes = await runSelfRepairLoop(project, spec, val);
    expect(repairRes.success).toBe(true);
    expect(repairRes.attemptsUsed).toBe(0);
  });
});
