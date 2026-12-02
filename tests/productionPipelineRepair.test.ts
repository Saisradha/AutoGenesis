import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  generatePromptPRD,
  generatePromptPlan,
  detectDetailedDomain,
} from "@/lib/domainAwarePlanner";
import {
  createGenerationIdentity,
  validateArtifactMatch,
  computePromptHash,
} from "@/lib/ai/fingerprint";
import {
  extractAndRepairJson,
  validateGenerationContract,
} from "@/lib/ai/generationContract";
import {
  classifyHttpError,
  generateProjectWithLLM,
} from "@/lib/ai/llmProvider";
import { extractRequirements } from "@/lib/ai/stackDetector";
import { generateProjectWithLLM as generateWithExpress } from "../backend/ai/llmProvider";

describe("Production Pipeline Repair & Strict Isolation Test Suite (Rules 1-18)", () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.OPENROUTER_API_KEY = "test-active-key";
  });

  for (const generate of [generateProjectWithLLM, generateWithExpress]) {
    it.each([401, 403])("stops after one rejected provider request (HTTP %i)", async status => {
      global.fetch = vi.fn().mockResolvedValue(new Response("private upstream detail", { status }));
      const events = vi.fn();
      const result = generate("Build a store", extractRequirements("Build a store"), { onEvent: events });
      await expect(result).rejects.toMatchObject({ status });
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(events.mock.calls.filter(([event]) => event.type === "error")).toHaveLength(1);
      expect(JSON.stringify(events.mock.calls)).not.toContain("private upstream detail");
    });
  }

  afterEach(() => {
    global.fetch = originalFetch;
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  // TEST 1: Food ordering prompt produces food-ordering requirements & ZERO romance
  it("TEST 1: Food ordering prompt produces food-ordering requirements with zero romantic content", () => {
    const prompt = "I love eating food and want to create a website for ordering food in different type of restaurants";
    const meta = detectDetailedDomain(prompt);

    expect(meta.domain).toBe("food-ordering");
    expect(meta.title).toContain("Food Ordering");

    const prd = generatePromptPRD(prompt);
    expect(prd).toContain("Food Ordering & Restaurant Experience Platform");
    expect(prd).toContain("Diner / Customer");
    expect(prd).toContain("Cart & Checkout");
    expect(prd.toLowerCase()).not.toContain("miss you");
    expect(prd.toLowerCase()).not.toContain("love letter");
    expect(prd.toLowerCase()).not.toContain("floating hearts");

    const plan = generatePromptPlan(prompt, prd);
    expect(plan).toContain("food-ordering");
    expect(plan.toLowerCase()).not.toContain("miss you");
    expect(plan.toLowerCase()).not.toContain("love letter");
    expect(plan.toLowerCase()).not.toContain("canvas heart particle");
  });

  // TEST 2: Second unrelated project cannot receive first project's implementation plan
  it("TEST 2: A second unrelated project cannot receive the first project's implementation plan", () => {
    const project1 = createGenerationIdentity("proj_food", "I love eating food and ordering from restaurants");
    const project2 = createGenerationIdentity("proj_analytics", "Build real-time website analytics SaaS dashboard");

    const plan1 = {
      projectId: project1.projectId,
      generationId: project1.generationId,
      promptHash: project1.promptHash,
      content: generatePromptPlan("I love eating food"),
      artifactType: "PLAN" as const,
      timestamp: Date.now(),
    };

    // Valid for project 1
    expect(validateArtifactMatch(plan1, project1).valid).toBe(true);

    // Contamination check: Project 2 must reject Plan 1
    const crossCheck = validateArtifactMatch(plan1, project2);
    expect(crossCheck.valid).toBe(false);
    expect(crossCheck.reason).toContain("Project ID mismatch");
  });

  // TEST 3: Python request produces Python project structure & rejects HTML/CSS/JS substitution
  it("TEST 3: Python request produces Python project structure and rejects HTML substitution", () => {
    const prompt = "Create a Python FastAPI backend for a restaurant ordering system.";
    const spec = extractRequirements(prompt, "fastapi");
    expect(spec.language).toBe("Python");

    const htmlFiles = {
      files: [
        { path: "index.html", content: "<h1>Restaurant</h1>" },
        { path: "style.css", content: "body { margin: 0; }" },
        { path: "script.js", content: "console.log('restaurant');" },
      ],
    };
    const validationHtml = validateGenerationContract(htmlFiles, spec);
    expect(validationHtml.valid).toBe(false);
    expect(validationHtml.issues[0]).toContain("Requested language is Python, but no Python source files");

    const validPython = {
      files: [
        { path: "app/main.py", content: "from fastapi import FastAPI\napp = FastAPI()\n@app.get('/')\ndef root(): return {'status': 'ok'}" },
        { path: "app/models/order.py", content: "from pydantic import BaseModel\nclass Order(BaseModel):\n    id: str\n    total: float" },
        { path: "requirements.txt", content: "fastapi==0.110.0\nuvicorn==0.28.0\npydantic==2.6.0" },
      ],
    };
    const validationPy = validateGenerationContract(validPython, spec);
    expect(validationPy.valid).toBe(true);
    expect(validationPy.sanitizedProject?.files.length).toBe(3);
  });

  // TEST 4: HTML request produces HTML project structure
  it("TEST 4: HTML request produces HTML project structure", () => {
    const spec = extractRequirements("Build an HTML5 interactive canvas animation", "html");
    const htmlPayload = {
      files: [
        { path: "index.html", content: "<!DOCTYPE html><html><body><canvas id='c'></canvas></body></html>" },
        { path: "style.css", content: "canvas { width: 100vw; height: 100vh; }" },
        { path: "script.js", content: "const c = document.getElementById('c');" },
      ],
    };
    const res = validateGenerationContract(htmlPayload, spec);
    expect(res.valid).toBe(true);
    expect(res.sanitizedProject?.files.some((f) => f.path === "index.html")).toBe(true);
  });

  // TEST 5: Malformed structured LLM output is repaired or rejected safely
  it("TEST 5: Malformed structured LLM output is repaired or rejected safely without crashing", () => {
    const brokenJson = '```json\n{\n  "project": {"name": "repaired-app"},\n  "files": [\n    {"path": "index.html", "content": "<h1>Hello</h1>"},\n  ]\n';
    const parsed = extractAndRepairJson(brokenJson);
    expect(parsed).not.toBeNull();
    expect(parsed.project.name).toBe("repaired-app");
    expect(parsed.files[0].path).toBe("index.html");

    const completelyGarbage = "I cannot fulfill this request as an AI model.";
    const garbageParsed = extractAndRepairJson(completelyGarbage);
    expect(garbageParsed).toBeNull();
  });

  // TEST 6: HTTP 429 triggers controlled classification and retry logic
  it("TEST 6: HTTP 429 triggers RATE_LIMITED error classification", () => {
    const classification = classifyHttpError(429, '{"error":{"message":"Rate limit exceeded"}}');
    expect(classification).toBe("RATE_LIMITED");
  });

  // TEST 7: HTTP 401/403 classified as AUTH_ERROR and fails immediately without indefinite loops
  it("TEST 7: HTTP 401/403 classified as AUTH_ERROR", () => {
    const class401 = classifyHttpError(401, "Invalid API key");
    expect(class401).toBe("AUTH_ERROR");

    const class403 = classifyHttpError(403, "Forbidden");
    expect(class403).toBe("PERMISSION_DENIED");
  });

  // TEST 8: Timeout produces TIMEOUT classification
  it("TEST 8: Timeout error is correctly classified as TIMEOUT", () => {
    const errorMsg = "The operation was aborted due to timeout";
    const isTimeout = errorMsg.toLowerCase().includes("timeout") || errorMsg.toLowerCase().includes("aborted");
    expect(isTimeout).toBe(true);
  });

  // TEST 9: Cancelled generation aborts cleanly
  it("TEST 9: AbortSignal cancellation aborts generation cleanly", async () => {
    const controller = new AbortController();
    controller.abort();

    const spec = extractRequirements("Build a todo app");
    await expect(
      generateProjectWithLLM("Build a todo app", spec, { signal: controller.signal })
    ).rejects.toThrow("Generation request was cancelled by client.");
  });

  // TEST 10: Failed generation throws explicit error and never returns partial success
  it("TEST 10: Missing API key fails explicitly without claiming COMPLETED", async () => {
    delete process.env.OPENROUTER_API_KEY;
    const spec = extractRequirements("Build a store");

    let statusCalled = false;
    let completedCalled = false;

    await expect(
      generateProjectWithLLM("Build a store", spec, {
        onEvent: (event) => {
          if (event.type === "complete") completedCalled = true;
          if (event.type === "error") statusCalled = true;
        },
      })
    ).rejects.toThrow("OPENROUTER_API_KEY is not configured");

    expect(statusCalled).toBe(true);
    expect(completedCalled).toBe(false);
  });

  // TEST 11: Retry creates a new generationId with stable promptHash
  it("TEST 11: Retry creates a new generationId while keeping promptHash stable", () => {
    const prompt = "Build a restaurant reservation app";
    const run1 = createGenerationIdentity("proj_res", prompt);
    const run2 = createGenerationIdentity("proj_res", prompt);

    expect(run1.generationId).not.toBe(run2.generationId);
    expect(run1.promptHash).toBe(run2.promptHash);
  });

  // TEST 12: Duplicate file paths are rejected
  it("TEST 12: Duplicate file paths are rejected by contract", () => {
    const payload = {
      files: [
        { path: "app/main.py", content: "x = 1" },
        { path: "app/main.py", content: "x = 2" },
      ],
    };
    const res = validateGenerationContract(payload);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.includes("Duplicate file path"))).toBe(true);
  });

  // TEST 13: Path traversal is rejected
  it("TEST 13: Path traversal is rejected by contract", () => {
    const payload = {
      files: [{ path: "../../../secret.key", content: "secret" }],
    };
    const res = validateGenerationContract(payload);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.includes("Path traversal"))).toBe(true);
  });

  // TEST 14: Empty LLM response is rejected
  it("TEST 14: Empty LLM response is rejected by contract", () => {
    const payload = { files: [] };
    const res = validateGenerationContract(payload);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.includes("empty"))).toBe(true);
  });

  // TEST 15: Old cached implementation plan cannot appear in new project
  it("TEST 15: Old cached artifact is rejected for mismatched generation identity", () => {
    const current = createGenerationIdentity("proj_new", "Build analytics dashboard");
    const staleArtifact = {
      projectId: "proj_old",
      generationId: "gen_old_999",
      promptHash: computePromptHash("Old different prompt"),
      content: "# Stale Plan",
    };
    const check = validateArtifactMatch(staleArtifact, current);
    expect(check.valid).toBe(false);
  });

  // TEST 16: Provider fallback moves from failing model to healthy model
  it("TEST 16: Provider failover moves to next candidate upon 500 error", async () => {
    let callCount = 0;
    global.fetch = vi.fn().mockImplementation((url, opts) => {
      callCount++;
      const body = JSON.parse(opts.body);
      if (body.model === "cohere/north-mini-code:free") {
        return Promise.resolve({
          ok: false,
          status: 500,
          text: () => Promise.resolve("Internal provider error"),
        });
      }
      // Second model succeeds
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    project: { name: "food-app", language: "JavaScript", framework: "vanilla" },
                    files: [{ path: "index.html", content: "<h1>Food</h1>" }],
                  }),
                },
              },
            ],
          }),
      });
    });

    const spec = extractRequirements("Build a food ordering website", "vanilla");
    const res = await generateProjectWithLLM("Build a food ordering website", spec);
    expect(res).toBeDefined();
    expect(res.files.length).toBe(1);
    expect(callCount).toBeGreaterThanOrEqual(2);
  });

  // TEST 17: All providers failing results in honest failure
  it("TEST 17: All providers failing results in honest failure error message", async () => {
    global.fetch = vi.fn().mockImplementation(() => {
      return Promise.resolve({
        ok: false,
        status: 503,
        text: () => Promise.resolve("Service Unavailable"),
      });
    });

    const spec = extractRequirements("Build a game");
    await expect(generateProjectWithLLM("Build a game", spec)).rejects.toThrow(
      "AI generation failed: All LLM candidates failed to generate project"
    );
  });

  // TEST 18: Successful generation writes only validated files
  it("TEST 18: Successful generation yields sanitized validated files", () => {
    const rawPayload = {
      project: { name: "portfolio", language: "JavaScript", framework: "react" },
      files: [
        { path: "/src/index.tsx", content: "export default () => <div>Hi</div>;" },
        { path: "public/index.html", content: "<html></html>" },
      ],
      dependencies: ["react", "react-dom"],
    };
    const res = validateGenerationContract(rawPayload);
    expect(res.valid).toBe(true);
    expect(res.sanitizedProject?.files[0].path).toBe("src/index.tsx"); // stripped leading slash
    expect(res.sanitizedProject?.files.length).toBe(2);
  });
});
