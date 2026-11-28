/**
 * AutoGenesis — Canonical Generation Contract & Strict Schema Validator
 *
 * Implements Non-Negotiable Contract Requirements:
 * - One canonical generation schema format.
 * - Rigorous validation before any file creation:
 *   - `files` is a non-empty array
 *   - every file has a clean, non-empty relative path
 *   - every file has non-empty code content
 *   - no duplicate paths
 *   - no path traversal (`../`, absolute paths, leading slashes)
 *   - language/framework must match requested project (e.g. Python requests require Python files)
 * - Safe JSON repair engine handling markdown code fences, leading/trailing prose, and common syntax issues.
 */

import { RequirementsSpec } from "./stackDetector";

export interface CanonicalProjectMeta {
  name: string;
  description: string;
  language: string;
  framework: string;
}

export interface CanonicalFile {
  path: string;
  content: string;
}

export interface CanonicalCommands {
  install?: string;
  dev?: string;
  build?: string;
  test?: string;
}

export interface CanonicalGenerationSchema {
  project: CanonicalProjectMeta;
  files: CanonicalFile[];
  dependencies?: string[];
  commands?: CanonicalCommands;
  steps?: string[];
}

export interface ContractValidationResult {
  valid: boolean;
  issues: string[];
  sanitizedProject?: CanonicalGenerationSchema;
}

/**
 * Extracts and repairs structured JSON from LLM responses, stripping code fences,
 * markdown chatter, trailing comments, or fixing unbalanced wrappers.
 */
export function extractAndRepairJson(raw: string): any {
  if (!raw || typeof raw !== "string") return null;

  let text = raw.trim();

  // 1. Strip markdown code fences (```json ... ``` or ``` ...)
  const fenceRegex = /^```(?:json)?\s*\n([\s\S]*?)\n```$/i;
  const matchFence = text.match(fenceRegex);
  if (matchFence && matchFence[1]) {
    text = matchFence[1].trim();
  } else {
    // If not whole-string fence, find the first '{' and last '}'
    const firstBrace = text.indexOf("{");
    const lastBrace = text.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      text = text.slice(firstBrace, lastBrace + 1).trim();
    }
  }

  // 2. Direct JSON.parse
  try {
    return JSON.parse(text);
  } catch (err1) {
    // Controlled JSON repair attempt:
    try {
      // Fix trailing commas and comments
      const cleaned = text
        .replace(/,\s*([}\]])/g, "$1")
        .replace(/\/\*[\s\S]*?\*\/|([^:]|^)\/\/.*$/gm, "$1");

      let inString = false;
      let escaped = false;
      const stack: string[] = [];

      for (let i = 0; i < cleaned.length; i++) {
        const c = cleaned[i];
        if (escaped) {
          escaped = false;
          continue;
        }
        if (c === "\\") {
          escaped = true;
          continue;
        }
        if (c === '"') {
          inString = !inString;
          continue;
        }
        if (!inString) {
          if (c === "{" || c === "[") stack.push(c);
          else if (c === "}" && stack[stack.length - 1] === "{") stack.pop();
          else if (c === "]" && stack[stack.length - 1] === "[") stack.pop();
        }
      }

      let repaired = cleaned;
      if (inString) repaired += '"';
      while (stack.length > 0) {
        const open = stack.pop();
        repaired += open === "{" ? "}" : "]";
      }

      return JSON.parse(repaired);
    } catch (err2) {
      return null;
    }
  }
}

/**
 * Validates a parsed generation payload against the canonical contract.
 */
export function validateGenerationContract(
  payload: any,
  requestedSpec?: RequirementsSpec
): ContractValidationResult {
  const issues: string[] = [];

  if (!payload || typeof payload !== "object") {
    return { valid: false, issues: ["Payload is empty or not an object."] };
  }

  // Support legacy or flat payload shapes if converted:
  const rawFiles = payload.files;
  if (!Array.isArray(rawFiles)) {
    issues.push("Generation schema violation: `files` must be an array.");
    return { valid: false, issues };
  }

  if (rawFiles.length === 0) {
    issues.push("Generation schema violation: `files` array is empty. No files generated.");
    return { valid: false, issues };
  }

  const seenPaths = new Set<string>();
  const sanitizedFiles: CanonicalFile[] = [];

  for (let i = 0; i < rawFiles.length; i++) {
    const f = rawFiles[i];
    if (!f || typeof f !== "object") {
      issues.push(`File at index ${i} is not a valid object.`);
      continue;
    }

    if (typeof f.path !== "string" || !f.path.trim()) {
      issues.push(`File at index ${i} has an empty or invalid path.`);
      continue;
    }

    const cleanPath = f.path.trim().replace(/^[/\\]+/, "");

    // Path traversal check
    if (
      cleanPath.includes("..") ||
      cleanPath.startsWith("/") ||
      cleanPath.startsWith("\\") ||
      /^[a-zA-Z]:/.test(cleanPath)
    ) {
      issues.push(`Path traversal / unsafe file path detected: "${f.path}".`);
      continue;
    }

    // Duplicate path check
    const normalizedLowerPath = cleanPath.toLowerCase();
    if (seenPaths.has(normalizedLowerPath)) {
      issues.push(`Duplicate file path detected: "${cleanPath}".`);
      continue;
    }
    seenPaths.add(normalizedLowerPath);

    // File content check
    if (typeof f.content !== "string" || f.content.trim().length === 0) {
      issues.push(`File "${cleanPath}" has empty or invalid content.`);
      continue;
    }

    sanitizedFiles.push({
      path: cleanPath,
      content: f.content,
    });
  }

  if (sanitizedFiles.length === 0) {
    issues.push("No valid files remained after contract path sanitation.");
  }

  // Technology Stack Fidelity Check
  if (requestedSpec && requestedSpec.language) {
    const reqLang = requestedSpec.language.toLowerCase();
    if (reqLang.includes("python")) {
      const hasPythonFile = sanitizedFiles.some(
        (f) => f.path.endsWith(".py") || f.path === "requirements.txt" || f.path === "pyproject.toml"
      );
      if (!hasPythonFile) {
        issues.push(
          `Requested language is Python, but no Python source files (.py, requirements.txt) were found in the generated manifest.`
        );
      }
    } else if (reqLang.includes("java") && !reqLang.includes("javascript")) {
      const hasJavaFile = sanitizedFiles.some(
        (f) => f.path.endsWith(".java") || f.path === "pom.xml" || f.path === "build.gradle"
      );
      if (!hasJavaFile) {
        issues.push(
          `Requested language is Java, but no Java source files (.java, pom.xml) were found in the generated manifest.`
        );
      }
    }
  }

  if (issues.length > 0) {
    return { valid: false, issues };
  }

  const projectMeta: CanonicalProjectMeta = {
    name:
      payload.project?.name ||
      payload.projectName ||
      `${requestedSpec?.domain || "app"}-project`,
    description:
      payload.project?.description ||
      payload.description ||
      `Generated application for ${requestedSpec?.domain || "custom request"}`,
    language:
      payload.project?.language ||
      requestedSpec?.language ||
      "JavaScript",
    framework:
      payload.project?.framework ||
      requestedSpec?.framework ||
      requestedSpec?.frontend ||
      "auto",
  };

  return {
    valid: true,
    issues: [],
    sanitizedProject: {
      project: projectMeta,
      files: sanitizedFiles,
      dependencies: Array.isArray(payload.dependencies) ? payload.dependencies : [],
      commands: payload.commands || {},
      steps: Array.isArray(payload.steps) ? payload.steps : ["Generate project files", "Verify architecture"],
    },
  };
}
