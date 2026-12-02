/**
 * AutoGenesis — Backend Real LLM Provider
 *
 * Implements Non-Negotiable Rules #1, #4, #5, #14, #18 on the backend.
 */

const { extractRequirements } = require("./stackDetector");
const aiModels = require("../config/aiModels");
const { ProviderAccessError } = require("./providerAccessError");

function buildSystemPrompt(spec) {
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
1. Strict Stack Fidelity: Generate files for the EXACT requested programming language and framework. If Python was requested, generate Python files. If Django was requested, generate Django. If FastAPI was requested, generate FastAPI. If Java was requested, generate Java.
2. Complete Code: Never leave placeholder comments like "// TODO: implement", "# insert logic here", or "/* Add styles later */". Every function, endpoint, and component must be fully implemented.
3. Multi-File Modular Project: Generate a coherent project structure with proper imports between modules.
4. Output MUST be ONLY a single valid, parseable JSON object matching this schema:
{
  "projectName": "project-slug",
  "description": "Concise summary of architecture and features",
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
  ]
}
IMPORTANT: Output ONLY the raw JSON object. Do not wrap in markdown code blocks (\`\`\`json). No preamble or chit-chat.`;
}

function extractJsonPayload(rawText) {
  if (!rawText || typeof rawText !== "string") return null;

  let cleaned = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  const jsonFenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (jsonFenceMatch) {
    cleaned = jsonFenceMatch[1].trim();
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```[a-z]*\s*/i, "").replace(/\s*```$/, "").trim();
  }

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    cleaned = cleaned.slice(start, end + 1);
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    try {
      let inString = false;
      let escaped = false;
      const stack = [];

      for (let i = 0; i < cleaned.length; i++) {
        const c = cleaned[i];
        if (escaped) { escaped = false; continue; }
        if (c === "\\") { escaped = true; continue; }
        if (c === '"') { inString = !inString; continue; }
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
    } catch {
      return null;
    }
  }
}

async function generateProjectWithLLM(prompt, spec, options = {}) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const generationId = options.generationId || `gen_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

  if (!apiKey) {
    const errorMsg = "OPENROUTER_API_KEY is not configured on the server. Real LLM generation requires an active API key.";
    if (options.onEvent) {
      options.onEvent({
        type: "error",
        stage: "failed",
        message: errorMsg,
        generationId,
      });
    }
    throw new Error(errorMsg);
  }

  const systemPrompt = buildSystemPrompt(spec);
  const models = aiModels.getModelCandidates();
  const modelErrors = [];

  if (options.onEvent) {
    options.onEvent({
      type: "status",
      stage: "planning",
      message: `Synthesizing architecture spec: ${spec.language} (${spec.backend || spec.frontend || "Core"}) for domain "${spec.domain}"...`,
      generationId,
    });
  }

  for (const model of models) {
    try {
      if (options.onEvent) {
        options.onEvent({
          type: "status",
          stage: "generating",
          message: `Calling model ${model}...`,
          model,
          generationId,
        });
      }

      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        signal: options.signal || AbortSignal.timeout(45000),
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
            { role: "user", content: `Generate project for user prompt: "${prompt}"` },
          ],
          temperature: 0.2,
          max_tokens: 8000,
        }),
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new ProviderAccessError(res.status);
        }
        modelErrors.push(`${model} HTTP ${res.status}`);
        continue;
      }

      const data = await res.json();
      const rawContent = data.choices?.[0]?.message?.content?.trim() || "";

      if (!rawContent) {
        modelErrors.push(`${model}: Empty content returned`);
        continue;
      }

      const parsed = extractJsonPayload(rawContent);
      if (!parsed || !Array.isArray(parsed.files) || parsed.files.length === 0) {
        modelErrors.push(`${model}: Unable to parse structured files payload`);
        continue;
      }

      const validFiles = parsed.files
        .filter((f) => f && typeof f.path === "string" && typeof f.content === "string" && f.path.trim().length > 0)
        .map((f) => ({
          path: f.path.replace(/^[/\\]+/, "").trim(),
          content: f.content,
        }));

      if (validFiles.length === 0) {
        modelErrors.push(`${model}: No valid files found in payload`);
        continue;
      }

      const result = {
        generationId,
        projectName: parsed.projectName || `${spec.domain}-app`,
        description: parsed.description || prompt,
        steps: Array.isArray(parsed.steps) ? parsed.steps : ["Generate project files", "Verify architecture"],
        files: validFiles,
        modelUsed: model,
        spec,
      };

      if (options.onEvent) {
        options.onEvent({
          type: "complete",
          stage: "completed",
          message: `Successfully generated ${validFiles.length} files using ${model}.`,
          model,
          generationId,
          result,
        });
      }

      return result;
    } catch (err) {
      if (err instanceof ProviderAccessError) {
        options.onEvent?.({ type: "error", stage: "failed", message: err.message, generationId });
        throw err;
      }
      if (err.name === "AbortError" && options.signal?.aborted) {
        throw new Error("Generation request was aborted by client.");
      }
      modelErrors.push(`${model}: ${err.message}`);
    }
  }

  const finalError = `All LLM candidates failed to generate project. Errors: [${modelErrors.join("; ")}].`;
  if (options.onEvent) {
    options.onEvent({
      type: "error",
      stage: "failed",
      message: finalError,
      generationId,
    });
  }

  throw new Error(finalError);
}

module.exports = {
  buildSystemPrompt,
  extractJsonPayload,
  generateProjectWithLLM,
};
