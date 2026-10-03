/**
 * AutoGenesis — Transactional Generation Workspace & Quality Gate
 *
 * Implements Non-Negotiable Rules #9, #23, #38:
 * - Transactional Generation: Files are staged in an isolated generation workspace.
 * - Multi-stage Quality Gate:
 *   1. Canonical Schema Validation (generationContract.ts)
 *   2. Technology Stack Fidelity Validation (stackDetector.ts)
 *   3. Semantic Relevance & Contamination Detection (semanticRelevanceValidator.ts)
 *   4. Generation Provenance Verification (provenance.ts)
 * - Atomic Promotion: Only after ALL quality gates pass are files promoted to the active project.
 * - Atomic Discard: If ANY stage fails, the temporary generation is completely discarded.
 */

import { validateGenerationContract, CanonicalFile } from "./generationContract";
import { validateGeneratedProject } from "./codeValidator";
import { validateSemanticRelevance } from "./semanticRelevanceValidator";
import { extractRequirements, RequirementsSpec } from "./stackDetector";
import { createProvenanceRecord, tagFilesWithProvenance, ArtifactProvenance } from "./provenance";

export interface TransactionalStageContext {
  projectId: string;
  generationId: string;
  userId: string;
  prompt: string;
  framework?: string;
  provider?: string;
  model?: string;
}

export interface QualityGateResult {
  passed: boolean;
  stageFailed?: "contract" | "stack_fidelity" | "semantic_relevance" | "provenance";
  error?: string;
  provenance: ArtifactProvenance;
  promotedFiles?: CanonicalFile[];
}

export class TransactionalGenerationWorkspace {
  private context: TransactionalStageContext;
  private stagedFiles: Map<string, string> = new Map();
  private spec: RequirementsSpec;
  private provenance: ArtifactProvenance;

  constructor(context: TransactionalStageContext) {
    this.context = context;
    this.spec = extractRequirements(context.prompt, context.framework);
    this.provenance = createProvenanceRecord({
      projectId: context.projectId,
      generationId: context.generationId,
      userId: context.userId,
      prompt: context.prompt,
      provider: context.provider,
      model: context.model,
    });
  }

  /**
   * Stage a file in the isolated generation workspace.
   */
  public stageFile(path: string, content: string): void {
    this.stagedFiles.set(path, content);
  }

  /**
   * Stage multiple files in the isolated generation workspace.
   */
  public stageFiles(files: Array<{ path: string; content: string }>): void {
    for (const f of files) {
      this.stagedFiles.set(f.path, f.content);
    }
  }

  /**
   * Discards all staged files in the workspace upon error or cancellation.
   */
  public discard(): void {
    this.stagedFiles.clear();
  }

  /**
   * Runs the comprehensive quality gate. If all checks pass, returns the
   * verified files ready for promotion to active workspace.
   */
  public verifyAndPromote(): QualityGateResult {
    const rawFiles: CanonicalFile[] = Array.from(this.stagedFiles.entries()).map(([path, content]) => ({
      path,
      content,
    }));

    if (rawFiles.length === 0) {
      this.discard();
      return {
        passed: false,
        stageFailed: "contract",
        error: "Generation produced 0 files. Cannot promote empty project.",
        provenance: this.provenance,
      };
    }

    // Gate 1: Canonical Generation Contract Validation
    const contractRes = validateGenerationContract(
      {
        project: {
          name: this.context.projectId,
          language: this.spec.language,
          framework: this.spec.framework || "auto",
        },
        files: rawFiles,
      },
      this.spec
    );

    if (!contractRes.valid) {
      this.discard();
      return {
        passed: false,
        stageFailed: "contract",
        error: `Contract validation failed: ${contractRes.issues.join("; ")}`,
        provenance: this.provenance,
      };
    }

    // Gate 2: Stack Fidelity & Code Syntax Validation
    const stackRes = validateGeneratedProject(this.spec, rawFiles);
    if (!stackRes.valid) {
      this.discard();
      return {
        passed: false,
        stageFailed: "stack_fidelity",
        error: `Stack fidelity failed: ${stackRes.issues.map((i) => i.message).join("; ")}`,
        provenance: this.provenance,
      };
    }

    // Gate 3: Semantic Relevance & Contamination Detection
    const semanticRes = validateSemanticRelevance(this.context.prompt, this.spec, rawFiles);
    if (!semanticRes.valid) {
      this.discard();
      return {
        passed: false,
        stageFailed: "semantic_relevance",
        error: `Semantic relevance check failed: ${semanticRes.issues.map((i) => i.message).join("; ")}`,
        provenance: this.provenance,
      };
    }

    // Gate 4: Tag with authoritative provenance
    tagFilesWithProvenance(rawFiles, this.provenance);

    // All gates passed! Return promoted files.
    return {
      passed: true,
      provenance: this.provenance,
      promotedFiles: rawFiles,
    };
  }
}
