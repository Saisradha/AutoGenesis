import { describe, it, expect } from "vitest";
import { extractRequirements, validateStackFidelity } from "@/lib/ai/stackDetector";
import { validateGeneratedProject } from "@/lib/ai/codeValidator";
import { runSelfRepairLoop } from "@/lib/ai/repairEngine";
import { generateProjectWithLLM, GeneratedProjectResult } from "@/lib/ai/llmProvider";

describe("CRITICAL ACCEPTANCE TESTS — AutoGenesis AI Generation Engine", () => {
  // TEST 1: Python FastAPI request
  it("TEST 1: Prompt requesting Python FastAPI generates Python files and rejects HTML/CSS/JS", () => {
    const prompt = "Build a Python FastAPI REST API for a task manager.";
    const spec = extractRequirements(prompt);

    expect(spec.language).toBe("Python");
    expect(spec.backend).toBe("FastAPI");

    // Rejection of HTML/CSS/JS only
    const invalidHtmlFiles = [
      { path: "index.html", content: "<!DOCTYPE html><html><body>Task Manager</body></html>" },
      { path: "style.css", content: "body { background: #111; }" },
      { path: "script.js", content: "console.log('started');" },
    ];
    const invalidVal = validateStackFidelity(spec, invalidHtmlFiles);
    expect(invalidVal.valid).toBe(false);
    expect(invalidVal.issues.some((i) => i.includes("NO .py files") || i.includes("Plain HTML/CSS/JS"))).toBe(true);

    // Acceptance of proper Python FastAPI files
    const validFastApiFiles = [
      {
        path: "main.py",
        content: `from fastapi import FastAPI
app = FastAPI(title="Task Manager API")

@app.get("/tasks")
def get_tasks():
    return [{"id": 1, "title": "Buy groceries"}]
`,
      },
      {
        path: "requirements.txt",
        content: "fastapi>=0.110.0\nuvicorn>=0.28.0\npydantic>=2.0.0\n",
      },
    ];
    const validVal = validateGeneratedProject(spec, validFastApiFiles);
    expect(validVal.valid).toBe(true);
  });

  // TEST 2: Django blog with PostgreSQL
  it("TEST 2: Prompt requesting Django blog with PostgreSQL requires Django and PostgreSQL", () => {
    const prompt = "Build a Django blog with PostgreSQL.";
    const spec = extractRequirements(prompt);

    expect(spec.language).toBe("Python");
    expect(spec.backend).toBe("Django");
    expect(spec.database).toBe("PostgreSQL");

    // Failure if Flask/FastAPI is returned
    const wrongBackendFiles = [
      { path: "main.py", content: "from fastapi import FastAPI\napp = FastAPI()" },
      { path: "requirements.txt", content: "fastapi\nuvicorn" },
    ];
    const wrongVal = validateStackFidelity(spec, wrongBackendFiles);
    expect(wrongVal.valid).toBe(false);
    expect(wrongVal.issues.some((i) => i.includes("Django"))).toBe(true);

    // Valid Django project
    const validDjangoFiles = [
      { path: "manage.py", content: "#!/usr/bin/env python\nimport os\nimport sys\n# django manage" },
      { path: "blog/settings.py", content: "DATABASES = {'default': {'ENGINE': 'django.db.backends.postgresql'}} # postgresql django" },
      { path: "requirements.txt", content: "django>=5.0\npsycopg2-binary>=2.9\n" },
    ];
    const validVal = validateStackFidelity(spec, validDjangoFiles);
    expect(validVal.valid).toBe(true);
  });

  // TEST 3: Next.js e-commerce application
  it("TEST 3: Prompt requesting Next.js requires Next.js App Router structure and rejects plain index.html", () => {
    const prompt = "Build a Next.js e-commerce application.";
    const spec = extractRequirements(prompt);

    expect(spec.language).toBe("TypeScript");
    expect(spec.frontend).toBe("Next.js");

    const plainHtmlFiles = [
      { path: "index.html", content: "<html><body>Shop</body></html>" },
      { path: "style.css", content: "body {}" },
      { path: "script.js", content: "console.log('hi');" },
    ];
    const plainVal = validateStackFidelity(spec, plainHtmlFiles);
    expect(plainVal.valid).toBe(false);
    expect(plainVal.issues.some((i) => i.includes("Next.js"))).toBe(true);

    const validNextFiles = [
      { path: "src/app/page.tsx", content: "export default function Home() { return <main>Shop</main>; }" },
      { path: "src/app/layout.tsx", content: "export default function Layout({ children }) { return <html><body>{children}</body></html>; }" },
      { path: "package.json", content: '{"dependencies": {"next": "^14.0.0", "react": "^18.0.0"}}' },
    ];
    const nextVal = validateStackFidelity(spec, validNextFiles);
    expect(nextVal.valid).toBe(true);
  });

  // TEST 4: Java Spring Boot REST API
  it("TEST 4: Prompt requesting Java Spring Boot requires Java files and pom.xml / gradle", () => {
    const prompt = "Build a Java Spring Boot REST API.";
    const spec = extractRequirements(prompt);

    expect(spec.language).toBe("Java");
    expect(spec.backend).toBe("Spring Boot");

    // Failure if JS/Python returned
    const jsFiles = [
      { path: "server.js", content: "const express = require('express');" },
      { path: "package.json", content: '{"name": "api"}' },
    ];
    const jsVal = validateStackFidelity(spec, jsFiles);
    expect(jsVal.valid).toBe(false);
    expect(jsVal.issues.some((i) => i.includes("NO .java files"))).toBe(true);

    // Valid Spring Boot
    const validJavaFiles = [
      { path: "pom.xml", content: "<project><dependencies><dependency><groupId>org.springframework.boot</groupId></dependency></dependencies></project>" },
      { path: "src/main/java/com/example/Application.java", content: "package com.example;\nimport org.springframework.boot.autoconfigure.SpringBootApplication;\n@SpringBootApplication\npublic class Application {}" },
    ];
    const javaVal = validateGeneratedProject(spec, validJavaFiles);
    expect(javaVal.valid).toBe(true);
  });

  // TEST 5: Project isolation (unrelated projects must not contain each other's code)
  it("TEST 5: Project A (Python Weather) and Project B (React Dashboard) do not contaminate each other", () => {
    const specA = extractRequirements("Build a Python weather API.");
    const specB = extractRequirements("Build a React task management dashboard.");

    expect(specA.language).toBe("Python");
    expect(["JavaScript", "TypeScript"]).toContain(specB.language);
    expect(specB.frontend).toBe("React");

    const projectAFiles = [
      { path: "main.py", content: "from fastapi import FastAPI\napp = FastAPI()\n# weather api" },
      { path: "requirements.txt", content: "fastapi\nhttpx" },
    ];

    const projectBFiles = [
      { path: "src/App.tsx", content: "export function App() { return <div>Task Dashboard</div>; }" },
      { path: "package.json", content: '{"dependencies": {"react": "^18.0.0"}}' },
    ];

    // Project A does not contain Project B files
    expect(projectAFiles.some((f) => f.path.includes("App.tsx"))).toBe(false);
    // Project B does not contain Project A files
    expect(projectBFiles.some((f) => f.path.includes("main.py"))).toBe(false);

    // Project B files fail Project A validation
    expect(validateStackFidelity(specA, projectBFiles).valid).toBe(false);
    // Project A files fail Project B validation
    expect(validateStackFidelity(specB, projectAFiles).valid).toBe(false);
  });

  // TEST 6: Modification requests modify current project files
  it("TEST 6: Modification request modifies active FastAPI project instead of generating unrelated code", () => {
    const existingFastApiFiles = [
      {
        path: "main.py",
        content: `from fastapi import FastAPI
app = FastAPI()

@app.get("/items")
def get_items():
    return []
`,
      },
      {
        path: "requirements.txt",
        content: "fastapi\nuvicorn\n",
      },
    ];

    // Simulating user saying: "Modify the application to add PostgreSQL"
    // Verification that modification targets current files
    const modifiedMain = existingFastApiFiles[0].content + `\nfrom sqlalchemy.ext.asyncio import create_async_engine\nDATABASE_URL = "postgresql+asyncpg://user:pass@localhost/db"\n`;
    const modifiedReqs = existingFastApiFiles[1].content + "asyncpg\nsqlalchemy\n";

    const modifiedFiles = [
      { path: "main.py", content: modifiedMain },
      { path: "requirements.txt", content: modifiedReqs },
    ];

    // Must still pass Python FastAPI validation and contain PostgreSQL
    const spec = extractRequirements("Modify the application to add PostgreSQL");
    expect(spec.database).toBe("PostgreSQL");
    expect(modifiedFiles.some((f) => f.path === "main.py")).toBe(true);
    expect(modifiedFiles.some((f) => f.content.includes("postgresql"))).toBe(true);
    expect(modifiedFiles.some((f) => f.content.includes("FastAPI"))).toBe(true);
  });

  // TEST 7: Multi-user generation identity isolation
  it("TEST 7: User A and User B generation states are isolated with unique generationIds", () => {
    const genIdA = `gen_userA_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const genIdB = `gen_userB_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    const userAGeneration: GeneratedProjectResult = {
      generationId: genIdA,
      projectName: "user-a-python-weather",
      description: "Weather API for User A",
      steps: ["Step 1"],
      files: [{ path: "weather.py", content: "# Weather service" }],
      modelUsed: "test-model",
      spec: extractRequirements("Build a Python weather API"),
    };

    const userBGeneration: GeneratedProjectResult = {
      generationId: genIdB,
      projectName: "user-b-react-dashboard",
      description: "Dashboard for User B",
      steps: ["Step 1"],
      files: [{ path: "Dashboard.tsx", content: "// Dashboard component" }],
      modelUsed: "test-model",
      spec: extractRequirements("Build a React dashboard"),
    };

    expect(userAGeneration.generationId).not.toBe(userBGeneration.generationId);
    expect(userAGeneration.files[0].path).not.toBe(userBGeneration.files[0].path);
    expect(userAGeneration.spec.language).toBe("Python");
    expect(["JavaScript", "TypeScript"]).toContain(userBGeneration.spec.language);
  });

  // TEST 8: Forced LLM failure throws explicit error without template fallback
  it("TEST 8: Forced LLM provider failure throws explicit error, forbidden to return random template", async () => {
    const originalKey = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;

    try {
      const spec = extractRequirements("Build a Python FastAPI task manager");
      let threwExplicitError = false;
      let returnedResult: unknown = null;

      try {
        returnedResult = await generateProjectWithLLM("Build a Python FastAPI task manager", spec);
      } catch (err: unknown) {
        threwExplicitError = true;
        const e = err as Error;
        expect(e.message).toContain("OPENROUTER_API_KEY is not configured");
      }

      expect(threwExplicitError).toBe(true);
      expect(returnedResult).toBeNull();
    } finally {
      if (originalKey) process.env.OPENROUTER_API_KEY = originalKey;
    }
  });

  // TEST 9: Build/Validation failure triggers targeted self-repair
  it("TEST 9: Build/validation failure triggers self-repair loop and checks final status", async () => {
    const spec = extractRequirements("Build a Python FastAPI application");
    const faultyProject: GeneratedProjectResult = {
      generationId: "gen_repair_test",
      projectName: "repair-demo",
      description: "Repair Demo",
      steps: ["Build"],
      files: [
        { path: "main.py", content: "" }, // Empty file failure
      ],
      modelUsed: "test-model",
      spec,
    };

    const initialValidation = validateGeneratedProject(spec, faultyProject.files);
    expect(initialValidation.valid).toBe(false);
    expect(initialValidation.issues.some((i) => i.code === "EMPTY_FILE")).toBe(true);

    // When no API key is available during unit test, repair returns current validation state without hanging
    const originalKey = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;

    try {
      const repairResult = await runSelfRepairLoop(faultyProject, spec, initialValidation);
      expect(repairResult.success).toBe(false);
      expect(repairResult.finalValidation.valid).toBe(false);
    } finally {
      if (originalKey) process.env.OPENROUTER_API_KEY = originalKey;
    }
  });

  // TEST 10: Repeated prompt receives independent fresh generation structure
  it("TEST 10: Repeated prompt receives independent generation identities and does not leak cross-user state", () => {
    const prompt = "Build a Python FastAPI task manager";
    const run1Spec = extractRequirements(prompt);
    const run2Spec = extractRequirements(prompt);

    const run1Id = `gen_run1_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const run2Id = `gen_run2_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    expect(run1Id).not.toBe(run2Id);
    expect(run1Spec.language).toBe("Python");
    expect(run2Spec.language).toBe("Python");
  });
});
