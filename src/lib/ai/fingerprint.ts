import { createHash } from "crypto";

export interface GenerationIdentity {
  projectId: string;
  generationId: string;
  promptHash: string;
  normalizedPrompt: string;
  timestamp: number;
}

export interface IsolatedArtifact {
  projectId: string;
  generationId: string;
  promptHash: string;
  content: string;
  artifactType: "PRD" | "PLAN" | "CODE" | "MANIFEST";
  timestamp: number;
}

/**
 * Normalizes a prompt by trimming, collapsing spaces, and standardizing casing
 * to produce a stable fingerprint.
 */
export function normalizePrompt(prompt: string): string {
  if (!prompt || typeof prompt !== "string") return "";
  return prompt
    .trim()
    .toLowerCase()
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ");
}

/**
 * Deterministically hashes a normalized prompt using SHA-256.
 * Compatible with Node and standard JavaScript runtimes.
 */
export function computePromptHash(prompt: string): string {
  const normalized = normalizePrompt(prompt);
  try {
    return createHash("sha256").update(normalized).digest("hex").slice(0, 16);
  } catch {
    // Fallback for non-crypto runtimes (e.g. edge or lightweight browser contexts)
    let hash = 0;
    for (let i = 0; i < normalized.length; i++) {
      const char = normalized.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0;
    }
    return `hash_${Math.abs(hash).toString(16).padStart(8, "0")}`;
  }
}

/**
 * Creates a unique, strictly isolated Generation Identity for tracking
 * a user's synthesis request through every pipeline stage.
 */
export function createGenerationIdentity(
  projectId: string,
  prompt: string,
  customGenerationId?: string
): GenerationIdentity {
  const normalizedPrompt = normalizePrompt(prompt);
  const promptHash = computePromptHash(normalizedPrompt);
  const generationId =
    customGenerationId ||
    (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `gen_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);

  return {
    projectId: projectId || "anonymous-project",
    generationId,
    promptHash,
    normalizedPrompt,
    timestamp: Date.now(),
  };
}

/**
 * Verifies that an artifact strictly matches the current generation identity.
 * Rejects stale or contaminated artifacts from previous prompts or projects.
 */
export function validateArtifactMatch(
  artifact: Partial<IsolatedArtifact>,
  expected: GenerationIdentity
): { valid: boolean; reason?: string } {
  if (!artifact) {
    return { valid: false, reason: "Artifact is missing or null." };
  }

  if (artifact.projectId && artifact.projectId !== expected.projectId) {
    return {
      valid: false,
      reason: `Project ID mismatch: artifact belongs to '${artifact.projectId}', expected '${expected.projectId}'.`,
    };
  }

  if (artifact.generationId && artifact.generationId !== expected.generationId) {
    return {
      valid: false,
      reason: `Generation ID mismatch: artifact was produced by generation '${artifact.generationId}', expected '${expected.generationId}'.`,
    };
  }

  if (artifact.promptHash && artifact.promptHash !== expected.promptHash) {
    return {
      valid: false,
      reason: `Prompt hash mismatch: artifact was generated for prompt hash '${artifact.promptHash}', expected '${expected.promptHash}'.`,
    };
  }

  return { valid: true };
}
