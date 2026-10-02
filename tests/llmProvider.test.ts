import { describe, it, expect, vi } from "vitest";
import { buildSystemPrompt, extractJsonPayload, generateProjectWithLLM } from "@/lib/ai/llmProvider";
import { extractRequirements } from "@/lib/ai/stackDetector";

describe("LLM Provider & Prompt Engine", () => {
  it("builds a system prompt tailored for Python FastAPI without hardcoding HTML/CSS/JS", () => {
    const spec = extractRequirements("Build a Python FastAPI backend with PostgreSQL and JWT");
    const prompt = buildSystemPrompt(spec);
    expect(prompt).toContain("Python 3.12+");
    expect(prompt).toContain("FastAPI");
    expect(prompt).toContain("PostgreSQL");
    expect(prompt).toContain("JWT");
    expect(prompt).not.toContain('"path": "index.html"');
    expect(prompt).not.toContain('"path": "style.css"');
    expect(prompt).not.toContain('"path": "script.js"');
  });

  it("builds a system prompt tailored for Java Spring Boot", () => {
    const spec = extractRequirements("Build a Java Spring Boot REST API");
    const prompt = buildSystemPrompt(spec);
    expect(prompt).toContain("Java 17+");
    expect(prompt).toContain("Spring Boot");
    expect(prompt).toContain("pom.xml or build.gradle");
  });

  it("extracts JSON payload from markdown fences", () => {
    const raw = "Here is the project:\n```json\n{\n  \"projectName\": \"task-api\",\n  \"files\": [\n    {\"path\": \"main.py\", \"content\": \"print('hello')\"}\n  ]\n}\n```";
    const parsed = extractJsonPayload(raw);
    expect(parsed).toBeDefined();
    expect(parsed.projectName).toBe("task-api");
    expect(parsed.files.length).toBe(1);
    expect(parsed.files[0].path).toBe("main.py");
  });

  it("extracts and repairs cut-off JSON payload", () => {
    const raw = '{"projectName": "cut-off", "files": [{"path": "app.py", "content": "import sys"';
    const parsed = extractJsonPayload(raw);
    expect(parsed).toBeDefined();
    expect(parsed.projectName).toBe("cut-off");
    expect(parsed.files.length).toBe(1);
    expect(parsed.files[0].path).toBe("app.py");
  });

  it("explicitly rejects and fails when API key is missing (Rule #14: No Silent Fallback)", async () => {
    const originalKey = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;

    try {
      const spec = extractRequirements("Build a Python FastAPI backend");
      await expect(generateProjectWithLLM("Build a Python FastAPI backend", spec)).rejects.toThrow(
        "OPENROUTER_API_KEY is not configured"
      );
    } finally {
      if (originalKey) process.env.OPENROUTER_API_KEY = originalKey;
    }
  });
});
