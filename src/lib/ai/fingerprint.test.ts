import { describe, it, expect } from "vitest";
import {
  normalizePrompt,
  computePromptHash,
  createGenerationIdentity,
  validateArtifactMatch,
} from "./fingerprint";

describe("Prompt Fingerprinting & Context Isolation", () => {
  it("normalizes prompts consistently", () => {
    const p1 = "  I LOVE Eating Food!  And want A Website...  ";
    const p2 = "i love eating food! and want a website...";
    expect(normalizePrompt(p1)).toBe(normalizePrompt(p2));
  });

  it("produces deterministic SHA-256 hashes", () => {
    const hash1 = computePromptHash("I love eating food and want to create a website for ordering food");
    const hash2 = computePromptHash("  i love eating food and want to create a website for ordering food  ");
    expect(hash1).toBe(hash2);
    expect(hash1.length).toBeGreaterThan(6);
  });

  it("creates a unique generation identity per request", () => {
    const id1 = createGenerationIdentity("proj-1", "Build restaurant ordering app");
    const id2 = createGenerationIdentity("proj-1", "Build restaurant ordering app");
    expect(id1.projectId).toBe("proj-1");
    expect(id2.projectId).toBe("proj-1");
    expect(id1.promptHash).toBe(id2.promptHash);
    expect(id1.generationId).not.toBe(id2.generationId); // Unique generation IDs!
  });

  it("rejects artifacts with mismatched project ID or generation ID", () => {
    const currentIdentity = createGenerationIdentity("proj-food", "I love eating food");

    const validArtifact = {
      projectId: currentIdentity.projectId,
      generationId: currentIdentity.generationId,
      promptHash: currentIdentity.promptHash,
      content: "# Food Ordering PRD",
      artifactType: "PRD" as const,
      timestamp: Date.now(),
    };
    expect(validateArtifactMatch(validArtifact, currentIdentity).valid).toBe(true);

    const oldProjectArtifact = {
      ...validArtifact,
      projectId: "proj-romantic",
    };
    const oldProjCheck = validateArtifactMatch(oldProjectArtifact, currentIdentity);
    expect(oldProjCheck.valid).toBe(false);
    expect(oldProjCheck.reason).toContain("Project ID mismatch");

    const staleGenerationArtifact = {
      ...validArtifact,
      generationId: "old_gen_12345",
    };
    const staleGenCheck = validateArtifactMatch(staleGenerationArtifact, currentIdentity);
    expect(staleGenCheck.valid).toBe(false);
    expect(staleGenCheck.reason).toContain("Generation ID mismatch");

    const wrongPromptArtifact = {
      ...validArtifact,
      promptHash: "hash_different",
    };
    const wrongPromptCheck = validateArtifactMatch(wrongPromptArtifact, currentIdentity);
    expect(wrongPromptCheck.valid).toBe(false);
    expect(wrongPromptCheck.reason).toContain("Prompt hash mismatch");
  });
});
