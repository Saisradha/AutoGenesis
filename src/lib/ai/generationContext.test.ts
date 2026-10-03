import { describe, it, expect } from "vitest";
import { buildIsolatedGenerationContext } from "./generationContext";
import { extractRequirements } from "./stackDetector";

describe("Strict Generation Context & Isolation Engine", () => {
  it("enforces complete context isolation in NEW_PROJECT mode", () => {
    const prompt = "Build a hospital management API in Python FastAPI";
    const spec = extractRequirements(prompt);

    const context = buildIsolatedGenerationContext({
      mode: "NEW_PROJECT",
      prompt,
      projectId: "proj-hosp",
      generationId: "gen-123",
      userId: "user-1",
      spec,
      currentProjectFiles: [
        { path: "old_leaked_file.js", content: "const leaked = true;" },
      ],
    });

    expect(context.mode).toBe("NEW_PROJECT");
    // In NEW_PROJECT mode, authorizedFiles MUST be empty
    expect(context.authorizedFiles).toHaveLength(0);
    // Leaked file content must not appear in user prompt or system prompt
    expect(context.userPrompt).not.toContain("old_leaked_file.js");
    expect(context.systemPrompt).not.toContain("old_leaked_file.js");
    // System prompt must enforce fresh generation
    expect(context.systemPrompt).toContain("Do NOT reproduce, retrieve, copy, or reference any previous user's application");
    expect(context.systemPrompt).toContain("Python");
  });

  it("permits current project files ONLY in EXISTING_PROJECT_EDIT mode", () => {
    const prompt = "Add a patient search endpoint";
    const spec = extractRequirements(prompt);

    const context = buildIsolatedGenerationContext({
      mode: "EXISTING_PROJECT_EDIT",
      prompt,
      projectId: "proj-hosp",
      generationId: "gen-124",
      userId: "user-1",
      spec,
      currentProjectFiles: [
        { path: "app/main.py", content: "from fastapi import FastAPI\napp = FastAPI()" },
      ],
    });

    expect(context.mode).toBe("EXISTING_PROJECT_EDIT");
    expect(context.authorizedFiles).toHaveLength(1);
    expect(context.userPrompt).toContain("app/main.py");
    expect(context.systemPrompt).toContain("You may ONLY modify or create files for this current project");
  });
});
