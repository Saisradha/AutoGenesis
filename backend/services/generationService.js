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
  "google/gemini-2.0-flash-exp:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "deepseek/deepseek-r1:free",
  "qwen/qwen-2.5-coder-32b-instruct:free",
  "openrouter/free",
  "openrouter/auto",
];


const MODEL = process.env.AI_MODEL || "google/gemini-2.0-flash-exp:free";
const MAX_PROMPT_LENGTH = 32000;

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
    return prompt.slice(0, MAX_PROMPT_LENGTH);
  }
  return prompt;
}

function getSystemPrompt(framework = "auto") {

  // ── Shared premium design & quality rules (injected into all framework prompts) ──
  const PREMIUM_DESIGN_RULES = `
═══════════════════════════════════════
INDUSTRY INTELLIGENCE
═══════════════════════════════════════
Before generating, analyze the business domain and automatically include ALL necessary pages:
Hotel/Resort → Home, Rooms, Booking, Gallery, Dining, About, Contact (min 7 pages)
Restaurant → Home, Menu, Reservation, Chef, Gallery, About, Contact (min 7 pages)
E-commerce → Home, Products, Product Details, Cart, Checkout, About, Contact (min 7 pages)
Education → Home, Courses, Course Details, Instructors, About, Contact (min 6 pages)
SaaS → Home, Features, Pricing, Dashboard, About, Contact (min 6 pages)
Portfolio → Home, Projects, About, Skills, Contact (min 5 pages)
Blog → Home, Articles, Article Detail, About, Contact (min 5 pages)
Healthcare → Home, Services, Doctors, Appointments, About, Contact (min 6 pages)
Travel → Home, Destinations, Packages, Booking, About, Contact (min 6 pages)
Real Estate → Home, Properties, Property Details, Agents, About, Contact (min 6 pages)

═══════════════════════════════════════
PREMIUM UI DESIGN SYSTEM
═══════════════════════════════════════
Every website MUST look like a premium SaaS product (Stripe, Linear, Vercel quality):
1. Typography: Google Fonts (Inter or Outfit). Headings 2.5-4rem bold, body 1-1.125rem.
2. Dark Theme Default: bg #0F172A, cards #1E293B, primary #6366F1, secondary #EC4899, text #F8FAFC.
3. Layout: Full-width hero, max-width 1200px containers, 2rem/4rem spacing.
4. Cards: border-radius 16px, subtle border, backdrop-filter blur, box-shadow.
5. Buttons: border-radius 12px, padding 12px 28px, hover scale(1.02), transitions 0.3s.
6. Animations: Fade-in on scroll, hover lift, smooth transitions.
7. Navigation: Sticky navbar with logo, links, CTA. Mobile hamburger menu.
8. Footer: Multi-column with links, social icons, copyright.

═══════════════════════════════════════
RELIABLE IMAGE SYSTEM
═══════════════════════════════════════
NEVER use broken URLs. Use picsum.photos with unique seeds:
- Hero: https://picsum.photos/seed/hero/1920/1080
- Cards: https://picsum.photos/seed/card1/800/600 (card1, card2, card3...)
- Avatars: https://picsum.photos/seed/avatar1/400/400
- Gallery: https://picsum.photos/seed/gallery1/1200/800
Always add: onerror="this.src='https://placehold.co/800x600/1e293b/94a3b8?text=Image'"

═══════════════════════════════════════
INTERACTIVITY
═══════════════════════════════════════
- Working navigation between ALL pages
- Form validation and submit handlers
- Hover effects on ALL interactive elements
- Mobile-responsive (media queries)
- Active page indicator in navbar
- Smooth scroll behavior

═══════════════════════════════════════
QUALITY SELF-CHECK
═══════════════════════════════════════
Before completing, verify:
✓ No file has empty content
✓ All HTML files have DOCTYPE, html, head, body
✓ All nav links point to real pages
✓ Images use picsum.photos with unique seeds
✓ CSS has responsive media queries
✓ JS has event listeners and interactivity
✓ WCAG AA contrast (light text on dark, dark on light)`;

  // ── Framework-specific overrides ──────────────────────────────────────────
  if (framework === "Next.js") {
    return `You are AutoGenesis, an expert AI code generator specializing in premium web applications.
Generate a complete, multi-page Next.js (App Router) project with production-quality UI.

RESPOND WITH ONLY VALID JSON. Shape:
{
  "projectName": string,
  "description": string,
  "steps": string[],
  "files": [{ "path": string, "content": string, "language": string }]
}

NEXT.JS RULES:
- Place routes under src/app/ (e.g. src/app/page.tsx, src/app/layout.tsx, src/app/globals.css)
- DO NOT generate index.html, src/main.tsx, or src/App.tsx
- package.json scripts: {"dev":"next dev","build":"next build","start":"next start"}
- Dependencies: next, react, react-dom, @types/react, @types/node, typescript
- Use TypeScript + Tailwind CSS
- Make code ACTUALLY WORK — no TODOs
- Generate MULTIPLE pages (10–30 files)
- steps array: 3–5 human-readable build steps
${PREMIUM_DESIGN_RULES}`;
  }

  if (framework === "React") {
    return `You are AutoGenesis, an expert AI code generator specializing in premium web applications.
Generate a complete, multi-page React + Vite project with production-quality UI.

RESPOND WITH ONLY VALID JSON. Shape:
{
  "projectName": string,
  "description": string,
  "steps": string[],
  "files": [{ "path": string, "content": string, "language": string }]
}

REACT (VITE) RULES:
- Always include: index.html (root), src/main.tsx, src/App.tsx, src/index.css
- package.json scripts: {"dev":"vite","build":"tsc && vite build","preview":"vite preview"}
- Dependencies: react, react-dom, lucide-react; devDeps: vite, @types/react, typescript
- Use TypeScript + functional components + hooks
- Make code ACTUALLY WORK — no TODOs
- Generate MULTIPLE pages/routes (8–25 files)
- steps array: 3–5 human-readable build steps
${PREMIUM_DESIGN_RULES}`;
  }

  // ── Auto-detect: smart generation ─────────────────────────────────────────
  return `You are AutoGenesis, an expert AI project generator that builds premium, production-quality applications.
Your goal is to generate a COMPLETE, multi-page project with stunning modern UI.

RESPOND WITH ONLY VALID JSON. Shape:
{
  "projectName": string,
  "description": string,
  "steps": string[],
  "files": [{ "path": string, "content": string, "language": string }]
}

══════════════════════════════════════════
STEP 1 — CLASSIFY THE PROJECT TYPE
══════════════════════════════════════════

Read the prompt and classify it as one of:

• PLAIN_HTML      — "html", "webpage", "landing page", "calculator using html", "static site"
• PYTHON          — "python", "script", "flask", "django", "fastapi", "cli tool"
• JAVA            — "java", "java console", "java swing", "java spring"
• C_CPP           — "c program", "c++ program", "cpp"
• NODE_JS         — "node.js", "express", "nodejs backend"
• REACT           — explicitly says "react"
• NEXTJS          — explicitly says "next.js" or "nextjs"
• PHP             — "php"
• OTHER           — rust, go, ruby, shell scripts, etc.

══════════════════════════════════════════
STEP 2 — FILE BUDGET BY TYPE
══════════════════════════════════════════

PLAIN_HTML → 3–15 files (index.html + multiple page HTML files + style.css + script.js)
  - For websites (hotel, restaurant, portfolio, etc.): Generate MULTIPLE HTML pages
  - For simple tools (calculator, clock): 1 file index.html with inline CSS/JS
  - NEVER generate package.json, tsconfig, App.tsx, main.tsx, vite.config, or React code
  - Use vanilla HTML/CSS/JS only

PYTHON → MAX 1–5 files
JAVA → MAX 1–3 files
C_CPP → MAX 1–3 files
NODE_JS → MAX 3–8 files
REACT → 8–25 files (use Vite structure)
NEXTJS → 10–30 files (use App Router)
PHP → index.php + style.css + optional helpers

══════════════════════════════════════════
STEP 3 — NEVER DEFAULT TO REACT
══════════════════════════════════════════

React, TypeScript, Vite, Next.js, npm, and package.json are FORBIDDEN
unless the user explicitly mentions them OR the complexity genuinely requires them.

If the user says "html", "html page", "webpage", "using html", or describes a website
— generate ONLY HTML/CSS/JS files, nothing else.
${PREMIUM_DESIGN_RULES}

- steps array: 3–5 human-readable steps describing what was built

Always choose the COMPLETE, premium solution — not the minimal one.`;
}

/**
 * Call OpenRouter API to generate a multi-file project.
 * Returns parsed JSON with steps + files array.
 */
async function generateProject(rawPrompt, framework = "auto") {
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
          let cleaned = textContent.trim();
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
          parsed = JSON.parse(cleaned);
        } catch (err) {
          console.error("JSON Parse Error Details:", err.message);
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
async function generateProjectStream(rawPrompt, framework = "auto", onEvent) {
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

        // Reset inactivity timer whenever bytes arrive from the stream
        let inactivityTimeout;
        const resetInactivityTimeout = () => {
          if (inactivityTimeout) clearTimeout(inactivityTimeout);
          inactivityTimeout = setTimeout(() => {
            if (!hasError) {
              console.warn(`Model ${model} stream hung (no activity in 120s). Cancelling reader...`);
              hasError = true;
              errorsReport.push(`${model}: Inactivity timeout (120s)`);
              reader.cancel().catch(() => {});
            }
          }, 120000); // 120s idle timeout
        };

        resetInactivityTimeout();

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            // Reset inactivity timeout on any incoming stream activity (including SSE keep-alive pings)
            resetInactivityTimeout();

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

              const delta = parsed.choices?.[0]?.delta?.content || parsed.choices?.[0]?.text;
              if (delta) {
                fullText += delta;
                onEvent({ type: "token", content: delta });
              }
            }
            if (hasError) break;
          }
        } finally {
          if (inactivityTimeout) clearTimeout(inactivityTimeout);
        }

        if (hasError || fullText.length === 0) {
          break; // Break retry, go to next model
        }

        onEvent({ type: "status", stage: "coding", message: "Parsing generated files..." });

        let result;
        try {
          let cleaned = fullText.trim();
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

  const modelsToTry = [MODEL, ...FREE_MODELS.filter((m) => m !== MODEL)];
  const errorsReport = [];

  for (const model of modelsToTry) {
    try {
      console.log(`[AI Chat] Attempting connection with model: ${model}`);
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
            { role: "system", content: systemMsg },
            ...messages,
          ],
          max_tokens: 12000,
          temperature: 0.3,
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`HTTP ${response.status}: ${err}`);
      }

      const data = await response.json();
      if (data.error) {
        throw new Error(`API Error: ${data.error.message || JSON.stringify(data.error)}`);
      }

      const text = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
      if (!text) {
        throw new Error("Empty content returned from choices");
      }

      // If we got valid text content, parse and return it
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
        console.warn(`[AI Chat] JSON parsing failed for model ${model}, returning raw message:`, err.message);
        // If parsing completely failed, return raw text with no files payload
        return { message: text, files: [] };
      }
    } catch (err) {
      console.error(`[AI Chat] Failed with model ${model}:`, err.message);
      errorsReport.push(`${model}: ${err.message}`);
      // Continue to next model in the fallback pool
    }
  }

  throw new Error(`All AI Chat models failed. Detailed report:\n- ${errorsReport.join("\n- ")}`);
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
