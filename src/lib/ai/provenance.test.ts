import { describe, it, expect } from "vitest";
import {
  createProvenanceRecord,
  tagFilesWithProvenance,
  verifyArtifactProvenance,
} from "./provenance";

describe("Generation Provenance Engine", () => {
  const prompt = "Build a real-time hospital appointment system in Python FastAPI";
  const projectId = "proj-hosp-123";
  const generationId = "gen-abc-999";
  const userId = "user-doctor-1";

  it("creates a complete provenance record with prompt hash", () => {
    const prov = createProvenanceRecord({
      projectId,
      generationId,
      userId,
      prompt,
      provider: "openrouter",
      model: "openai/gpt-4o-mini",
    });

    expect(prov.projectId).toBe(projectId);
    expect(prov.generationId).toBe(generationId);
    expect(prov.userId).toBe(userId);
    expect(prov.promptHash).toBeDefined();
    expect(prov.promptHash.length).toBeGreaterThan(0);
    expect(prov.generatedBy).toBe("llm");
    expect(prov.provider).toBe("openrouter");
    expect(prov.model).toBe("openai/gpt-4o-mini");
    expect(prov.timestamp).toBeGreaterThan(0);
  });

  it("tags generated files with provenance", () => {
    const prov = createProvenanceRecord({ projectId, generationId, userId, prompt });
    const files = [
      { path: "app/main.py", content: "from fastapi import FastAPI\napp = FastAPI()" },
      { path: "requirements.txt", content: "fastapi\nuvicorn" },
    ];

    const tagged = tagFilesWithProvenance(files, prov);
    expect(tagged).toHaveLength(2);
    expect(tagged[0].provenance.projectId).toBe(projectId);
    expect(tagged[1].provenance.generationId).toBe(generationId);
  });

  it("verifies matching artifact provenance successfully", () => {
    const prov = createProvenanceRecord({ projectId, generationId, userId, prompt });
    const result = verifyArtifactProvenance(prov, {
      projectId,
      generationId,
      userId,
      prompt,
    });

    expect(result.valid).toBe(true);
    expect(result.mismatches).toHaveLength(0);
  });

  it("rejects artifact from another project", () => {
    const prov = createProvenanceRecord({ projectId: "other-proj", generationId, userId, prompt });
    const result = verifyArtifactProvenance(prov, {
      projectId,
      generationId,
      userId,
      prompt,
    });

    expect(result.valid).toBe(false);
    expect(result.mismatches.some((m) => m.includes("Project ID mismatch"))).toBe(true);
  });

  it("rejects artifact from another generation (stale retry)", () => {
    const prov = createProvenanceRecord({ projectId, generationId: "old-gen-001", userId, prompt });
    const result = verifyArtifactProvenance(prov, {
      projectId,
      generationId: "new-gen-002",
      userId,
      prompt,
    });

    expect(result.valid).toBe(false);
    expect(result.mismatches.some((m) => m.includes("Generation ID mismatch"))).toBe(true);
  });

  it("rejects artifact from another user", () => {
    const prov = createProvenanceRecord({ projectId, generationId, userId: "user-attacker", prompt });
    const result = verifyArtifactProvenance(prov, {
      projectId,
      generationId,
      userId: "user-victim",
      prompt,
    });

    expect(result.valid).toBe(false);
    expect(result.mismatches.some((m) => m.includes("User ID mismatch"))).toBe(true);
  });

  it("rejects artifact from an altered prompt", () => {
    const prov = createProvenanceRecord({ projectId, generationId, userId, prompt: "Build an e-commerce store" });
    const result = verifyArtifactProvenance(prov, {
      projectId,
      generationId,
      userId,
      prompt: "Build a hospital appointment system",
    });

    expect(result.valid).toBe(false);
    expect(result.mismatches.some((m) => m.includes("Prompt fingerprint mismatch"))).toBe(true);
  });
});
