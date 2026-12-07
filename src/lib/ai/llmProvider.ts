/**
 * AutoGenesis — Real LLM Generation Provider
 *
 * Implements Non-Negotiable Contract & Provider Rules:
 * - Proper provider abstraction with normalized error classification:
 *   SUCCESS, RATE_LIMITED, TIMEOUT, AUTH_ERROR, INVALID_REQUEST, MODEL_NOT_FOUND, SERVER_ERROR, NETWORK_ERROR, INVALID_OUTPUT
 * - Controlled HTTP 429 retry with exponential backoff & jitter before intelligent failover.
 * - Granular timeout handling with clean AbortController cancellation.
 * - Integration with Canonical Generation Contract and automated JSON repair.
 * - ZERO template fallbacks. Transparent, honest reporting on failures.
 */

import { RequirementsSpec } from "./stackDetector";
import { ProviderAccessError } from "../../../backend/ai/providerAccessError";
import {
  extractAndRepairJson,
  validateGenerationContract,
  CanonicalGenerationSchema,
} from "./generationContract";

export const extractJsonPayload = extractAndRepairJson;

export type LLMErrorClassification =
  | "SUCCESS"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "AUTH_ERROR"
  | "PERMISSION_DENIED"
  | "INVALID_REQUEST"
  | "MODEL_NOT_FOUND"
  | "SERVER_ERROR"
  | "NETWORK_ERROR"
  | "INVALID_OUTPUT";

export interface LLMProviderCandidateResult {
  model: string;
  classification: LLMErrorClassification;
  error?: string;
  durationMs: number;
}

export interface LLMGenerationOptions {
  generationId?: string;
  userId?: string;
  projectId?: string;
  conversationId?: string;
  onEvent?: (event: LLMStreamEvent) => void;
  signal?: AbortSignal;
  perModelTimeoutMs?: number;
}

export interface LLMStreamEvent {
  type: "status" | "token" | "plan" | "complete" | "error";
  stage?:
    | "planning"
    | "generating"
    | "writing"
    | "installing"
    | "building"
    | "testing"
    | "repairing"
    | "completed"
    | "failed";
  message?: string;
  content?: string;
  model?: string;
  generationId?: string;
  result?: GeneratedProjectResult;
}

export interface GeneratedFile {
  path: string;
  content: string;
  language?: string;
}

export interface GeneratedProjectResult {
  generationId: string;
  projectName: string;
  description: string;
  steps: string[];
  files: GeneratedFile[];
  modelUsed: string;
  spec: RequirementsSpec;
  dependencies?: string[];
  commands?: {
    install?: string;
    dev?: string;
    build?: string;
    test?: string;
  };
}

export function classifyHttpError(status: number, bodySnippet: string): LLMErrorClassification {
  if (status === 429) return "RATE_LIMITED";
  if (status === 401) return "AUTH_ERROR";
  if (status === 403) return "PERMISSION_DENIED";
  if (status === 400) return "INVALID_REQUEST";
  if (status === 404) return "MODEL_NOT_FOUND";
  if (status >= 500) return "SERVER_ERROR";
  return "NETWORK_ERROR";
}

export function getModelCandidateList(): string[] {
  const envModel = process.env.AI_MODEL?.trim();
  const envFallbacks = process.env.AI_FALLBACK_MODELS
    ? process.env.AI_FALLBACK_MODELS.split(",").map((m) => m.trim()).filter(Boolean)
    : [];

  const defaults = [
    envModel,
    ...envFallbacks,
    "cohere/north-mini-code:free",
    "stealth/tinsel-alpha",
    "liquid/lfm-3-1.7b:free",
    "nvidia/nemotron-3.5-super-vl:free",
    "google/gemma-4-31b-it:free",
    "google/gemma-4-26b-a4b-it:free",
    "openrouter/free",
  ].filter(Boolean) as string[];

  return Array.from(new Set(defaults));
}

export const DEFAULT_MODELS = getModelCandidateList();

export function buildSystemPrompt(spec: RequirementsSpec): string {
  const stackGuidelines = [];
  if (spec.language === "Python") {
    stackGuidelines.push(
      "- Primary Language: Python 3.12+",
      `- Framework: ${spec.backend || "FastAPI"}`,
      "- MUST include requirements.txt or pyproject.toml specifying all necessary dependencies",
      "- MUST include complete runnable Python code with clean modular structure (models, routes/views, schemas/services)",
      "- DO NOT generate plain HTML/CSS/JS without the requested Python backend!"
    );
  } else if (spec.language === "Java") {
    stackGuidelines.push(
      "- Primary Language: Java 17+",
      `- Framework: ${spec.backend || "Spring Boot"}`,
      "- MUST include pom.xml or build.gradle with dependencies",
      "- MUST include complete Java source files with package structure and annotations"
    );
  } else if (spec.frontend === "Next.js" || spec.language === "TypeScript") {
    stackGuidelines.push(
      "- Primary Language: TypeScript",
      "- Framework: Next.js (App Router) or React + Vite",
      "- Place Next.js routes under src/app/ (layout.tsx, page.tsx, globals.css)",
      "- MUST include package.json with scripts and dependencies"
    );
  } else {
    stackGuidelines.push(
      `- Primary Language: ${spec.language}`,
      spec.backend ? `- Backend: ${spec.backend}` : "",
      spec.frontend ? `- Frontend: ${spec.frontend}` : ""
    );
  }

  if (spec.database) {
    stackGuidelines.push(`- Database: ${spec.database}. Include connection setup, schemas/models, and migrations or query helpers.`);
  }

  if (spec.authentication) {
    stackGuidelines.push(`- Authentication: ${spec.authentication}. Implement secure password hashing, tokens/session handling, and route protection.`);
  }

  return `You are AutoGenesis, an expert full-stack principal software engineer and systems architect.
Your mission is to generate a COMPLETE, functional, production-ready software project strictly adhering to the user's requirements.

TARGET ARCHITECTURE SPECIFICATION:
${stackGuidelines.filter(Boolean).join("\n")}
Target Domain: ${spec.domain}
Required Features: ${spec.features.join(", ") || "Standard domain functionality"}

CRITICAL CODE ACCURACY RULES:
1. Strict Stack Fidelity: Generate files for the EXACT requested programming language and framework. If Python was requested, generate Python files (.py, requirements.txt). If Django was requested, generate Django. If FastAPI was requested, generate FastAPI. If Java was requested, generate Java.
2. Complete Code: Never leave placeholder comments like "// TODO: implement", "# insert logic here", or "/* Add styles later */". Every function, endpoint, and component must be fully implemented.
3. Multi-File Modular Project: Generate a coherent project structure with proper imports between modules.
4. Output MUST be ONLY a single valid, parseable JSON object matching this schema:
{
  "project": {
    "name": "project-slug",
    "description": "Concise summary of architecture and features",
    "language": "${spec.language}",
    "framework": "${spec.framework || spec.frontend || "auto"}"
  },
  "steps": [
    "Step 1: Setup dependencies and config",
    "Step 2: Implement core models and database schema",
    "Step 3: Build business logic and API endpoints",
    "Step 4: Connect user interface and integrations"
  ],
  "files": [
    {
      "path": "relative/path/to/file.ext",
      "content": "Complete, valid source code content"
    }
  ],
  "dependencies": ["dep1", "dep2"],
  "commands": {
    "install": "install command",
    "dev": "start command"
  }
}
IMPORTANT: Output ONLY the raw JSON object. Do not wrap in markdown code blocks (\`\`\`json). No preamble or conversation.`;
}

/**
 * Execute generation with strict provider error classification, controlled 429
 * backoff, and canonical schema validation.
 */
export async function generateProjectWithLLM(
  prompt: string,
  spec: RequirementsSpec,
  options: LLMGenerationOptions = {}
): Promise<GeneratedProjectResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const generationId =
    options.generationId || `gen_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

  if (!apiKey || !apiKey.trim()) {
    const errorMsg =
      "OPENROUTER_API_KEY is not configured on the server. Real LLM generation requires an active API key.";
    options.onEvent?.({
      type: "error",
      stage: "failed",
      message: errorMsg,
      generationId,
    });
    throw new Error(errorMsg);
  }

  const systemPrompt = buildSystemPrompt(spec);
  const models = getModelCandidateList();
  const attemptHistory: LLMProviderCandidateResult[] = [];
  const perModelTimeoutMs = options.perModelTimeoutMs || 35000;

  options.onEvent?.({
    type: "status",
    stage: "planning",
    message: `Synthesizing architecture spec: ${spec.language} (${spec.backend || spec.frontend || "Core"}) for domain "${spec.domain}"...`,
    generationId,
  });

  for (const model of models) {
    // Check if client cancelled before contacting model
    if (options.signal?.aborted) {
      throw new Error("Generation request was cancelled by client.");
    }

    let retry429Attempted = false;

    while (true) {
      const startTime = Date.now();
      options.onEvent?.({
        type: "status",
        stage: "generating",
        message: `Calling model ${model}...`,
        model,
        generationId,
      });

      // Dedicated per-model abort controller linked with client signal
      const modelController = new AbortController();
      const timeoutId = setTimeout(() => modelController.abort(), perModelTimeoutMs);

      const abortHandler = () => modelController.abort();
      options.signal?.addEventListener("abort", abortHandler);

      try {
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          signal: modelController.signal,
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": process.env.APP_URL || "https://autogenesis.app",
            "X-Title": "AutoGenesis Real Engine",
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: `Generate software project for user prompt: "${prompt}"` },
            ],
            temperature: 0.2,
            max_tokens: 8000,
          }),
        });

        clearTimeout(timeoutId);
        options.signal?.removeEventListener("abort", abortHandler);

        // 1. Check HTTP Errors & Classify
        if (!res.ok) {
          const classification = classifyHttpError(res.status, "");

          attemptHistory.push({
            model,
            classification,
            error: `HTTP ${res.status}`,
            durationMs: Date.now() - startTime,
          });

          // Non-retryable authentication failure
          if (classification === "AUTH_ERROR" || classification === "PERMISSION_DENIED") {
            throw new ProviderAccessError(res.status);
          }

          // Controlled 429 Rate Limit Handling with backoff
          if (classification === "RATE_LIMITED" && !retry429Attempted) {
            retry429Attempted = true;
            const retryAfterSec = parseInt(res.headers.get("Retry-After") || "0", 10);
            const backoffMs = retryAfterSec > 0
              ? Math.min(retryAfterSec * 1000, 3000)
              : Math.min(1000 + Math.random() * 500, 2500);

            options.onEvent?.({
              type: "status",
              stage: "generating",
              message: `Model ${model} rate-limited (HTTP 429). Backing off for ${Math.round(backoffMs)}ms...`,
              model,
              generationId,
            });

            await new Promise((r) => setTimeout(r, backoffMs));
            continue; // Retry once with backoff on same model
          }

          console.warn(`[LLMProvider] Model ${model} failed with ${classification}, failing over to next candidate.`);
          break; // Fail over to next model candidate
        }

        // 2. Parse Raw LLM Response
        const data = await res.json();
        const rawContent = data.choices?.[0]?.message?.content?.trim() || "";

        if (!rawContent) {
          attemptHistory.push({
            model,
            classification: "INVALID_OUTPUT",
            error: "Empty content returned from model",
            durationMs: Date.now() - startTime,
          });
          break;
        }

        // 3. Extract and Validate against Canonical Generation Contract
        const parsed = extractAndRepairJson(rawContent);
        if (!parsed) {
          attemptHistory.push({
            model,
            classification: "INVALID_OUTPUT",
            error: "Unable to parse structured JSON payload",
            durationMs: Date.now() - startTime,
          });
          break;
        }

        const contractCheck = validateGenerationContract(parsed, spec);
        if (!contractCheck.valid || !contractCheck.sanitizedProject) {
          attemptHistory.push({
            model,
            classification: "INVALID_OUTPUT",
            error: `Contract validation failed: ${contractCheck.issues.join("; ")}`,
            durationMs: Date.now() - startTime,
          });
          break;
        }

        const sanitized = contractCheck.sanitizedProject;

        const result: GeneratedProjectResult = {
          generationId,
          projectName: sanitized.project.name,
          description: sanitized.project.description,
          steps: sanitized.steps || ["Generate project files", "Verify architecture"],
          files: sanitized.files,
          modelUsed: model,
          spec,
          dependencies: sanitized.dependencies,
          commands: sanitized.commands,
        };

        options.onEvent?.({
          type: "complete",
          stage: "completed",
          message: `Successfully generated ${sanitized.files.length} files using ${model}.`,
          model,
          generationId,
          result,
        });

        return result;
      } catch (err: any) {
        clearTimeout(timeoutId);
        options.signal?.removeEventListener("abort", abortHandler);
        if (err instanceof ProviderAccessError) {
          options.onEvent?.({ type: "error", stage: "failed", message: err.message, generationId });
          throw err;
        }

        if (options.signal?.aborted) {
          throw new Error("Generation request was cancelled by client.");
        }

        const isTimeout =
          err.name === "AbortError" ||
          err.message?.toLowerCase().includes("aborted") ||
          err.message?.toLowerCase().includes("timeout");

        const classification: LLMErrorClassification = isTimeout ? "TIMEOUT" : "NETWORK_ERROR";

        attemptHistory.push({
          model,
          classification,
          error: isTimeout ? `Operation timed out after ${perModelTimeoutMs}ms` : err.message,
          durationMs: Date.now() - startTime,
        });

        console.warn(`[LLMProvider] Model ${model} encountered ${classification}:`, err.message);
        break; // Move to next model
      }
    }
  }

  // All configured candidates exhausted — Transparent honest failure reporting
  const formattedErrors = attemptHistory
    .map((h) => `${h.model}: ${h.classification}${h.error ? ` (${h.error})` : ""}`)
    .join("; ");

  const finalError = `AI generation failed: All LLM candidates failed to generate project. Errors: [${formattedErrors}].`;
  options.onEvent?.({
    type: "error",
    stage: "failed",
    message: finalError,
    generationId,
  });

  throw new Error(finalError);
}
