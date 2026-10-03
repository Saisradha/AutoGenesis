/**
 * AutoGenesis — Generation Provenance & Integrity Engine
 *
 * Implements Non-Negotiable Rules #3, #6, #21, #22, #38:
 * - Every generated file and artifact is tagged with full provenance:
 *   { projectId, generationId, userId, promptHash, generatedBy, provider, model, timestamp }
 * - Strong provenance verification before any artifact is displayed, promoted, or applied.
 * - Zero cross-user, cross-project, or cross-generation contamination.
 */

import { computePromptHash, normalizePrompt } from "./fingerprint";

export interface ArtifactProvenance {
  projectId: string;
  generationId: string;
  userId: string;
  promptHash: string;
  generatedBy: "llm" | "human" | "system";
  provider: string;
  model: string;
  timestamp: number;
}

export interface ProvenanceTaggedFile {
  path: string;
  content: string;
  provenance: ArtifactProvenance;
}

/**
 * Creates an authoritative provenance record for a generation request.
 */
export function createProvenanceRecord(params: {
  projectId: string;
  generationId: string;
  userId?: string;
  prompt: string;
  provider?: string;
  model?: string;
}): ArtifactProvenance {
  return {
    projectId: params.projectId,
    generationId: params.generationId,
    userId: params.userId || "anonymous",
    promptHash: computePromptHash(params.prompt),
    generatedBy: "llm",
    provider: params.provider || "openrouter",
    model: params.model || "openai/gpt-4o-mini",
    timestamp: Date.now(),
  };
}

/**
 * Attaches provenance records to an array of generated files.
 */
export function tagFilesWithProvenance(
  files: Array<{ path: string; content: string }>,
  provenance: ArtifactProvenance
): ProvenanceTaggedFile[] {
  return files.map((file) => ({
    path: file.path,
    content: file.content,
    provenance: { ...provenance },
  }));
}

export interface ProvenanceValidationResult {
  valid: boolean;
  mismatches: string[];
}

/**
 * Verifies that a generated file or artifact belongs strictly to the
 * active user, project, generation, and prompt fingerprint.
 *
 * Rejects any artifact originating from another project, another user,
 * an older generation, or an outdated prompt.
 */
export function verifyArtifactProvenance(
  artifactProvenance: ArtifactProvenance,
  expected: {
    projectId: string;
    generationId: string;
    userId?: string;
    prompt: string;
  }
): ProvenanceValidationResult {
  const mismatches: string[] = [];
  const expectedHash = computePromptHash(expected.prompt);

  if (artifactProvenance.projectId !== expected.projectId) {
    mismatches.push(
      `Project ID mismatch: artifact has '${artifactProvenance.projectId}', expected '${expected.projectId}'`
    );
  }

  if (artifactProvenance.generationId !== expected.generationId) {
    mismatches.push(
      `Generation ID mismatch: artifact has '${artifactProvenance.generationId}', expected '${expected.generationId}'`
    );
  }

  if (expected.userId && artifactProvenance.userId && artifactProvenance.userId !== "anonymous") {
    if (artifactProvenance.userId !== expected.userId) {
      mismatches.push(
        `User ID mismatch: artifact belongs to '${artifactProvenance.userId}', current user is '${expected.userId}'`
      );
    }
  }

  if (artifactProvenance.promptHash !== expectedHash) {
    mismatches.push(
      `Prompt fingerprint mismatch: artifact was generated for prompt hash '${artifactProvenance.promptHash}', current prompt hash is '${expectedHash}'`
    );
  }

  return {
    valid: mismatches.length === 0,
    mismatches,
  };
}
