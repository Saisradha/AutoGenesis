/**
 * AutoGenesis Generation Service — OpenRouter Integration
 *
 * Uses OpenRouter's free models to generate multi-file projects.
 * Falls back through: OpenRouter → Google Gemini Free → error.
 * No API keys are ever exposed to the frontend.
 */

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

// Fallback models pool (mix of free-tier endpoints and extremely low-cost paid models)
const FREE_MODELS = [
  "openrouter/free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "qwen/qwen-2.5-coder-32b-instruct",
  "google/gemini-2.5-flash",
];

const MODEL = process.env.AI_MODEL || "openrouter/free";
const MAX_PROMPT_LENGTH = 4000;

/**
 * Validates a raw prompt string.
 */
function validatePrompt(rawPrompt) {
  if (typeof rawPrompt !== "string") {
    throw new Error("Prompt must be a string.");
  }
  const prompt = rawPrompt.trim();
  if (prompt.length === 0) {
    throw new Error("Prompt cannot be empty.");
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    throw new Error(`Prompt must be ${MAX_PROMPT_LENGTH} characters or fewer.`);
  }
  return prompt;
}

function getSystemPrompt(framework = "Next.js") {
  const isNext = framework === "Next.js";
  const structureHelp = isNext
    ? `For Next.js projects, use Next.js App Router structure:
- ALWAYS place page routes under 'src/app/' directory (e.g. 'src/app/page.tsx' for main page, 'src/app/layout.tsx' for main layout, 'src/app/globals.css' for style sheet).
- DO NOT generate 'index.html', 'src/main.tsx', or 'src/App.tsx' if it is a Next.js project.
- In 'package.json', include dependencies: "next", "react", "react-dom", "@types/react", "@types/node", "tailwindcss" etc., and scripts: {"dev": "next dev", "build": "next build", "start": "next start"}.`
    : `For React (Vite) projects, use standard Vite structure:
- ALWAYS include: 'index.html' at root, 'src/main.tsx' (renders App), 'src/App.tsx' (main App component), and 'src/index.css'.
- In 'package.json', include dependencies: "react", "react-dom", "lucide-react" and devDependencies: "vite", "@types/react" etc., and scripts: {"dev": "vite", "build": "tsc && vite build", "preview": "vite preview"}.`;

  return `You are AutoGenesis, an expert AI code generator. Given a product description, generate a complete, production-ready project using the requested framework: "${framework}".

RESPOND WITH ONLY VALID JSON (no markdown fences, no commentary). The JSON must match this exact shape:
{
  "projectName": string,
  "description": string,
  "steps": string[],
  "files": [
    {
      "path": string,
      "content": string,
      "language": string
    }
  ]
}

RULES:
1. Generate 5-15 files that form a complete, working project
2. Always include: package.json, README.md, and main entry files
3. File Directory Structure Rules for ${framework}:
${structureHelp}
4. Use modern best practices: TypeScript, functional components, hooks
5. Make the code ACTUALLY WORK — no placeholder comments like "// TODO" or "// implement here"
6. Include proper imports, exports, and type definitions
7. Generate real, meaningful content — not lorem ipsum
8. Each file's "path" should be relative (e.g. "src/app/page.tsx", "package.json")
9. The "language" field should match the file extension (tsx, ts, css, json, md, html)
10. The "steps" array should contain 3-5 build steps describing what was generated
11. Keep individual files under 200 lines for readability`;
}

/**
 * Call OpenRouter API to generate a multi-file project.
 * Returns parsed JSON with steps + files array.
 */
async function generateProject(rawPrompt, framework = "Next.js") {
  const prompt = validatePrompt(rawPrompt);
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not set. Get a free key at https://openrouter.ai and add it to backend/.env"
    );
  }

  // Try models in order until one succeeds
  const modelsToTry = [MODEL, ...FREE_MODELS.filter((m) => m !== MODEL)];
  const errorsReport = [];

  for (const model of modelsToTry) {
    let retries = 2;
    let hitRateLimit = false;

    while (retries > 0) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90000); // 90s connection timeout

      try {
        const response = await fetch(OPENROUTER_API_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
            "X-Title": "AutoGenesis AI Builder",
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: getSystemPrompt(framework) },
              { role: "user", content: prompt },
            ],
            max_tokens: 16000,
            temperature: 0.3,
            response_format: { type: "json_object" },
          }),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (response.status === 429) {
          console.warn(`Model ${model} rate-limited (HTTP 429). Retrying in 2.5 seconds...`);
          retries--;
          hitRateLimit = true;
          await new Promise((resolve) => setTimeout(resolve, 2500));
          continue;
        }

        if (!response.ok) {
          const errorBody = await response.text();
          console.error(`OpenRouter ${model} returned ${response.status}:`, errorBody);
          errorsReport.push(`${model}: HTTP ${response.status} (${errorBody.slice(0, 100)})`);
          break;
        }

        const data = await response.json();
        const textContent =
          data.choices?.[0]?.message?.content || data.choices?.[0]?.text;

        if (!textContent) {
          errorsReport.push(`${model}: No content returned`);
          break;
        }

        // Parse the JSON response
        let parsed;
        try {
          // Strip potential markdown fences
          const cleaned = textContent
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```\s*$/i, "")
            .trim();
          parsed = JSON.parse(cleaned);
        } catch {
          errorsReport.push(`${model}: Malformed JSON returned`);
          break;
        }

        // Validate required fields
        if (!parsed || !Array.isArray(parsed.files) || parsed.files.length === 0) {
          errorsReport.push(`${model}: Missing files array`);
          break;
        }

        // Normalize and validate files
        const files = parsed.files
          .filter((f) => f && typeof f.path === "string" && typeof f.content === "string")
          .map((f) => ({
            path: f.path.replace(/^\/+/, ""), // strip leading slashes
            content: f.content,
            language: f.language || getLanguageFromPath(f.path),
          }));

        if (files.length === 0) {
          errorsReport.push(`${model}: No valid files found in payload`);
          break;
        }

        return {
          projectName: parsed.projectName || "generated-project",
          description: parsed.description || prompt,
          steps: Array.isArray(parsed.steps) ? parsed.steps.slice(0, 7) : [],
          files,
          model,
        };
      } catch (err) {
        clearTimeout(timeoutId);
        errorsReport.push(`${model}: ${err.message}`);
        console.error(`Error with model ${model}:`, err.message);
        break;
      }
    }

    if (retries === 0 && hitRateLimit) {
      errorsReport.push(`${model}: Rate-limited (HTTP 429) after multiple retries`);
    }
  }

  throw new Error(`All AI models failed. Detailed report:\n- ${errorsReport.join("\n- ")}`);
}

/**
 * Stream a project generation using Server-Sent Events.
 * Sends status updates as the generation progresses.
 */
async function generateProjectStream(rawPrompt, framework = "Next.js", onEvent) {
  const prompt = validatePrompt(rawPrompt);
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not set. Get a free key at https://openrouter.ai and add it to backend/.env"
    );
  }

  const modelsToTry = [MODEL, ...FREE_MODELS.filter((m) => m !== MODEL)];
  const errorsReport = [];

  for (const model of modelsToTry) {
    let retries = 2;
    let hitRateLimit = false;

    while (retries > 0) {
      const controller = new AbortController();
      const connectionTimeout = setTimeout(() => controller.abort(), 90000); // 90s connect timeout

      try {
        onEvent({ type: "status", stage: "planning", message: `Connecting to AI model: ${model}...` });

        const response = await fetch(OPENROUTER_API_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
            "X-Title": "AutoGenesis AI Builder",
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: getSystemPrompt(framework) },
              { role: "user", content: prompt },
            ],
            max_tokens: 16000,
            temperature: 0.3,
            stream: true,
          }),
          signal: controller.signal,
        });

        clearTimeout(connectionTimeout);

        if (response.status === 429) {
          console.warn(`Model ${model} rate-limited (HTTP 429). Retrying in 2.5 seconds...`);
          retries--;
          hitRateLimit = true;
          await new Promise((resolve) => setTimeout(resolve, 2500));
          continue;
        }

        if (!response.ok) {
          const errorBody = await response.text();
          console.error(`Model ${model} returned HTTP ${response.status}:`, errorBody);
          errorsReport.push(`${model}: HTTP ${response.status}`);
          break;
        }

        onEvent({ type: "status", stage: "coding", message: `AI is generating your project files using ${model}...` });

        let fullText = "";
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let hasError = false;

        // Stream token timeout: if we don't receive any code tokens within 90 seconds, cancel the stream
        let receivedToken = false;
        const tokenTimeout = setTimeout(() => {
          if (!receivedToken && !hasError) {
            console.warn(`Model ${model} stream hung (no tokens in 90s). Cancelling reader...`);
            hasError = true;
            errorsReport.push(`${model}: Token generation timeout (90s)`);
            reader.cancel().catch(() => {});
          }
        }, 90000);

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data: ")) continue;
              const data = trimmed.slice(6).trim();
              if (data === "[DONE]") continue;

              let parsed;
              try {
                parsed = JSON.parse(data);
              } catch {
                continue; // Skip malformed SSE lines
              }

              if (parsed.error) {
                console.error(`Stream error in model ${model}:`, parsed.error);
                errorsReport.push(`${model}: SSE Error (${parsed.error.message || "Unknown"})`);
                hasError = true;
                break;
              }

              const delta = parsed.choices?.[0]?.delta?.content;
              if (delta) {
                if (!receivedToken) {
                  receivedToken = true;
                  clearTimeout(tokenTimeout);
                }
                fullText += delta;
                onEvent({ type: "token", content: delta });
              }
            }
            if (hasError) break;
          }
        } finally {
          clearTimeout(tokenTimeout);
        }

        if (hasError || fullText.length === 0) {
          break; // Break retry, go to next model
        }

        onEvent({ type: "status", stage: "coding", message: "Parsing generated files..." });

        let result;
        const cleaned = fullText
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/\s*```\s*$/i, "")
          .trim();
        try {
          result = JSON.parse(cleaned);
        } catch (err) {
          console.error("JSON Parse Error Details:", err.message);
          errorsReport.push(`${model}: Malformed JSON in stream`);
          break;
        }

        if (!result || !Array.isArray(result.files) || result.files.length === 0) {
          errorsReport.push(`${model}: Missing files array in stream JSON`);
          break;
        }

        const files = result.files
          .filter((f) => f && typeof f.path === "string" && typeof f.content === "string")
          .map((f) => ({
            path: f.path.replace(/^\/+/, ""),
            content: f.content,
            language: f.language || "typescript",
          }));

        if (files.length === 0) {
          errorsReport.push(`${model}: No valid files in stream JSON`);
          break;
        }

        return {
          projectName: result.projectName || "generated-project",
          description: result.description || rawPrompt,
          steps: Array.isArray(result.steps) ? result.steps.slice(0, 7) : [],
          files,
          model,
        };
      } catch (err) {
        clearTimeout(connectionTimeout);
        errorsReport.push(`${model}: ${err.message}`);
        console.error(`Error with model ${model}:`, err.message);
        break;
      }
    }

    if (retries === 0 && hitRateLimit) {
      errorsReport.push(`${model}: Rate-limited (HTTP 429) after multiple retries`);
    }
  }

  throw new Error(`All AI models failed. Detailed report:\n- ${errorsReport.join("\n- ")}`);
}

/**
 * AI Chat — send a follow-up message with file context.
 */
async function chatWithAI(messages, currentFiles) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set.");

  const fileContext =
    currentFiles && currentFiles.length > 0
      ? `\n\nCurrent project files:\n${currentFiles
          .map((f) => `--- ${f.path} ---\n${f.content}`)
          .join("\n\n")}`
      : "";

  const systemMsg = `You are Antigravity, the ultimate expert AI software engineering assistant. The user is writing code in their workspace and needs your help.
You have full access to the current project files.

Your capabilities:
1. Answer general programming, system design, or language questions using standard markdown.
2. Modify or patch code files based on user requests.
3. Create new files or folders by adding them to the files list.
4. Debug and resolve compilation, console, or runtime errors pasted by the user.

CRITICAL: YOU MUST ALWAYS RESPOND WITH A VALID JSON OBJECT MATCHING THIS EXACT SCHEMA:
{
  "message": "Your explanation, debug findings, answers, or commentary in markdown format.",
  "files": [
    {
      "path": "src/components/ContactForm.tsx",
      "content": "full updated file content. Never write comments or summaries as the file content; always write the complete actual source code.",
      "language": "tsx"
    }
  ]
}

If the user asks a question that does not require adding or modifying code, return an empty files array: [].
${fileContext}`;

  const response = await fetch(OPENROUTER_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
      "X-Title": "AutoGenesis AI Builder",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: systemMsg },
        ...messages,
      ],
      max_tokens: 12000,
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`AI returned ${response.status}: ${err}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("AI returned no content.");

  try {
    let cleaned = text.trim();
    // 1. Try to extract json block wrapped in markdown tags
    const markdownBlock = cleaned.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/i);
    if (markdownBlock) {
      cleaned = markdownBlock[1].trim();
    } else {
      // 2. Try to extract first brace to last brace
      const braceBlock = cleaned.match(/(\{[\s\S]*\})/);
      if (braceBlock) {
        cleaned = braceBlock[1].trim();
      }
    }

    const parsed = JSON.parse(cleaned);
    return {
      message: parsed.message || "Changes applied.",
      files: Array.isArray(parsed.files)
        ? parsed.files
            .filter((f) => f && f.path && f.content)
            .map((f) => ({
              path: f.path.replace(/^\/+/, ""),
              content: f.content,
              language: f.language || getLanguageFromPath(f.path),
            }))
        : [],
    };
  } catch (err) {
    console.warn("JSON parsing failed, returning raw message:", err.message);
    // If parsing completely failed, yield raw text with no files payload
    return { message: text, files: [] };
  }
}

/** Infer language from file extension */
function getLanguageFromPath(filePath) {
  const ext = filePath.split(".").pop()?.toLowerCase();
  const map = {
    ts: "typescript",
    tsx: "typescriptreact",
    js: "javascript",
    jsx: "javascriptreact",
    css: "css",
    html: "html",
    json: "json",
    md: "markdown",
    svg: "xml",
    yaml: "yaml",
    yml: "yaml",
    env: "plaintext",
    gitignore: "plaintext",
  };
  return map[ext] || "plaintext";
}

module.exports = {
  generateProject,
  generateProjectStream,
  chatWithAI,
  validatePrompt,
  MAX_PROMPT_LENGTH,
};
