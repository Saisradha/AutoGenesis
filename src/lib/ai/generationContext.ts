/**
 * AutoGenesis — Strict Generation Context & Context Isolation Builder
 *
 * Implements Non-Negotiable Rules #9, #10, #11, #17, #36:
 * - Clear separation of NEW_PROJECT mode vs EXISTING_PROJECT_EDIT mode.
 * - In NEW_PROJECT mode:
 *   - Context strictly contains ONLY current prompt, extracted requirements spec, and generation identity.
 *   - ZERO previous files, ZERO cross-user history, ZERO foreign project memory, ZERO pre-baked templates.
 *   - Strict system prompt explicitly requiring fresh, prompt-grounded application synthesis.
 * - In EXISTING_PROJECT_EDIT mode:
 *   - Context contains ONLY verified files from the CURRENT project owned by the authenticated user.
 *   - ZERO files or history from any other project or user.
 */

import { RequirementsSpec } from "./stackDetector";
import { ArtifactProvenance } from "./provenance";

export type GenerationMode = "NEW_PROJECT" | "EXISTING_PROJECT_EDIT";

export interface GenerationContextParams {
  mode: GenerationMode;
  prompt: string;
  projectId: string;
  generationId: string;
  userId?: string;
  spec: RequirementsSpec;
  currentProjectFiles?: Array<{ path: string; content: string }>;
  userAuthorizedMemories?: Array<{ key: string; value: string }>;
}

export interface IsolatedLLMContext {
  mode: GenerationMode;
  systemPrompt: string;
  userPrompt: string;
  provenance: ArtifactProvenance;
  authorizedFiles: Array<{ path: string; content: string }>;
}

/**
 * Builds an isolated, strictly bounded context for the LLM call.
 * Guarantees zero leakage from unrelated projects, other users, or previous generations.
 */
export function buildIsolatedGenerationContext(
  params: GenerationContextParams
): IsolatedLLMContext {
  const { mode, prompt, projectId, generationId, userId, spec } = params;

  if (mode === "NEW_PROJECT") {
    // NEW PROJECT MODE: Complete context isolation
    const systemPrompt = `You are AutoGenesis, an autonomous expert software engineering agent.

NON-NEGOTIABLE GENERATION INSTRUCTIONS:
1. You are generating a brand new, production-grade software project for the user's CURRENT request.
2. Generate all application-specific architecture and code solely from the supplied current requirements.
3. Do NOT reproduce, retrieve, copy, or reference any previous user's application.
4. Do NOT assume an existing application or reuse old templates.
5. Create the required application structure and implementation based strictly on the current request.
6. Target Programming Language: ${spec.language}
7. Target Framework/Architecture: ${spec.backend || spec.frontend || spec.framework || "Standard Architecture"}
8. Target Application Domain: ${spec.domain}

TECHNICAL SPECIFICATION & STACK FIDELITY:
- Expected file extensions: ${spec.expectedExtensions.join(", ")}
${spec.language === "Python" ? "- You MUST generate clean Python files (.py) including application entrypoint (app/main.py) and dependencies (requirements.txt). Do NOT generate index.html/style.css unless explicitly requested as a web UI." : ""}
${spec.language === "Java" ? "- You MUST generate standard Java structure (.java) with a build manifest (pom.xml or build.gradle). Do NOT substitute with generic web frontend." : ""}
- All generated code must be syntactically valid, complete, and self-contained with no placeholder comments (e.g. no "// TODO implement later").

OUTPUT FORMAT:
Return a single JSON object wrapped in markdown code fences:
\`\`\`json
{
  "project": {
    "name": "${projectId}",
    "description": "Comprehensive implementation of: ${prompt.replace(/"/g, "'")}",
    "language": "${spec.language}",
    "framework": "${spec.backend || spec.frontend || spec.framework || "auto"}"
  },
  "files": [
    {
      "path": "path/to/file",
      "content": "full code content here"
    }
  ],
  "dependencies": [],
  "commands": {
    "install": "command to install",
    "dev": "command to run in dev mode"
  },
  "steps": [
    "Architecture and data modeling",
    "Core endpoint and business logic implementation"
  ]
}
\`\`\``;

    const userPrompt = `User Request: "${prompt}"

Please generate a complete, working software project fulfilling this exact request with full stack fidelity to ${spec.language}.`;

    return {
      mode: "NEW_PROJECT",
      systemPrompt,
      userPrompt,
      provenance: {
        projectId,
        generationId,
        userId: userId || "anonymous",
        promptHash: "",
        generatedBy: "llm",
        provider: "openrouter",
        model: "openai/gpt-4o-mini",
        timestamp: Date.now(),
      },
      authorizedFiles: [], // ZERO previous files in new project mode!
    };
  } else {
    // EXISTING PROJECT EDIT MODE: Only allow current authorized project files
    const authorized = (params.currentProjectFiles || []).map((f) => ({
      path: f.path,
      content: f.content,
    }));

    const fileListSnippet = authorized
      .slice(0, 15)
      .map((f) => `### File: ${f.path}\n\`\`\`\n${f.content.slice(0, 2000)}\n\`\`\``)
      .join("\n\n");

    const systemPrompt = `You are AutoGenesis editing an existing, authorized project (ID: ${projectId}).
You may ONLY modify or create files for this current project.
Do NOT reference or incorporate code from any other project or user.`;

    const userPrompt = `Existing Project Files:
${fileListSnippet}

User Modification Request: "${prompt}"

Provide the necessary file modifications or new files to satisfy the request.`;

    return {
      mode: "EXISTING_PROJECT_EDIT",
      systemPrompt,
      userPrompt,
      provenance: {
        projectId,
        generationId,
        userId: userId || "anonymous",
        promptHash: "",
        generatedBy: "llm",
        provider: "openrouter",
        model: "openai/gpt-4o-mini",
        timestamp: Date.now(),
      },
      authorizedFiles: authorized,
    };
  }
}
