/**
 * AutoGenesis Generation Service — OpenRouter Integration
 *
 * Uses OpenRouter's free models to generate multi-file projects.
 * Falls back through: OpenRouter → Google Gemini Free → error.
 * No API keys are ever exposed to the frontend.
 */

require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

const aiModels = require("../config/aiModels");
const { ProviderAccessError, checkProviderAccess } = require("../ai/providerAccessError");
const { extractRequirements } = require("../ai/stackDetector");
const { buildSystemPrompt: buildStackSystemPrompt, extractJsonPayload } = require("../ai/llmProvider");
const { validateGeneratedProject } = require("../ai/codeValidator");
const { runSelfRepairLoop } = require("../ai/repairEngine");

const MAX_PROMPT_LENGTH = 32000;

function validPlanningDocuments(planning) {
  return planning == null || (typeof planning.prd === "string" &&
    typeof planning.plan === "string" && planning.prd.length + planning.plan.length <= 128000);
}

function generationMessage(prompt, planning) {
  if (!validPlanningDocuments(planning)) throw new Error("Invalid planning documents.");
  const request = `Generate project for user prompt: "${prompt}"`;
  return planning ? [request, "Product requirements", planning.prd, "Implementation plan", planning.plan].join("\n\n") : request;
}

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
CONCISE & COMPLETE OUTPUT
═══════════════════════════════════════
- Keep component code clean, modular, focused, and complete.
- Avoid repetitive 500-line dummy arrays so the full multi-file JSON payload completes cleanly without truncation.

═══════════════════════════════════════
INDUSTRY & DOMAIN INTELLIGENCE
═══════════════════════════════════════
Before generating, deeply analyze the project's exact purpose and emotional context:

• ROMANTIC / PERSONAL / CELEBRATION (girlfriend, boyfriend, "miss you", love, anniversary, valentine, birthday):
  - Design Philosophy: Heartfelt, enchanting, emotionally touching, and visually breathtaking.
  - Colors: Deep velvet night/wine (#12060c, #200d17, #2b091c), vibrant glowing rose (#ff4d6d, #c9184a), soft romantic blush (#ff758f), warm gold (#ffd166), gentle pearl text (#fff0f3).
  - Typography: Google Fonts (Playfair Display, Great Vibes, Outfit, or Dancing Script).
  - Structure & Components:
    * Romantic hero with touching title ("Every Moment Without You Feels Incomplete", personalized romantic greeting).
    * Floating interactive hearts canvas or CSS particle effects reacting to mouse/touch.
    * Interactive "Open Love Letter" / Envelope modal that unfolds to reveal a heartfelt romantic letter with smooth animations.
    * "Reasons Why I Miss You / Reasons I Love You" interactive 3D flip or expand cards.
    * Polaroid memory photo gallery with sweet nostalgic captions.
    * "Virtual Hug / Love Counter" button with heart explosion particles on click.
    * Ambient romantic melody toggle using the Web Audio API.
  - STRICTLY FORBIDDEN FOR ROMANTIC PAGES:
    * Corporate SaaS navbars, "Features", "Pricing", "Services", "About Us", "Enterprise", "Deploy Test", "Get Started", or B2B tech jargon.

• KIDS / CHILDREN / CASUAL GAMES / PLAY (daughter, son, kid, children, bored, simple game, fun game, playful, colorful cartoon, animations):
  - Design Philosophy: Joyful, magical, ultra-colorful, interactive, playful, and delightful for kids.
  - Colors: Bright candy rainbow palette (bubblegum pink #ff5398, sunny gold #fecb2e, ocean cyan #06d6a0, playful purple #8338ec, mint #48cae4, cream clouds #fef9ef).
  - Typography: Google Fonts (Fredoka, Baloo 2, Comic Neue, Bubblegum Sans, or Outfit).
  - Structure & Components:
    * Cheerful kid-friendly header with cartoon branding ("🌈 WonderPlay Magical Playground", "✨ Fun Castle", etc.).
    * Interactive game modes or activities (e.g. Balloon Pop, Catch Falling Stars, Cute Animal Memory Match, Rainbow Doodle Pad).
    * Celebratory sound effects synthesized with Web Audio API (gentle xylophone pops, star chimes).
    * Confetti bursts, star animations, cute emoji characters (🦄, 🐼, 🐶, 🐱, 🌟, 🎈, 🍭).
    * Score / Star counter with encouraging compliments ("Superstar! ⭐", "Yay! 🎉", "You did it! 💖").
  - STRICTLY FORBIDDEN:
    * Dull dark SaaS landing pages, "Features", "High Performance", "Resilient Architecture", "Get Started", "Enterprise", or robotic placeholders.

• BUSINESS & COMMERCIAL DOMAINS (automatically include appropriate pages):
  Hotel/Resort → Home, Rooms, Booking, Gallery, Dining, About, Contact (min 7 pages)
  Restaurant → Home, Menu, Reservation, Chef, Gallery, About, Contact (min 7 pages)
  E-commerce → Home, Products, Product Details, Cart, Checkout, About, Contact (min 7 pages)
  Education → Home, Courses, Course Details, Instructors, About, Contact (min 6 pages)
  SaaS → Home, Features, Pricing, Dashboard, About, Contact (min 6 pages)
  Portfolio → Home, Projects, About, Skills, Contact (min 5 pages)
  Blog → Home, Articles, Article Detail, About, Contact (min 5 pages)
  Healthcare → Home, Services, Doctors, Appointments, About, Contact (min 6 pages)

═══════════════════════════════════════
PREMIUM UI DESIGN SYSTEM
═══════════════════════════════════════
Every website MUST look exceptionally polished and high-end:
1. Typography: Google Fonts tailored to domain (Outfit/Inter for apps, Playfair Display/Dancing Script for romantic/editorial).
2. Color Palette: Domain-tailored harmonious colors (Velvet/Rose for romantic, Slate/Indigo for SaaS, Dark Amber for culinary).
3. Layout: Full-width hero, max-width 1200px containers, fluid spacing.
4. Cards: border-radius 16px, subtle glassmorphic border, backdrop-filter blur, box-shadow.
5. Buttons: border-radius 12px, padding 12px 28px, hover scale(1.02), transitions 0.3s.
6. Animations: Smooth micro-interactions, hover lifts, keyframe transitions.
7. Navigation: Header with brand identity, contextual links, and relevant action CTA (or romantic greeting banner for personal pages).
8. Footer: Elegant footer with copyright and domain-appropriate message.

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

CRITICAL CODE FORMATTING & SYNTAX INTEGRITY:
- Every code file MUST contain complete, valid source code with natural line breaks and clean multi-line indentation.
- Never output single-line code filled with literal '\\n' or '\\"' escape sequences.
- For HTML: include valid <!DOCTYPE html>, <html lang="en">, <head>, and <body>. Link <link rel="stylesheet" href="style.css"> and <script src="script.js" defer></script>.
- For CSS: use clean CSS variables, flex/grid layouts, responsive media queries, and smooth hover animations.
- For JS: use DOMContentLoaded, robust event listeners, and interactive UI behavior.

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
 * Sanitize escaped string literals (literal \n, \", \t, \r) into valid, clean source text
 */
function sanitizeFileContent(content) {
  if (typeof content !== "string") return "";
  let clean = content.trim();

  // Strip wrapping outer quotes if string was wrapped in JSON string quotes
  if (clean.startsWith('"') && clean.endsWith('"') && clean.length >= 2) {
    try {
      clean = JSON.parse(clean);
    } catch (e) {
      clean = clean.slice(1, -1);
    }
  }

  // Unescape literal backslash sequences into real line breaks and quotes
  if (clean.includes("\\n") || clean.includes('\\"') || clean.includes("\\t") || clean.includes("\\r")) {
    clean = clean
      .replace(/\\r\\n/g, "\n")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\\\\/g, "\\");
  }

  // Defensively strip any accidental leading/trailing quote fragments from regex capture
  clean = clean.replace(/^"|"$/g, "");

  return clean.trim();
}

/**
 * Robustly parses and extracts project JSON or code files from an LLM response.
 * Handles markdown code blocks, reasoning/thinking text, trailing commas, partial JSON,
 * and conversational responses containing raw HTML/CSS/JS code blocks.
 */
function extractProjectPayloadRobustly(rawText, rawPrompt, model) {
  if (!rawText || typeof rawText !== "string") return null;

  // 1. Strip reasoning tags like <think>...</think>
  let cleaned = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  // 2. Try direct JSON extraction from markdown fences
  const mdMatch = cleaned.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/i);
  if (mdMatch) {
    cleaned = mdMatch[1].trim();
  } else {
    const jsonStartMatch = cleaned.match(/\{\s*"(?:projectName|name|description|steps|files)"/i);
    if (jsonStartMatch) {
      cleaned = cleaned.slice(jsonStartMatch.index).trim();
      const lastBrace = cleaned.lastIndexOf("}");
      if (lastBrace > 0) {
        cleaned = cleaned.slice(0, lastBrace + 1);
      }
    }
  }

  // 3. Direct JSON parse
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && Array.isArray(parsed.files) && parsed.files.length > 0) {
      const validFiles = parsed.files
        .filter((f) => f && typeof f.path === "string" && typeof f.content === "string")
        .map((f) => ({
          path: f.path.replace(/^\/+/, ""),
          content: sanitizeFileContent(f.content),
          language: f.language || getLanguageFromPath(f.path),
        }));

      if (validFiles.length > 0) {
        return {
          projectName: parsed.projectName || "generated-project",
          description: parsed.description || rawPrompt,
          steps: Array.isArray(parsed.steps) ? parsed.steps.slice(0, 7) : [],
          files: validFiles,
          model,
        };
      }
    }
  } catch (err) {
    // Continue to repair
  }

  // 4. Stack-based bracket and quote repair for truncated/cut-off JSON
  try {
    const jsonStart = rawText.match(/\{\s*"(?:projectName|name|description|steps|files)"/i);
    if (jsonStart) {
      let jsonText = rawText.slice(jsonStart.index);
      let inString = false;
      let escaped = false;
      const stack = [];

      for (let i = 0; i < jsonText.length; i++) {
        const char = jsonText[i];
        if (escaped) {
          escaped = false;
          continue;
        }
        if (char === "\\") {
          escaped = true;
          continue;
        }
        if (char === '"') {
          inString = !inString;
          continue;
        }
        if (!inString) {
          if (char === "{" || char === "[") {
            stack.push(char);
          } else if (char === "}") {
            if (stack.length && stack[stack.length - 1] === "{") stack.pop();
          } else if (char === "]") {
            if (stack.length && stack[stack.length - 1] === "[") stack.pop();
          }
        }
      }

      let repaired = jsonText;
      if (inString) repaired += '"';
      while (stack.length > 0) {
        const open = stack.pop();
        if (open === "{") repaired += "}";
        else if (open === "[") repaired += "]";
      }

      let parsed = null;
      try {
        parsed = JSON.parse(repaired);
      } catch (repairErr) {
        // If repair of the cut-off string failed, try dropping the last incomplete file entry
        const lastFileStart = jsonText.lastIndexOf(',\n    {');
        if (lastFileStart > 0) {
          const cutToPrevious = jsonText.slice(0, lastFileStart) + "\n  ]\n}";
          try {
            parsed = JSON.parse(cutToPrevious);
          } catch (e2) {}
        }
      }

      if (parsed && Array.isArray(parsed.files) && parsed.files.length > 0) {
        const validFiles = parsed.files
          .filter((f) => f && typeof f.path === "string" && typeof f.content === "string")
          .map((f) => ({
            path: f.path.replace(/^\/+/, ""),
            content: sanitizeFileContent(f.content),
            language: f.language || getLanguageFromPath(f.path),
          }));

        if (validFiles.length > 0) {
          return {
            projectName: parsed.projectName || "generated-project",
            description: parsed.description || rawPrompt,
            steps: Array.isArray(parsed.steps) ? parsed.steps.slice(0, 7) : [],
            files: validFiles,
            model,
          };
        }
      }
    }
  } catch (err) {}

  // 5. Intelligent code block and raw source extractor (extracts index.html, style.css, script.js from conversational text)
  const codeFiles = [];
  // 5a. Markdown code blocks with file names or languages
  const fenceRegex = /```(?:([a-z0-9_.-]+\.[a-z0-9]+)|([a-z]+))?\s*\n([\s\S]*?)```/gi;
  let fenceMatch;
  while ((fenceMatch = fenceRegex.exec(rawText)) !== null) {
    const filename = fenceMatch[1];
    const lang = (fenceMatch[2] || "").toLowerCase();
    const content = sanitizeFileContent(fenceMatch[3]);
    if (filename && !codeFiles.some(f => f.path === filename)) {
      codeFiles.push({ path: filename, content, language: getLanguageFromPath(filename) });
    } else if (lang === "html" && content.includes("<html") && !codeFiles.some(f => f.path === "index.html")) {
      codeFiles.push({ path: "index.html", content, language: "html" });
    } else if (lang === "css" && !codeFiles.some(f => f.path === "style.css")) {
      codeFiles.push({ path: "style.css", content, language: "css" });
    } else if ((lang === "javascript" || lang === "js") && !codeFiles.some(f => f.path === "script.js")) {
      codeFiles.push({ path: "script.js", content, language: "javascript" });
    }
  }

  // 5b. Unfenced HTML
  if (!codeFiles.some(f => f.path === "index.html")) {
    const htmlMatch = rawText.match(/<!DOCTYPE html[\s\S]*?<\/html>/i);
    if (htmlMatch) {
      codeFiles.push({ path: "index.html", content: sanitizeFileContent(htmlMatch[0]), language: "html" });
    }
  }

  // 5c. Unfenced CSS
  if (!codeFiles.some(f => f.path === "style.css")) {
    const cssMatch = rawText.match(/(?:CSS:?[\s\r\n]+)([\s\S]*?)(?=(?:\r?\n\s*(?:JS|JavaScript):)|(?:```)|(?:\r?\n\s*Let's)|$)/i);
    if (cssMatch && cssMatch[1].trim().length > 20) {
      codeFiles.push({ path: "style.css", content: sanitizeFileContent(cssMatch[1]), language: "css" });
    }
  }

  // 5d. Unfenced JS
  if (!codeFiles.some(f => f.path === "script.js")) {
    const jsMatch = rawText.match(/(?:document\.addEventListener[\s\S]*?\}\s*\);)/i);
    if (jsMatch && jsMatch[0].trim().length > 30) {
      codeFiles.push({ path: "script.js", content: sanitizeFileContent(jsMatch[0]), language: "javascript" });
    }
  }

  if (codeFiles.length > 0) {
    return {
      projectName: "generated-project",
      description: rawPrompt,
      steps: ["Synthesized markup layout", "Compiled stylesheet", "Bound script interactions"],
      files: codeFiles,
      model,
    };
  }

  // 6. Regex extraction for JSON-like path & content pairs
  const files = [];
  const fileRegex = /"path"\s*:\s*"([^"]+)"[\s\S]*?"content"\s*:\s*"([\s\S]*?)(?="\s*,\s*"language"|"\s*,\s*"path"|"\s*\}\s*,\s*\{|"\s*\}\s*\]|"$)/g;
  let match;
  while ((match = fileRegex.exec(rawText)) !== null) {
    try {
      const filePath = match[1].replace(/^\/+/, "");
      let content = match[2];
      content = sanitizeFileContent(content);
      if (filePath && content.length > 10) {
        files.push({
          path: filePath,
          content,
          language: getLanguageFromPath(filePath),
        });
      }
    } catch (e) {}
  }

  if (files.length > 0) {
    return {
      projectName: "generated-project",
      description: rawPrompt,
      steps: ["Synthesize core design system", "Build interactive UI components", "Assemble production code"],
      files,
      model,
    };
  }

  return null;
}

/**
 * Call OpenRouter API to generate a multi-file project adhering strictly to stack requirements.
 * Returns parsed JSON with steps + files array.
 */
async function generateProject(rawPrompt, framework = "auto", planning) {
  const prompt = validatePrompt(rawPrompt);
  const userMessage = generationMessage(prompt, planning);
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured on the server. Real LLM generation requires an active API key.");
  }

  const spec = extractRequirements(prompt, framework);
  const systemPrompt = buildStackSystemPrompt(spec);
  const modelsToTry = aiModels.getModelCandidates();
  const errorsReport = [];
  const orchestrationStartTime = Date.now();
  const orchestrationDeadline = orchestrationStartTime + (aiModels.ORCHESTRATION_DEADLINE_MS || 180000);

  for (const model of modelsToTry) {
    const remainingMs = orchestrationDeadline - Date.now();
    if (remainingMs <= 0) {
      console.warn(`[GenerationService] Orchestration deadline reached (${aiModels.ORCHESTRATION_DEADLINE_MS}ms).`);
      break;
    }

    const controller = new AbortController();
    const perCandidateTimeoutMs = Math.max(aiModels.MODEL_CANDIDATE_DEADLINE_MS || 60000, 75000);
    const timeoutMs = Math.min(perCandidateTimeoutMs, remainingMs);
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "AutoGenesis Real Engine",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userMessage },
          ],
          max_tokens: 12000,
          temperature: 0.2,
        }),
        signal: controller.signal,
      });

      checkProviderAccess(response.status);
      if (response.status === 429) {
        aiModels.recordModelFailure(model, 429, "Rate-limited (HTTP 429)");
        errorsReport.push(`${model}: Rate-limited (HTTP 429)`);
        continue;
      }

      if (!response.ok) {
        const classification = aiModels.recordModelFailure(model, response.status, "Provider request failed");
        errorsReport.push(`${model}: HTTP ${response.status} (${classification.code})`);
        continue;
      }

      const data = await response.json();
      checkProviderAccess(data.error?.code);
      const textContent = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;

      if (!textContent) {
        aiModels.recordModelFailure(model, "NO_CONTENT", "No content returned");
        errorsReport.push(`${model}: No content returned`);
        continue;
      }

      let projectPayload = extractJsonPayload(textContent) || extractProjectPayloadRobustly(textContent, prompt, model);
      if (!projectPayload || !projectPayload.files || projectPayload.files.length === 0) {
        aiModels.recordModelFailure(model, "INVALID_PAYLOAD", "Could not extract valid files from response");
        errorsReport.push(`${model}: Could not extract valid files from response`);
        continue;
      }

      // Validate Stack Fidelity & Code Integrity
      let validation = validateGeneratedProject(spec, projectPayload.files);
      if (!validation.valid) {
        console.warn(`[GenerationService] Output failed validation with ${model}:`, validation.issues);
        const repairRes = await runSelfRepairLoop(projectPayload, spec, validation, { maxAttempts: 2 });
        projectPayload = repairRes.project;
        validation = repairRes.finalValidation;
      }

      if (!validation.valid) {
        errorsReport.push(`${model}: Validation failed (${validation.issues.map((i) => i.message).join(", ")})`);
        continue;
      }

      aiModels.recordModelSuccess(model);
      if (!projectPayload.model) {
        projectPayload.model = model;
      }
      return projectPayload;
    } catch (err) {
      if (err instanceof ProviderAccessError) throw err;
      const isTimeout = err.name === "AbortError";
      aiModels.recordModelFailure(model, isTimeout ? aiModels.ErrorCodes.AI_TIMEOUT : "NETWORK_ERROR", err.message);
      errorsReport.push(`${model}: ${isTimeout ? "Response timed out" : err.message}`);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // Rule #14: Explicit failure, NO RANDOM TEMPLATE FALLBACK!
  throw new Error(`All LLM models failed to generate the project. Errors: [${errorsReport.join("; ")}]`);
}

/**
 * Stream a project generation using Server-Sent Events.
 * Sends status updates as the generation progresses with full stack fidelity.
 */
async function generateProjectStream(rawPrompt, framework = "auto", onEvent, planning) {
  const prompt = validatePrompt(rawPrompt);
  const userMessage = generationMessage(prompt, planning);
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is missing. Real LLM generation requires an active API key.");
  }

  const spec = extractRequirements(prompt, framework);
  const systemPrompt = buildStackSystemPrompt(spec);
  const modelsToTry = aiModels.getModelCandidates();
  const errorsReport = [];
  const orchestrationStartTime = Date.now();
  const orchestrationDeadline = orchestrationStartTime + (aiModels.ORCHESTRATION_DEADLINE_MS || 180000);

  if (typeof onEvent === "function") {
    onEvent({
      type: "status",
      stage: "planning",
      message: `Analyzing architecture requirements for ${spec.language} (${spec.backend || spec.frontend || "Core"})...`,
    });
  }

  for (const model of modelsToTry) {
    const remainingMs = orchestrationDeadline - Date.now();
    if (remainingMs <= 0) {
      console.warn(`[generateProjectStream] Orchestration deadline reached (${aiModels.ORCHESTRATION_DEADLINE_MS}ms).`);
      break;
    }

    const controller = new AbortController();
    const connectionTimeout = setTimeout(
      () => controller.abort(),
      Math.min(aiModels.MODEL_RESPONSE_TIMEOUT_MS || 35000, remainingMs)
    );

    try {
      if (typeof onEvent === "function") {
        onEvent({ type: "status", stage: "generating", message: `Connecting to AI model: ${model}...` });
      }

      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "AutoGenesis Real Stream",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userMessage },
          ],
          max_tokens: 12000,
          temperature: 0.2,
          stream: true,
        }),
        signal: controller.signal,
      });

      clearTimeout(connectionTimeout);

      checkProviderAccess(response.status);
      if (response.status === 429) {
        aiModels.recordModelFailure(model, 429, "Rate-limited (HTTP 429)");
        errorsReport.push(`${model}: Rate-limited (HTTP 429)`);
        continue;
      }

      if (!response.ok) {
        const classification = aiModels.recordModelFailure(model, response.status, "Provider request failed");
        errorsReport.push(`${model}: HTTP ${response.status} (${classification.code})`);
        continue;
      }

      if (typeof onEvent === "function") {
        onEvent({ type: "status", stage: "generating", message: `Generating project files using ${model}...` });
      }

      let fullText = "";
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let hasError = false;

      let inactivityTimeout;
      const resetInactivityTimeout = () => {
        if (inactivityTimeout) clearTimeout(inactivityTimeout);
        inactivityTimeout = setTimeout(() => {
          if (!hasError) {
            hasError = true;
            errorsReport.push(`${model}: Inactivity timeout (25s)`);
            reader.cancel().catch(() => {});
          }
        }, 25000);
      };

      resetInactivityTimeout();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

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
              continue;
            }

            if (parsed.error) {
              checkProviderAccess(parsed.error.code);
              errorsReport.push(`${model}: Provider stream failed`);
              hasError = true;
              break;
            }

            const delta = parsed.choices?.[0]?.delta?.content || parsed.choices?.[0]?.text;
            if (delta) {
              fullText += delta;
              if (typeof onEvent === "function") {
                onEvent({ type: "token", content: delta });
              }
            }
          }
          if (hasError) break;
        }
      } finally {
        if (inactivityTimeout) clearTimeout(inactivityTimeout);
        controller.abort();
      }

      if (hasError || fullText.length === 0) {
        continue;
      }

      if (typeof onEvent === "function") {
        onEvent({ type: "status", stage: "writing", message: "Parsing and validating generated files..." });
      }

      let projectPayload = extractJsonPayload(fullText) || extractProjectPayloadRobustly(fullText, rawPrompt, model);
      if (!projectPayload || !projectPayload.files || projectPayload.files.length === 0) {
        errorsReport.push(`${model}: Could not extract valid files from stream`);
        continue;
      }

      // Validate Stack Fidelity & Code Integrity
      let validation = validateGeneratedProject(spec, projectPayload.files);
      if (!validation.valid) {
        if (typeof onEvent === "function") {
          onEvent({ type: "status", stage: "repairing", message: "Discrepancies detected, executing AI repair pass..." });
        }
        const repairRes = await runSelfRepairLoop(projectPayload, spec, validation, {
          maxAttempts: 2,
          onProgress: (attempt, msg) => {
            if (typeof onEvent === "function") {
              onEvent({ type: "status", stage: "repairing", message: msg });
            }
          },
        });
        projectPayload = repairRes.project;
        validation = repairRes.finalValidation;
      }

      if (!validation.valid) {
        errorsReport.push(`${model}: Validation failed (${validation.issues.map((i) => i.message).join(", ")})`);
        continue;
      }

      aiModels.recordModelSuccess(model);
      if (!projectPayload.model) {
        projectPayload.model = model;
      }
      return projectPayload;
    } catch (err) {
      clearTimeout(connectionTimeout);
      if (err instanceof ProviderAccessError) throw err;
      const isTimeout = err.name === "AbortError";
      aiModels.recordModelFailure(model, isTimeout ? aiModels.ErrorCodes.AI_TIMEOUT : "NETWORK_ERROR", err.message);
      errorsReport.push(`${model}: ${isTimeout ? "Connection/response timed out" : err.message}`);
    }
  }

  // Rule #14: Explicit failure, NO RANDOM TEMPLATE FALLBACK!
  throw new Error(`All LLM models failed to generate the project. Errors: [${errorsReport.join("; ")}]`);
}

/**
 * High-Fidelity Autonomous Synthesis Engine.
 * Generates a complete, multi-file web application when external LLMs are rate-limited.
 */
function generateAutonomousFallback(rawPrompt, framework = "auto", onEvent) {
  if (typeof onEvent === "function") {
    onEvent({
      type: "status",
      stage: "coding",
      message: "Engaging AutoGenesis Autonomous Engine (Bypassing LLM rate limits)...",
    });
  }

  const isAutomotive = /\b(car|cars|automobile|automobiles|automotive|vehicle|vehicles|dealership|motor|supercar|supercars|garage)\b/i.test(promptLower) || promptLower.includes("auto showcase");
  if (isAutomotive) {
    return {
      projectName: "Apex-Motors-Showcase",
      description: "Apex Motors | Elite Vehicle Showcase & Technical Specifications: Explore premier high-performance vehicles, precision engineering, and comprehensive specifications.",
      steps: [
        "Synthesize aerodynamic dark-mode design system with crimson performance tokens",
        "Construct high-impact hero showcase with flagship vehicle specifications",
        "Build responsive vehicle fleet gallery with horsepower, 0-60, and powertrain badges",
        "Implement multi-category filtering, live search, and interactive inquiry modal",
      ],
      files: [
        {
          path: "index.html",
          language: "html",
          content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Apex Motors | Elite Vehicle Showcase & Specifications</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
</head>
<body>
  <header class="site-header" data-project="Apex-Motors-Showcase">
    <div class="header-inner">
      <div class="brand">
        <span class="brand-logo-mark">◈</span>
        <span class="brand-name">Apex Motors</span>
      </div>
      <nav class="nav-links">
        <a href="#showcase" class="nav-link active">Showcase</a>
        <a href="#specifications" class="nav-link">Specifications</a>
        <a href="#about" class="nav-link">About</a>
      </nav>
      <div class="header-actions">
        <button id="primaryHeaderCta" class="btn btn-primary btn-sm">Schedule Test Drive</button>
      </div>
    </div>
  </header>

  <section class="hero-section">
    <div class="hero-content">
      <div class="badge-pill">
        <span class="badge-dot"></span>
        <span class="badge-text">2026 Fleet Collection</span>
      </div>
      <h1 class="hero-title">Pure Performance. Unrivaled Precision.</h1>
      <p class="hero-subtitle">Immerse yourself in our curated fleet of elite vehicles. Compare horsepower, aerodynamics, and powertrain benchmarks in real-time.</p>
      <div class="hero-cta-group">
        <button id="heroPrimaryCta" class="btn btn-primary">Explore Vehicle Fleet</button>
        <button id="heroSecondaryCta" class="btn btn-secondary">Schedule Private Viewing</button>
      </div>
    </div>
  </section>

  <main class="main-container" id="showcase">
    <div class="controls-bar">
      <div class="search-box">
        <span class="search-icon">🔍</span>
        <input type="text" id="domainSearchInput" placeholder="Search vehicles by model, engine, or specs..." />
      </div>
      <div class="category-tabs" id="categoryTabs">
        <button class="tab-btn active" data-category="All">All Vehicles</button>
        <button class="tab-btn" data-category="Hypercars">Hypercars</button>
        <button class="tab-btn" data-category="Electric">Electric</button>
        <button class="tab-btn" data-category="Sedans">Luxury Sedans</button>
        <button class="tab-btn" data-category="Track">Track Specials</button>
      </div>
    </div>

    <div class="results-meta">
      <span id="resultsCount">Showing 4 Vehicles</span>
      <div class="sort-selector">
        <label for="sortOption">Sort by:</label>
        <select id="sortOption">
          <option value="featured">Featured First</option>
          <option value="name-asc">Name (A-Z)</option>
          <option value="name-desc">Name (Z-A)</option>
        </select>
      </div>
    </div>

    <div class="entity-grid" id="entityGrid"></div>
  </main>

  <div class="modal-backdrop" id="detailModal" aria-hidden="true">
    <div class="modal-card">
      <button class="modal-close" id="modalCloseBtn">&times;</button>
      <div class="modal-body" id="modalBody"></div>
    </div>
  </div>

  <div class="toast-notification" id="toastNotification">
    <span class="toast-icon">✓</span>
    <span class="toast-message" id="toastMessage">Success</span>
  </div>

  <footer class="site-footer">
    <div class="footer-inner">
      <div class="footer-brand">
        <span class="brand-logo-mark">◈</span>
        <span class="brand-name">Apex Motors</span>
        <p class="footer-tagline">Elite automotive showcase and vehicle specifications platform.</p>
      </div>
      <div class="footer-copyright">&copy; 2026 Apex Motors. All rights reserved.</div>
    </div>
  </footer>

  <script src="script.js"></script>
</body>
</html>`,
        },
        {
          path: "style.css",
          language: "css",
          content: `:root {
  --color-primary: #e11d48;
  --color-bg: #09090b;
  --color-card-bg: rgba(24, 24, 27, 0.85);
  --color-text: #fafafa;
  --color-text-muted: #94a3b8;
  --color-border: rgba(255, 255, 255, 0.1);
  --radius-md: 14px;
  --radius-lg: 20px;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: 'Plus Jakarta Sans', sans-serif; background-color: var(--color-bg); color: var(--color-text); line-height: 1.6; }
.site-header { position: sticky; top: 0; z-index: 100; backdrop-filter: blur(16px); background: rgba(9, 9, 11, 0.75); border-bottom: 1px solid var(--color-border); }
.header-inner { max-width: 1200px; margin: 0 auto; padding: 16px 24px; display: flex; align-items: center; justify-content: space-between; }
.brand { display: flex; align-items: center; gap: 10px; font-family: 'Space Grotesk', sans-serif; font-size: 1.25rem; font-weight: 700; }
.brand-logo-mark { color: var(--color-primary); }
.nav-links { display: flex; gap: 24px; }
.nav-link { color: var(--color-text-muted); text-decoration: none; font-size: 0.95rem; }
.nav-link:hover, .nav-link.active { color: #fff; }
.hero-section { padding: 80px 24px 60px; text-align: center; background: radial-gradient(circle at 50% 20%, #e11d4822 0%, transparent 70%); }
.hero-content { max-width: 840px; margin: 0 auto; }
.badge-pill { display: inline-flex; align-items: center; gap: 8px; background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.12); padding: 6px 16px; border-radius: 999px; font-size: 0.85rem; font-weight: 600; margin-bottom: 20px; }
.badge-dot { width: 8px; height: 8px; background: var(--color-primary); border-radius: 50%; }
.hero-title { font-family: 'Space Grotesk', sans-serif; font-size: clamp(2.2rem, 5vw, 3.8rem); font-weight: 800; line-height: 1.15; margin-bottom: 20px; background: linear-gradient(135deg, #fff 30%, var(--color-text-muted) 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
.hero-subtitle { font-size: 1.15rem; color: var(--color-text-muted); margin-bottom: 32px; }
.hero-cta-group { display: flex; justify-content: center; gap: 16px; flex-wrap: wrap; }
.btn { display: inline-flex; align-items: center; justify-content: center; padding: 12px 24px; border-radius: var(--radius-md); font-weight: 600; cursor: pointer; border: none; text-decoration: none; transition: all 0.2s; }
.btn-sm { padding: 8px 16px; font-size: 0.85rem; }
.btn-primary { background: var(--color-primary); color: #fff; box-shadow: 0 0 25px rgba(225, 29, 72, 0.4); }
.btn-primary:hover { filter: brightness(1.1); transform: translateY(-2px); }
.btn-secondary { background: rgba(255, 255, 255, 0.08); color: #fff; border: 1px solid var(--color-border); }
.main-container { max-width: 1200px; margin: 0 auto; padding: 40px 24px 80px; }
.controls-bar { display: flex; flex-direction: column; gap: 20px; margin-bottom: 28px; }
@media (min-width: 768px) { .controls-bar { flex-direction: row; align-items: center; justify-content: space-between; } }
.search-box { position: relative; flex: 1; max-width: 480px; }
.search-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: var(--color-text-muted); }
.search-box input { width: 100%; background: rgba(255, 255, 255, 0.05); border: 1px solid var(--color-border); padding: 12px 16px 12px 40px; border-radius: var(--radius-md); color: #fff; outline: none; }
.category-tabs { display: flex; gap: 8px; overflow-x: auto; }
.tab-btn { background: rgba(255, 255, 255, 0.04); color: var(--color-text-muted); border: 1px solid var(--color-border); padding: 8px 16px; border-radius: 999px; cursor: pointer; font-size: 0.85rem; font-weight: 600; }
.tab-btn.active { background: var(--color-primary); color: #fff; border-color: var(--color-primary); }
.results-meta { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; font-size: 0.9rem; color: var(--color-text-muted); }
.sort-selector select { background: rgba(255, 255, 255, 0.05); border: 1px solid var(--color-border); color: #fff; padding: 6px 12px; border-radius: 8px; outline: none; }
.entity-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 24px; }
.entity-card { background: var(--color-card-bg); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 24px; display: flex; flex-direction: column; transition: transform 0.3s, border-color 0.3s; }
.entity-card:hover { transform: translateY(-4px); border-color: var(--color-primary); }
.card-top { display: flex; justify-content: space-between; margin-bottom: 12px; }
.card-category { font-size: 0.75rem; text-transform: uppercase; color: var(--color-primary); font-weight: 700; letter-spacing: 0.08em; }
.card-badge { background: rgba(255, 255, 255, 0.08); padding: 4px 10px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; }
.card-title { font-family: 'Space Grotesk', sans-serif; font-size: 1.35rem; font-weight: 700; margin-bottom: 4px; color: #fff; }
.card-subtitle { font-size: 0.9rem; color: var(--color-text-muted); margin-bottom: 14px; }
.card-description { font-size: 0.92rem; color: #cbd5e1; margin-bottom: 20px; flex-grow: 1; }
.card-specs-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; background: rgba(0, 0, 0, 0.3); padding: 12px 14px; border-radius: var(--radius-md); margin-bottom: 20px; border: 1px solid rgba(255, 255, 255, 0.05); }
.spec-label { font-size: 0.75rem; color: var(--color-text-muted); text-transform: uppercase; }
.spec-value { font-size: 0.95rem; font-weight: 700; color: #fff; }
.card-footer { display: flex; justify-content: space-between; align-items: center; padding-top: 16px; border-top: 1px solid var(--color-border); }
.card-price { font-family: 'Space Grotesk', sans-serif; font-size: 1.25rem; font-weight: 700; color: #fff; }
.modal-backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.8); backdrop-filter: blur(8px); z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 20px; opacity: 0; pointer-events: none; transition: opacity 0.25s; }
.modal-backdrop.active { opacity: 1; pointer-events: auto; }
.modal-card { background: #18181b; border: 1px solid var(--color-border); border-radius: var(--radius-lg); max-width: 620px; width: 100%; padding: 32px; position: relative; }
.modal-close { position: absolute; top: 20px; right: 20px; background: rgba(255, 255, 255, 0.08); border: none; color: #fff; width: 36px; height: 36px; border-radius: 50%; font-size: 1.4rem; cursor: pointer; }
.toast-notification { position: fixed; bottom: 24px; right: 24px; background: #10b981; color: #fff; padding: 12px 20px; border-radius: 8px; font-size: 0.9rem; font-weight: 600; display: flex; align-items: center; gap: 10px; transform: translateY(100px); opacity: 0; transition: all 0.3s; z-index: 2000; }
.toast-notification.show { transform: translateY(0); opacity: 1; }
.site-footer { border-top: 1px solid var(--color-border); padding: 40px 24px; background: rgba(0, 0, 0, 0.5); }
.footer-inner { max-width: 1200px; margin: 0 auto; display: flex; justify-content: space-between; align-items: center; }`,
        },
        {
          path: "script.js",
          language: "javascript",
          content: `// Apex Motors Showcase Controller
(function() {
  const initialEntities = [
    {
      id: "veh-01",
      name: "Apex GT-V12 Stradale",
      category: "Hypercars",
      subtitle: "6.5L Naturally Aspirated V12",
      price: "$485,000",
      badge: "Featured Flagship",
      description: "Ultra-lightweight carbon monocoque, active aerodynamic diffusers, and an exhilarating 9,500 RPM redline.",
      specs: { "0-60 mph": "2.7s", "Top Speed": "218 mph", "Power": "830 HP", "Transmission": "8-Speed Dual-Clutch" }
    },
    {
      id: "veh-02",
      name: "Vanguard E-Tron GT",
      category: "Electric",
      subtitle: "Tri-Motor All-Electric Powertrain",
      price: "$142,000",
      badge: "100% Electric",
      description: "Instant torque delivery, 800V ultra-fast architecture, and predictive air suspension for supreme luxury.",
      specs: { "0-60 mph": "2.9s", "Range": "385 Miles", "Power": "760 HP", "Charge Time": "10-80% in 18m" }
    },
    {
      id: "veh-03",
      name: "Monaco Executive Limousine",
      category: "Sedans",
      subtitle: "Twin-Turbocharged 4.0L V8 Mild-Hybrid",
      price: "$189,000",
      badge: "Executive Class",
      description: "First-class executive seating with thermodynamic massage, electrochromic panoramic roof, and acoustic isolation.",
      specs: { "0-60 mph": "3.8s", "Top Speed": "175 mph", "Power": "550 HP", "Wheelbase": "Extended Luxury" }
    },
    {
      id: "veh-04",
      name: "Corsica ClubSport RS",
      category: "Track",
      subtitle: "4.0L High-Revving Flat-6",
      price: "$235,000",
      badge: "Track Edition",
      description: "Stripped-back motorsport focus, titanium roll cage, swan-neck rear wing generating 860kg of downforce.",
      specs: { "0-60 mph": "3.0s", "Top Speed": "198 mph", "Power": "525 HP", "Brakes": "Carbon Ceramic" }
    }
  ];

  let currentCategory = "All";
  let searchQuery = "";

  const entityGrid = document.getElementById("entityGrid");
  const searchInput = document.getElementById("domainSearchInput");
  const categoryTabs = document.getElementById("categoryTabs");
  const resultsCount = document.getElementById("resultsCount");
  const detailModal = document.getElementById("detailModal");
  const modalBody = document.getElementById("modalBody");
  const modalCloseBtn = document.getElementById("modalCloseBtn");
  const toast = document.getElementById("toastNotification");
  const toastMsg = document.getElementById("toastMessage");

  function showToast(msg) {
    if (!toast) return;
    toastMsg.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 3000);
  }

  function getFilteredEntities() {
    return initialEntities.filter(v => {
      const matchCat = currentCategory === "All" || v.category === currentCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchSearch = !q || v.name.toLowerCase().includes(q) || v.subtitle.toLowerCase().includes(q) || v.description.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }

  function renderEntities() {
    const list = getFilteredEntities();
    if (resultsCount) resultsCount.textContent = "Showing " + list.length + " of " + initialEntities.length + " Vehicles";

    entityGrid.innerHTML = list.map(item => \`
      <div class="entity-card" data-id="\${item.id}">
        <div class="card-top">
          <span class="card-category">\${item.category}</span>
          <span class="card-badge">\${item.badge}</span>
        </div>
        <h3 class="card-title">\${item.name}</h3>
        <div class="card-subtitle">\${item.subtitle}</div>
        <p class="card-description">\${item.description}</p>
        <div class="card-specs-grid">
          \${Object.entries(item.specs).map(([k, v]) => \`
            <div class="spec-item"><span class="spec-label">\${k}</span><span class="spec-value">\${v}</span></div>
          \`).join("")}
        </div>
        <div class="card-footer">
          <span class="card-price">\${item.price}</span>
          <button class="btn btn-secondary btn-sm view-details-btn" data-id="\${item.id}">View Details →</button>
        </div>
      </div>
    \`).join("");

    document.querySelectorAll(".view-details-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        const id = e.currentTarget.getAttribute("data-id");
        const item = initialEntities.find(v => v.id === id);
        if (!item) return;
        modalBody.innerHTML = \`
          <h2 style="color:#fff;font-size:1.6rem;margin-bottom:8px;">\${item.name}</h2>
          <p style="color:#94a3b8;margin-bottom:16px;">\${item.subtitle}</p>
          <p style="color:#cbd5e1;line-height:1.6;margin-bottom:20px;">\${item.description}</p>
          <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(255,255,255,0.1);padding-top:16px;">
            <span style="font-size:1.4rem;font-weight:700;color:#fff;">\${item.price}</span>
            <button id="inquireBtn" class="btn btn-primary">Schedule Private Viewing</button>
          </div>
        \`;
        detailModal.classList.add("active");
        document.getElementById("inquireBtn")?.addEventListener("click", () => {
          detailModal.classList.remove("active");
          showToast("Viewing scheduled for " + item.name + "!");
        });
      });
    });
  }

  function loadItems() { renderItems(); }
  function renderItems() { renderEntities(); }

  if (searchInput) searchInput.addEventListener("input", (e) => { searchQuery = e.target.value; renderItems(); });
  if (categoryTabs) categoryTabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".tab-btn");
    if (!btn) return;
    categoryTabs.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentCategory = btn.getAttribute("data-category") || "All";
    renderItems();
  });
  if (modalCloseBtn) modalCloseBtn.addEventListener("click", () => detailModal.classList.remove("active"));
  document.getElementById("primaryHeaderCta")?.addEventListener("click", () => showToast("Test drive booking opened."));
  document.getElementById("heroPrimaryCta")?.addEventListener("click", () => document.getElementById("showcase")?.scrollIntoView({ behavior: "smooth" }));

  loadItems();
})();`,
        },
      ],
      model: "AutoGenesis Autonomous Automotive Engine",
    };
  }

  const isKidsOrCasualGame =
    promptLower.includes("daughter") ||
    promptLower.includes("son") ||
    promptLower.includes("kid") ||
    promptLower.includes("child") ||
    promptLower.includes("children") ||
    promptLower.includes("bored") ||
    promptLower.includes("simple game") ||
    promptLower.includes("fun game") ||
    promptLower.includes("cartoon") ||
    promptLower.includes("colorful") ||
    promptLower.includes("balloon") ||
    promptLower.includes("bubble") ||
    promptLower.includes("play") ||
    promptLower.includes("mini game") ||
    (promptLower.includes("game") && !promptLower.includes("cricket") && !promptLower.includes("football") && !promptLower.includes("sport"));

  if (isKidsOrCasualGame) {
    return {
      projectName: "WonderPlay-Game-Land",
      description: "Delightful, vibrant interactive playground designed for kids featuring Balloon Pop, Star Catcher, Cute Animal Memory Match, and Rainbow Sparkle Doodle Pad with Web Audio sound effects.",
      steps: [
        "Synthesize vibrant candy rainbow design tokens, bouncy typography & responsive canvas",
        "Build interactive 60fps Balloon Popper with physics wobble and pop animations",
        "Implement Magic Star Catcher game with touch/mouse controls and score multipliers",
        "Construct Animal Friends 3D flip card memory game with match fanfare",
        "Integrate Rainbow Sparkle Doodle drawing pad with cute stamps & Web Audio synthesizer",
      ],
      files: [
        {
          path: "index.html",
          language: "html",
          content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>🌈 WonderPlay — Magical Game Land for Kids ✨</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Outfit:wght@400;600;700;800&display=swap" rel="stylesheet">
</head>
<body>
  <canvas id="confettiCanvas"></canvas>

  <header class="app-header">
    <div class="header-container">
      <div class="brand-title">
        <span class="brand-icon bounce">🌈</span>
        <span class="brand-text">WonderPlay</span>
      </div>
      <div class="stats-pills">
        <div class="pill star-pill">
          <span class="pill-icon">⭐</span>
          <span class="pill-label">Stars:</span>
          <span id="starScore" class="pill-val">0</span>
        </div>
        <button id="soundToggle" class="sound-btn" aria-label="Toggle Sound">
          <span id="soundIcon">🔊</span>
          <span id="soundText">Sound ON</span>
        </button>
      </div>
    </div>
  </header>

  <main class="main-wrapper">
    <nav class="game-tabs" aria-label="Game Modes">
      <button class="tab-btn active" data-tab="balloons">
        <span class="tab-emoji">🎈</span>
        <span class="tab-title">Balloon Pop</span>
      </button>
      <button class="tab-btn" data-tab="stars">
        <span class="tab-emoji">⭐</span>
        <span class="tab-title">Star Catcher</span>
      </button>
      <button class="tab-btn" data-tab="memory">
        <span class="tab-emoji">🐱</span>
        <span class="tab-title">Animal Match</span>
      </button>
      <button class="tab-btn" data-tab="doodle">
        <span class="tab-emoji">🎨</span>
        <span class="tab-title">Rainbow Doodle</span>
      </button>
    </nav>

    <section id="game-balloons" class="game-section active">
      <div class="game-card">
        <div class="game-card-header">
          <h2>🎈 Pop the Floating Balloons!</h2>
          <p>Tap or click the balloons before they float away to the sky! Collect stars! ✨</p>
        </div>
        <div class="balloon-arena" id="balloonArena">
          <div class="arena-clouds">
            <span class="cloud cloud-1">☁️</span>
            <span class="cloud cloud-2">☁️</span>
            <span class="cloud cloud-3">☁️</span>
          </div>
          <div class="arena-instructions" id="balloonPrompt">
            <span>👉 Tap anywhere to pop balloons!</span>
          </div>
        </div>
        <div class="game-card-footer">
          <button class="fun-btn" id="spawnMoreBalloonsBtn">🎈 Spawn More Balloons</button>
          <div class="score-badge">Popped: <span id="poppedCount">0</span> 🎈</div>
        </div>
      </div>
    </section>

    <section id="game-stars" class="game-section">
      <div class="game-card">
        <div class="game-card-header">
          <h2>⭐ Catch the Falling Stars!</h2>
          <p>Move your basket with your finger or mouse to catch rainbow stars & candy! 🍬</p>
        </div>
        <div class="catcher-arena" id="catcherArena">
          <canvas id="catcherCanvas"></canvas>
          <div class="catcher-overlay" id="catcherStartOverlay">
            <button class="play-big-btn" id="startCatcherBtn">▶️ Start Catching!</button>
          </div>
        </div>
        <div class="game-card-footer">
          <button class="fun-btn" id="restartCatcherBtn">🔄 Restart Game</button>
          <div class="score-badge">Caught: <span id="caughtCount">0</span> ⭐</div>
        </div>
      </div>
    </section>

    <section id="game-memory" class="game-section">
      <div class="game-card">
        <div class="game-card-header">
          <h2>🐱 Animal Friends Memory Match</h2>
          <p>Flip the cards to match the cute animals! Find all 6 pairs! 🦄🐼🐶</p>
        </div>
        <div class="memory-grid" id="memoryGrid"></div>
        <div class="game-card-footer">
          <button class="fun-btn" id="resetMemoryBtn">🔀 Shuffle & Play Again</button>
          <div class="score-badge">Matches: <span id="matchCount">0</span> / 6 🎉</div>
        </div>
      </div>
    </section>

    <section id="game-doodle" class="game-section">
      <div class="game-card">
        <div class="game-card-header">
          <h2>🎨 Rainbow Magic Doodle Pad</h2>
          <p>Draw magical glowing artwork, pick rainbow colors, or place cute stamp stickers!</p>
        </div>
        <div class="doodle-toolbar">
          <div class="color-palette">
            <button class="color-btn rainbow-btn active" data-color="rainbow" title="Rainbow Brush">🌈</button>
            <button class="color-btn" data-color="#ff5398" style="background:#ff5398;" title="Pink"></button>
            <button class="color-btn" data-color="#fecb2e" style="background:#fecb2e;" title="Yellow"></button>
            <button class="color-btn" data-color="#06d6a0" style="background:#06d6a0;" title="Mint"></button>
            <button class="color-btn" data-color="#118ab2" style="background:#118ab2;" title="Cyan"></button>
            <button class="color-btn" data-color="#8338ec" style="background:#8338ec;" title="Purple"></button>
            <button class="color-btn" data-color="#ff70a6" style="background:#ff70a6;" title="Coral"></button>
          </div>
          <div class="stamp-tools">
            <span class="stamp-label">Stamps:</span>
            <button class="stamp-btn" data-stamp="⭐">⭐</button>
            <button class="stamp-btn" data-stamp="🦄">🦄</button>
            <button class="stamp-btn" data-stamp="💖">💖</button>
            <button class="stamp-btn" data-stamp="🍭">🍭</button>
            <button class="stamp-btn" data-stamp="🌈">🌈</button>
          </div>
        </div>
        <div class="doodle-canvas-wrapper">
          <canvas id="doodleCanvas"></canvas>
        </div>
        <div class="game-card-footer">
          <button class="fun-btn secondary-btn" id="clearDoodleBtn">🧹 Clear Canvas</button>
          <button class="fun-btn" id="cheerDoodleBtn">🎉 Show Off Artwork!</button>
        </div>
      </div>
    </section>
  </main>

  <div id="cheerToast" class="cheer-toast">🌟 Awesome Job! You're a Superstar! 🌟</div>

  <footer class="app-footer">
    <p>💖 Made with Love for Play & Fun • Powered by AutoGenesis WonderPlay Engine</p>
  </footer>

  <script src="script.js"></script>
</body>
</html>`,
        },
        {
          path: "style.css",
          language: "css",
          content: `/* WonderPlay Kids Magical Playground Styles */
:root {
  --candy-pink: #ff5398;
  --candy-yellow: #fecb2e;
  --candy-cyan: #06d6a0;
  --candy-purple: #8338ec;
  --candy-coral: #ff70a6;
  --candy-blue: #118ab2;
  --text-dark: #1e1b4b;
  --text-muted: #64748b;
  --card-bg: #ffffff;
  --radius-xl: 24px;
  --radius-lg: 16px;
  --shadow-candy: 0 12px 30px rgba(131, 56, 236, 0.15);
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}

body {
  font-family: 'Fredoka', 'Outfit', -apple-system, sans-serif;
  background: linear-gradient(135deg, #e0f2fe 0%, #fef3c7 50%, #fce7f3 100%);
  min-height: 100vh;
  color: var(--text-dark);
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
}

#confettiCanvas {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 999;
}

.app-header {
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(12px);
  border-bottom: 2px solid rgba(255, 83, 152, 0.2);
  padding: 12px 20px;
  position: sticky;
  top: 0;
  z-index: 50;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05);
}

.header-container {
  max-width: 1000px;
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.brand-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1.6rem;
  font-weight: 700;
  background: linear-gradient(45deg, #ff5398, #8338ec, #06d6a0);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.brand-icon.bounce {
  display: inline-block;
  animation: bounce 2s infinite ease-in-out;
  -webkit-text-fill-color: initial;
}

.stats-pills {
  display: flex;
  align-items: center;
  gap: 10px;
}

.pill {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #fef3c7;
  border: 2px solid #facc15;
  padding: 6px 14px;
  border-radius: 999px;
  font-weight: 700;
  font-size: 1rem;
  color: #854d0e;
}

.pill-val { font-size: 1.2rem; color: #b45309; }

.sound-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #ede9fe;
  border: 2px solid #c4b5fd;
  color: #5b21b6;
  padding: 6px 14px;
  border-radius: 999px;
  font-family: inherit;
  font-weight: 700;
  font-size: 0.9rem;
  cursor: pointer;
}

.main-wrapper {
  max-width: 1000px;
  margin: 16px auto;
  padding: 0 16px;
  flex: 1;
  width: 100%;
}

.game-tabs {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 12px;
  margin-bottom: 16px;
}

.tab-btn {
  flex: 1;
  min-width: 130px;
  background: rgba(255, 255, 255, 0.85);
  border: 2px solid transparent;
  border-radius: var(--radius-lg);
  padding: 10px 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  font-family: inherit;
  font-weight: 700;
  font-size: 0.95rem;
  color: var(--text-dark);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.05);
  transition: all 0.2s;
  white-space: nowrap;
}

.tab-btn.active {
  background: linear-gradient(135deg, #ff5398, #8338ec);
  color: #ffffff;
  border-color: #ffffff;
  box-shadow: 0 8px 20px rgba(255, 83, 152, 0.35);
  transform: scale(1.03);
}

.game-section { display: none; }
.game-section.active { display: block; }

.game-card {
  background: var(--card-bg);
  border-radius: var(--radius-xl);
  padding: 24px;
  box-shadow: var(--shadow-candy);
  border: 3px solid #ffffff;
}

.game-card-header { text-align: center; margin-bottom: 16px; }
.game-card-header h2 { font-size: 1.5rem; color: #4338ca; margin-bottom: 6px; }
.game-card-header p { color: var(--text-muted); font-size: 0.95rem; }

.game-card-footer {
  margin-top: 18px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.fun-btn {
  background: linear-gradient(135deg, #06d6a0, #118ab2);
  color: #ffffff;
  border: none;
  border-radius: 999px;
  padding: 12px 24px;
  font-family: inherit;
  font-weight: 700;
  font-size: 1rem;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(6, 214, 160, 0.35);
}

.fun-btn.secondary-btn {
  background: #f1f5f9;
  color: #475569;
  box-shadow: none;
  border: 2px solid #cbd5e1;
}

.score-badge {
  background: #fdf2f8;
  border: 2px solid #fbcfe8;
  color: #be185d;
  padding: 8px 18px;
  border-radius: 999px;
  font-weight: 700;
}

.balloon-arena {
  height: 380px;
  background: linear-gradient(to bottom, #7dd3fc, #bae6fd 60%, #e0f2fe);
  border-radius: var(--radius-lg);
  position: relative;
  overflow: hidden;
  border: 3px dashed rgba(255, 255, 255, 0.8);
  touch-action: none;
}

.arena-clouds {
  position: absolute;
  top: 10px;
  width: 100%;
  display: flex;
  justify-content: space-around;
  pointer-events: none;
  opacity: 0.8;
  font-size: 2.2rem;
}

.balloon {
  position: absolute;
  width: 60px;
  height: 75px;
  border-radius: 50% 50% 50% 50% / 40% 40% 60% 60%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: inset -6px -6px 12px rgba(0, 0, 0, 0.15), 0 8px 16px rgba(0, 0, 0, 0.12);
}

.balloon-knot {
  position: absolute;
  bottom: -18px;
  width: 2px;
  height: 14px;
  background: rgba(255, 255, 255, 0.8);
}

.pop-sparkle {
  position: absolute;
  pointer-events: none;
  font-size: 1.4rem;
  font-weight: 800;
  color: #f59e0b;
  animation: floatPop 0.6s ease-out forwards;
}

.catcher-arena {
  height: 380px;
  background: radial-gradient(circle at center, #1e1b4b 0%, #0f172a 100%);
  border-radius: var(--radius-lg);
  position: relative;
  overflow: hidden;
}

#catcherCanvas { width: 100%; height: 100%; display: block; }

.catcher-overlay {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
}

.catcher-overlay.hidden { display: none; }

.play-big-btn {
  background: linear-gradient(135deg, #fecb2e, #ff5398);
  color: #ffffff;
  font-size: 1.3rem;
  font-weight: 800;
  padding: 16px 36px;
  border-radius: 999px;
  border: 3px solid #ffffff;
  cursor: pointer;
}

.memory-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  max-width: 550px;
  margin: 0 auto;
  perspective: 1000px;
}

.memory-card {
  aspect-ratio: 1 / 1;
  background: none;
  border: none;
  cursor: pointer;
  position: relative;
  transform-style: preserve-3d;
  transition: transform 0.4s;
}

.memory-card.flipped { transform: rotateY(180deg); }
.memory-card.matched { transform: rotateY(180deg) scale(0.96); pointer-events: none; }

.card-face {
  position: absolute;
  inset: 0;
  border-radius: var(--radius-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  backface-visibility: hidden;
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.08);
}

.card-front {
  background: linear-gradient(135deg, #a78bfa, #818cf8);
  border: 3px solid #ffffff;
  color: #ffffff;
  font-size: 1.8rem;
}

.card-back {
  background: #ffffff;
  border: 3px solid #ec4899;
  transform: rotateY(180deg);
  font-size: 2.4rem;
}

.doodle-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
  background: #f8fafc;
  padding: 10px 16px;
  border-radius: var(--radius-lg);
}

.color-palette { display: flex; gap: 8px; align-items: center; }

.color-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 2px solid #ffffff;
  cursor: pointer;
}

.color-btn.rainbow-btn {
  background: linear-gradient(135deg, red, orange, yellow, green, blue, indigo, violet);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
}

.color-btn.active { transform: scale(1.25); border-color: #1e1b4b; }

.stamp-tools { display: flex; align-items: center; gap: 6px; }
.stamp-label { font-size: 0.85rem; font-weight: 700; color: var(--text-muted); }

.stamp-btn {
  background: #ffffff;
  border: 2px solid #e2e8f0;
  border-radius: 8px;
  width: 34px;
  height: 34px;
  font-size: 1.1rem;
  cursor: pointer;
}

.stamp-btn.active { background: #fdf2f8; border-color: #f43f5e; transform: scale(1.15); }

.doodle-canvas-wrapper {
  height: 320px;
  border-radius: var(--radius-lg);
  overflow: hidden;
  border: 3px solid #e2e8f0;
  background: #ffffff;
  touch-action: none;
}

#doodleCanvas { width: 100%; height: 100%; display: block; cursor: crosshair; }

.cheer-toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%) translateY(100px);
  background: linear-gradient(135deg, #ff5398, #fecb2e);
  color: #ffffff;
  padding: 12px 28px;
  border-radius: 999px;
  font-weight: 700;
  font-size: 1.1rem;
  box-shadow: 0 10px 25px rgba(255, 83, 152, 0.4);
  z-index: 1000;
  opacity: 0;
  transition: all 0.4s;
  pointer-events: none;
}

.cheer-toast.show { transform: translateX(-50%) translateY(0); opacity: 1; }

.app-footer {
  text-align: center;
  padding: 24px 16px;
  color: #64748b;
  font-size: 0.9rem;
}

@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-6px); }
}

@keyframes floatPop {
  0% { transform: scale(0.6) translateY(0); opacity: 1; }
  100% { transform: scale(1.4) translateY(-35px); opacity: 0; }
}

@media (max-width: 640px) {
  .header-container { flex-direction: row; justify-content: space-between; }
  .brand-title { font-size: 1.3rem; }
  .pill { font-size: 0.85rem; padding: 4px 10px; }
  .sound-btn { font-size: 0.8rem; padding: 4px 10px; }
  .balloon-arena, .catcher-arena { height: 320px; }
  .memory-grid { gap: 8px; }
  .game-card { padding: 16px; }
}
`,
        },
        {
          path: "script.js",
          language: "javascript",
          content: `// WonderPlay Magical Playground Script
(function() {
  let stars = 0;
  let soundEnabled = true;
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx) {
      const AudioClass = window.AudioContext || window.webkitAudioContext;
      if (AudioClass) audioCtx = new AudioClass();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }

  function playPopTone() {
    if (!soundEnabled) return;
    initAudio();
    if (!audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(350, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(750, audioCtx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.13);
    } catch(e) {}
  }

  function playChimeTone() {
    if (!soundEnabled) return;
    initAudio();
    if (!audioCtx) return;
    try {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + (idx * 0.06));
        gain.gain.setValueAtTime(0.2, audioCtx.currentTime + (idx * 0.06));
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (idx * 0.06) + 0.25);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + (idx * 0.06));
        osc.stop(audioCtx.currentTime + (idx * 0.06) + 0.3);
      });
    } catch(e) {}
  }

  function playFanfareTone() {
    if (!soundEnabled) return;
    initAudio();
    if (!audioCtx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.50];
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + (idx * 0.1));
        gain.gain.setValueAtTime(0.25, audioCtx.currentTime + (idx * 0.1));
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (idx * 0.1) + 0.4);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + (idx * 0.1));
        osc.stop(audioCtx.currentTime + (idx * 0.1) + 0.45);
      });
    } catch(e) {}
  }

  function addStars(num) {
    stars += num;
    const scoreEl = document.getElementById("starScore");
    if (scoreEl) {
      scoreEl.innerText = stars;
      scoreEl.style.transform = "scale(1.3)";
      setTimeout(() => scoreEl.style.transform = "scale(1)", 200);
    }
    if (stars % 50 === 0) {
      triggerCheer("🌟 Superstar! You hit " + stars + " Stars! 🌟");
      launchConfetti();
      playFanfareTone();
    }
  }

  function triggerCheer(text) {
    const toast = document.getElementById("cheerToast");
    if (!toast) return;
    toast.innerText = text;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2500);
  }

  function launchConfetti() {
    const canvas = document.getElementById("confettiCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#ff5398", "#fecb2e", "#06d6a0", "#8338ec", "#118ab2", "#ff70a6"];
    const particles = [];
    for (let i = 0; i < 50; i++) {
      particles.push({
        x: canvas.width / 2,
        y: canvas.height / 2,
        vx: (Math.random() - 0.5) * 16,
        vy: (Math.random() - 0.7) * 16,
        size: Math.random() * 8 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
      });
    }
    function render() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      particles.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.vy += 0.4; p.life -= 0.02;
        if (p.life > 0) {
          alive = true;
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.life;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.globalAlpha = 1;
      if (alive) requestAnimationFrame(render);
    }
    render();
  }

  const tabBtns = document.querySelectorAll(".tab-btn");
  const gameSections = document.querySelectorAll(".game-section");
  tabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      initAudio();
      tabBtns.forEach(b => b.classList.remove("active"));
      gameSections.forEach(s => s.classList.remove("active"));
      btn.classList.add("active");
      const target = document.getElementById("game-" + btn.dataset.tab);
      if (target) target.classList.add("active");
      if (btn.dataset.tab === "doodle") initDoodle();
      if (btn.dataset.tab === "stars") initCatcher();
    });
  });

  const soundBtn = document.getElementById("soundToggle");
  const soundText = document.getElementById("soundText");
  const soundIcon = document.getElementById("soundIcon");
  if (soundBtn) {
    soundBtn.addEventListener("click", () => {
      initAudio();
      soundEnabled = !soundEnabled;
      if (soundText) soundText.innerText = soundEnabled ? "Sound ON" : "Sound OFF";
      if (soundIcon) soundIcon.innerText = soundEnabled ? "🔊" : "🔇";
      soundBtn.style.opacity = soundEnabled ? "1" : "0.7";
    });
  }

  // Balloon Popper
  const balloonColors = ["#ff5398", "#fecb2e", "#06d6a0", "#8338ec", "#118ab2", "#ff70a6"];
  const balloonArena = document.getElementById("balloonArena");
  const poppedCountEl = document.getElementById("poppedCount");
  let poppedCount = 0;
  let balloonTimer = null;

  function createBalloon() {
    if (!balloonArena) return;
    const balloon = document.createElement("div");
    balloon.className = "balloon";
    const col = balloonColors[Math.floor(Math.random() * balloonColors.length)];
    balloon.style.backgroundColor = col;

    const knot = document.createElement("div");
    knot.className = "balloon-knot";
    balloon.appendChild(knot);

    const arenaWidth = balloonArena.clientWidth - 80;
    const startX = Math.random() * arenaWidth + 10;
    balloon.style.left = startX + "px";
    balloon.style.bottom = "-80px";

    let currentY = -80;
    const speed = Math.random() * 1.5 + 1.2;

    const interval = setInterval(() => {
      currentY += speed;
      balloon.style.bottom = currentY + "px";
      if (currentY > balloonArena.clientHeight + 80) {
        clearInterval(interval);
        if (balloon.parentNode) balloon.parentNode.removeChild(balloon);
      }
    }, 20);

    function pop(e) {
      e.stopPropagation();
      clearInterval(interval);
      playPopTone();
      addStars(5);
      poppedCount++;
      if (poppedCountEl) poppedCountEl.innerText = poppedCount;

      const sparkle = document.createElement("div");
      sparkle.className = "pop-sparkle";
      sparkle.innerText = "+5 ⭐";
      sparkle.style.left = balloon.style.left;
      sparkle.style.bottom = balloon.style.bottom;
      balloonArena.appendChild(sparkle);
      setTimeout(() => sparkle.remove(), 600);

      if (balloon.parentNode) balloon.parentNode.removeChild(balloon);
      if (poppedCount % 10 === 0) {
        triggerCheer("🎈 Popped " + poppedCount + " Balloons! Awesome! 🎉");
        launchConfetti();
      }
    }

    balloon.addEventListener("mousedown", pop);
    balloon.addEventListener("touchstart", (e) => { e.preventDefault(); pop(e); });
    balloonArena.appendChild(balloon);
  }

  function startBalloonSpawner() {
    if (balloonTimer) clearInterval(balloonTimer);
    for (let i = 0; i < 4; i++) setTimeout(createBalloon, i * 400);
    balloonTimer = setInterval(() => {
      if (document.getElementById("game-balloons")?.classList.contains("active")) {
        createBalloon();
      }
    }, 1200);
  }

  document.getElementById("spawnMoreBalloonsBtn")?.addEventListener("click", () => {
    for (let i = 0; i < 5; i++) setTimeout(createBalloon, i * 200);
  });

  // Star Catcher
  let catcherCanvas, catcherCtx, basketX = 150, fallingItems = [], catcherRunning = false, caughtCount = 0;
  const caughtEl = document.getElementById("caughtCount");

  function initCatcher() {
    catcherCanvas = document.getElementById("catcherCanvas");
    if (!catcherCanvas) return;
    catcherCtx = catcherCanvas.getContext("2d");
    catcherCanvas.width = catcherCanvas.parentElement.clientWidth;
    catcherCanvas.height = catcherCanvas.parentElement.clientHeight;
    basketX = catcherCanvas.width / 2;

    function moveBasket(clientX) {
      const rect = catcherCanvas.getBoundingClientRect();
      basketX = Math.max(40, Math.min(catcherCanvas.width - 40, clientX - rect.left));
    }
    catcherCanvas.addEventListener("mousemove", (e) => moveBasket(e.clientX));
    catcherCanvas.addEventListener("touchmove", (e) => { if (e.touches.length > 0) moveBasket(e.touches[0].clientX); });
  }

  function startCatcher() {
    initAudio();
    initCatcher();
    document.getElementById("catcherStartOverlay")?.classList.add("hidden");
    catcherRunning = true;
    fallingItems = [];

    function spawn() {
      if (!catcherRunning) return;
      const emojis = ["⭐", "🍬", "🍭", "💖", "💎"];
      fallingItems.push({
        x: Math.random() * (catcherCanvas.width - 60) + 30,
        y: -30,
        vy: Math.random() * 2 + 2,
        char: emojis[Math.floor(Math.random() * emojis.length)],
        size: 26,
      });
      setTimeout(spawn, 800 + Math.random() * 400);
    }
    spawn();

    function loop() {
      if (!catcherRunning) return;
      catcherCtx.clearRect(0, 0, catcherCanvas.width, catcherCanvas.height);
      const basketY = catcherCanvas.height - 45;
      catcherCtx.font = "38px sans-serif";
      catcherCtx.textAlign = "center";
      catcherCtx.fillText("🧺", basketX, basketY + 30);
      catcherCtx.font = "20px sans-serif";
      catcherCtx.fillText("🐰", basketX, basketY - 10);

      for (let i = fallingItems.length - 1; i >= 0; i--) {
        const it = fallingItems[i];
        it.y += it.vy;
        catcherCtx.font = it.size + "px sans-serif";
        catcherCtx.fillText(it.char, it.x, it.y);

        if (it.y >= basketY - 15 && it.y <= basketY + 35 && Math.abs(it.x - basketX) < 40) {
          playChimeTone();
          addStars(10);
          caughtCount++;
          if (caughtEl) caughtEl.innerText = caughtCount;
          fallingItems.splice(i, 1);
          continue;
        }
        if (it.y > catcherCanvas.height + 40) fallingItems.splice(i, 1);
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  document.getElementById("startCatcherBtn")?.addEventListener("click", startCatcher);
  document.getElementById("restartCatcherBtn")?.addEventListener("click", startCatcher);

  // Memory Game
  const animals = ["🦄", "🐼", "🐶", "🐱", "🦁", "🐰"];
  let memoryDeck = [...animals, ...animals], flippedCards = [], matchedPairs = 0, lockBoard = false;
  const matchCountEl = document.getElementById("matchCount");

  function initMemoryGame() {
    const grid = document.getElementById("memoryGrid");
    if (!grid) return;
    grid.innerHTML = "";
    flippedCards = []; matchedPairs = 0; lockBoard = false;
    if (matchCountEl) matchCountEl.innerText = "0";
    memoryDeck.sort(() => Math.random() - 0.5);

    memoryDeck.forEach((emoji) => {
      const card = document.createElement("div");
      card.className = "memory-card";
      card.dataset.emoji = emoji;

      const front = document.createElement("div");
      front.className = "card-face card-front";
      front.innerText = "❓";

      const back = document.createElement("div");
      back.className = "card-face card-back";
      back.innerText = emoji;

      card.appendChild(front);
      card.appendChild(back);

      card.addEventListener("click", () => {
        if (lockBoard || card.classList.contains("flipped") || card.classList.contains("matched")) return;
        initAudio();
        playPopTone();
        card.classList.add("flipped");
        flippedCards.push(card);

        if (flippedCards.length === 2) {
          lockBoard = true;
          const [c1, c2] = flippedCards;
          if (c1.dataset.emoji === c2.dataset.emoji) {
            setTimeout(() => {
              playChimeTone();
              addStars(20);
              c1.classList.add("matched");
              c2.classList.add("matched");
              matchedPairs++;
              if (matchCountEl) matchCountEl.innerText = matchedPairs;
              flippedCards = [];
              lockBoard = false;
              if (matchedPairs === animals.length) {
                triggerCheer("🎉 YAY! You matched all the cute animals! 🎉");
                launchConfetti();
                playFanfareTone();
              }
            }, 400);
          } else {
            setTimeout(() => {
              c1.classList.remove("flipped");
              c2.classList.remove("flipped");
              flippedCards = [];
              lockBoard = false;
            }, 900);
          }
        }
      });
      grid.appendChild(card);
    });
  }
  document.getElementById("resetMemoryBtn")?.addEventListener("click", initMemoryGame);

  // Doodle
  let doodleCanvas, doodleCtx, isDrawing = false, currentColor = "rainbow", activeStamp = null, hue = 0;
  function initDoodle() {
    doodleCanvas = document.getElementById("doodleCanvas");
    if (!doodleCanvas) return;
    doodleCtx = doodleCanvas.getContext("2d");
    doodleCanvas.width = doodleCanvas.parentElement.clientWidth;
    doodleCanvas.height = doodleCanvas.parentElement.clientHeight;
    doodleCtx.lineCap = "round";
    doodleCtx.lineJoin = "round";
    doodleCtx.lineWidth = 12;

    function getPos(e) {
      const rect = doodleCanvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return { x: clientX - rect.left, y: clientY - rect.top };
    }

    function start(e) {
      initAudio();
      const pos = getPos(e);
      if (activeStamp) {
        doodleCtx.font = "38px sans-serif";
        doodleCtx.textAlign = "center";
        doodleCtx.fillText(activeStamp, pos.x, pos.y);
        playPopTone();
        addStars(2);
        return;
      }
      isDrawing = true;
      doodleCtx.beginPath();
      doodleCtx.moveTo(pos.x, pos.y);
    }

    function draw(e) {
      if (!isDrawing || activeStamp) return;
      const pos = getPos(e);
      if (currentColor === "rainbow") {
        hue = (hue + 4) % 360;
        doodleCtx.strokeStyle = "hsl(" + hue + ", 100%, 60%)";
      } else {
        doodleCtx.strokeStyle = currentColor;
      }
      doodleCtx.lineTo(pos.x, pos.y);
      doodleCtx.stroke();
    }

    function stop() { if (isDrawing) addStars(1); isDrawing = false; }

    doodleCanvas.addEventListener("mousedown", start);
    doodleCanvas.addEventListener("mousemove", draw);
    window.addEventListener("mouseup", stop);
    doodleCanvas.addEventListener("touchstart", (e) => { e.preventDefault(); start(e); });
    doodleCanvas.addEventListener("touchmove", (e) => { e.preventDefault(); draw(e); });
    window.addEventListener("touchend", stop);
  }

  document.querySelectorAll(".color-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      activeStamp = null;
      document.querySelectorAll(".stamp-btn").forEach(s => s.classList.remove("active"));
      document.querySelectorAll(".color-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentColor = btn.dataset.color;
    });
  });

  document.querySelectorAll(".stamp-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".color-btn").forEach(b => b.classList.remove("active"));
      if (activeStamp === btn.dataset.stamp) {
        activeStamp = null;
        btn.classList.remove("active");
        currentColor = "rainbow";
      } else {
        document.querySelectorAll(".stamp-btn").forEach(s => s.classList.remove("active"));
        btn.classList.add("active");
        activeStamp = btn.dataset.stamp;
      }
    });
  });

  document.getElementById("clearDoodleBtn")?.addEventListener("click", () => {
    if (doodleCtx && doodleCanvas) {
      doodleCtx.clearRect(0, 0, doodleCanvas.width, doodleCanvas.height);
      playPopTone();
    }
  });

  document.getElementById("cheerDoodleBtn")?.addEventListener("click", () => {
    triggerCheer("🎨 Masterpiece! You're a true Little Artist! 💖");
    launchConfetti();
    playFanfareTone();
  });

  window.addEventListener("DOMContentLoaded", () => {
    startBalloonSpawner();
    initMemoryGame();
    setTimeout(initDoodle, 300);
  });
})();`,
        },
      ],
      model: "AutoGenesis Autonomous Kids Engine",
    };
  }

  const isRomantic =
    !rawPrompt.toLowerCase().includes("food") &&
    !rawPrompt.toLowerCase().includes("restaurant") &&
    !/\b(eat|eating|eats|eaten)\b/i.test(rawPrompt) &&
    !rawPrompt.toLowerCase().includes("order") &&
    (rawPrompt.toLowerCase().includes("girlfriend") ||
      rawPrompt.toLowerCase().includes("boyfriend") ||
      rawPrompt.toLowerCase().includes("love letter") ||
      rawPrompt.toLowerCase().includes("valentine") ||
      (rawPrompt.toLowerCase().includes("miss you") && !rawPrompt.toLowerCase().includes("code")));

  if (isRomantic) {
    return {
      projectName: "Forever-Miss-You",
      description: "Heartfelt, interactive 'Miss You' web experience featuring animated floating hearts, interactive love letter, memory flip cards, polaroid gallery, and romantic melody.",
      steps: [
        "Synthesize velvet rose design tokens, glassmorphism & fluid typography",
        "Render 60fps HTML5 Canvas particle engine for floating, swaying hearts",
        "Build interactive love letter modal with animated wax seal unfold",
        "Construct 3D flip cards for 'Reasons Why I Miss You' sentiments",
        "Integrate Web Audio API romantic melody synthesizer & virtual hug explosions",
      ],
      files: [
        {
          path: "index.html",
          language: "html",
          content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>To The One I Miss Most in the World ❤️</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,600;0,700;0,800;1,400;1,600&display=swap" rel="stylesheet">
</head>
<body>
  <!-- Ambient Particle Canvas -->
  <canvas id="heartsCanvas"></canvas>

  <!-- Romantic Header -->
  <header class="navbar">
    <div class="nav-container">
      <div class="brand">
        <span class="heart-pulse">❤️</span>
        <span class="brand-text">Forever & Always</span>
      </div>
      <button class="music-btn" id="audioToggle" aria-label="Toggle Romantic Melody">
        <span class="music-icon">🎵</span>
        <span id="audioLabel">Play Sweet Melody</span>
      </button>
    </div>
  </header>

  <!-- Hero Section -->
  <main>
    <section class="hero-section">
      <div class="hero-container">
        <div class="badge-pill">
          <span class="sparkle">✨</span> Thinking of you every single second
        </div>
        <h1 class="hero-title">
          Every Moment Without You Feels <span class="text-glow">Incomplete</span>
        </h1>
        <p class="hero-subtitle">
          No matter how many miles stand between us, you are the first thought on my mind every morning and the sweetest dream every night. I built this little corner of the internet just to make you smile.
        </p>
        <div class="hero-actions">
          <button class="btn-primary" id="openLetterBtn">
            <span>💌</span> Read My Love Letter
          </button>
          <button class="btn-secondary" id="hugBtn">
            <span>🤗</span> Send Virtual Hug (<span id="hugCount">0</span>)
          </button>
        </div>
      </div>
    </section>

    <!-- Reasons Section -->
    <section class="reasons-section">
      <div class="section-container">
        <div class="section-header">
          <h2 class="section-title">Reasons Why I Miss You So Much</h2>
          <p class="section-subtitle">Click each card to reveal the little things that make you unforgettable</p>
        </div>
        <div class="cards-grid">
          <!-- Card 1 -->
          <div class="flip-card" tabindex="0">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <div class="card-icon">✨</div>
                <h3>Your Radiant Smile</h3>
                <p class="tap-hint">Tap to reveal ❤️</p>
              </div>
              <div class="flip-card-back">
                <p>The way your eyes crinkle and your entire face lights up when you laugh. It's the most gorgeous sight in the world, and I miss seeing that sparkle in person.</p>
              </div>
            </div>
          </div>

          <!-- Card 2 -->
          <div class="flip-card" tabindex="0">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <div class="card-icon">🫂</div>
                <h3>The Warmth of Your Hugs</h3>
                <p class="tap-hint">Tap to reveal ❤️</p>
              </div>
              <div class="flip-card-back">
                <p>There is no safer or more peaceful place in the world than wrapped in your arms. Every beat of your heart feels like home, and I can't wait to hold you again.</p>
              </div>
            </div>
          </div>

          <!-- Card 3 -->
          <div class="flip-card" tabindex="0">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <div class="card-icon">🌙</div>
                <h3>Our Late-Night Talks</h3>
                <p class="tap-hint">Tap to reveal ❤️</p>
              </div>
              <div class="flip-card-back">
                <p>Whispering about our wildest dreams, sharing secrets, and laughing until late at night. The whole world fades away whenever I'm talking with you.</p>
              </div>
            </div>
          </div>

          <!-- Card 4 -->
          <div class="flip-card" tabindex="0">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <div class="card-icon">💖</div>
                <h3>Everything About You</h3>
                <p class="tap-hint">Tap to reveal ❤️</p>
              </div>
              <div class="flip-card-back">
                <p>Your kindness, your gentle soul, your silly jokes, and the unconditional love you bring into my life. Every single detail makes me fall in love all over again.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Memories Gallery Section -->
    <section class="memories-section">
      <div class="section-container">
        <div class="section-header">
          <h2 class="section-title">Treasured Memories</h2>
          <p class="section-subtitle">Moments etched in my heart until we write our next chapter</p>
        </div>
        <div class="gallery-grid">
          <div class="polaroid-card">
            <div class="polaroid-img">
              <img src="https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=800&auto=format&fit=crop&q=80" alt="Golden sunset strolls" loading="lazy">
            </div>
            <p class="polaroid-caption">Golden hour walks with you 🌅</p>
          </div>
          <div class="polaroid-card">
            <div class="polaroid-img">
              <img src="https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=800&auto=format&fit=crop&q=80" alt="Cozy coffee dates" loading="lazy">
            </div>
            <p class="polaroid-caption">When hours felt like minutes ☕</p>
          </div>
          <div class="polaroid-card">
            <div class="polaroid-img">
              <img src="https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&auto=format&fit=crop&q=80" alt="Stargazing nights" loading="lazy">
            </div>
            <p class="polaroid-caption">Wishing on stars for our next hug ✨</p>
          </div>
        </div>
      </div>
    </section>
  </main>

  <!-- Love Letter Modal -->
  <div class="modal-backdrop" id="letterModal" role="dialog" aria-modal="true">
    <div class="modal-card">
      <button class="close-btn" id="closeLetterBtn" aria-label="Close Love Letter">✕</button>
      <div class="letter-envelope-header">
        <div class="wax-seal">💌</div>
        <span class="envelope-tag">Strictly for Your Eyes Only</span>
      </div>
      <div class="letter-content">
        <h3 class="letter-salutation">My Dearest Love,</h3>
        <p>If I had a flower for every time you crossed my mind, I could walk through an endless garden forever.</p>
        <p>Being apart from you is hard, but it only proves how deeply I love you. You are my favorite hello, my hardest goodbye, my greatest comfort, and my brightest light.</p>
        <p>I made this page to remind you that wherever you are, you are deeply cherished, endlessly missed, and loved beyond measure.</p>
        <p>Counting down the days until I can look into your eyes, hold your hand, and never let you go.</p>
        <p class="letter-signoff">Forever & Always Yours,<br><span class="signoff-heart">With All My Heart ❤️</span></p>
      </div>
      <button class="btn-primary modal-close-action" id="closeLetterActionBtn">Keep In My Heart ❤️</button>
    </div>
  </div>

  <!-- Toast Notification Container -->
  <div class="toast-container" id="toastContainer"></div>

  <!-- Footer -->
  <footer class="footer">
    <p>Crafted with endless love & devotion ❤️ | Always on my mind, forever in my heart.</p>
  </footer>

  <script src="script.js"></script>
</body>
</html>`,
        },
        {
          path: "style.css",
          language: "css",
          content: `:root {
  --bg-deep: #0f050b;
  --bg-card: rgba(28, 10, 20, 0.78);
  --bg-glass: rgba(255, 77, 109, 0.08);
  --rose-main: #ff4d6d;
  --rose-glow: rgba(255, 77, 109, 0.45);
  --rose-soft: #ff758f;
  --crimson: #c9184a;
  --gold: #ffd166;
  --text-light: #fff0f3;
  --text-muted: #f4978e;
  --border-card: rgba(255, 77, 109, 0.22);
  --font-serif: 'Playfair Display', Georgia, serif;
  --font-sans: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  background-color: var(--bg-deep);
  color: var(--text-light);
  font-family: var(--font-sans);
  line-height: 1.6;
  overflow-x: hidden;
  position: relative;
  background-image: 
    radial-gradient(circle at 20% 20%, rgba(201, 24, 74, 0.18) 0%, transparent 50%),
    radial-gradient(circle at 80% 80%, rgba(255, 77, 109, 0.14) 0%, transparent 50%);
  background-attachment: fixed;
}

/* 60fps Floating Hearts Canvas */
#heartsCanvas {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  z-index: 1;
}

/* Navigation Header */
.navbar {
  position: sticky;
  top: 0;
  width: 100%;
  background: rgba(15, 5, 11, 0.85);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--border-card);
  z-index: 50;
  padding: 16px 0;
}

.nav-container {
  max-width: 1150px;
  margin: 0 auto;
  padding: 0 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-serif);
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--text-light);
}

.heart-pulse {
  display: inline-block;
  animation: pulse 1.6s infinite ease-in-out;
}

@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.22); filter: drop-shadow(0 0 10px var(--rose-main)); }
}

.music-btn {
  background: var(--bg-glass);
  border: 1px solid var(--border-card);
  color: var(--text-light);
  padding: 9px 18px;
  border-radius: 30px;
  font-family: var(--font-sans);
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.3s ease;
}

.music-btn:hover {
  background: var(--rose-main);
  border-color: var(--rose-main);
  box-shadow: 0 0 20px var(--rose-glow);
  transform: translateY(-2px);
}

/* Hero Section */
.hero-section {
  position: relative;
  z-index: 10;
  padding: 90px 24px 70px;
  text-align: center;
}

.hero-container {
  max-width: 820px;
  margin: 0 auto;
}

.badge-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 77, 109, 0.12);
  border: 1px solid var(--border-card);
  padding: 8px 20px;
  border-radius: 30px;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--rose-soft);
  margin-bottom: 28px;
  letter-spacing: 0.5px;
}

.hero-title {
  font-family: var(--font-serif);
  font-size: 3.4rem;
  font-weight: 700;
  line-height: 1.18;
  margin-bottom: 22px;
  letter-spacing: -0.5px;
}

.text-glow {
  color: var(--rose-main);
  text-shadow: 0 0 24px var(--rose-glow);
  font-style: italic;
}

.hero-subtitle {
  font-size: 1.18rem;
  color: var(--text-muted);
  margin-bottom: 38px;
  line-height: 1.7;
}

.hero-actions {
  display: flex;
  justify-content: center;
  gap: 18px;
  flex-wrap: wrap;
}

.btn-primary {
  background: linear-gradient(135deg, var(--rose-main) 0%, var(--crimson) 100%);
  color: white;
  border: none;
  padding: 15px 32px;
  border-radius: 35px;
  font-weight: 700;
  font-size: 1rem;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  box-shadow: 0 8px 25px var(--rose-glow);
  transition: all 0.3s ease;
}

.btn-primary:hover {
  transform: translateY(-3px) scale(1.02);
  box-shadow: 0 12px 30px rgba(255, 77, 109, 0.6);
}

.btn-secondary {
  background: var(--bg-card);
  color: var(--text-light);
  border: 1px solid var(--border-card);
  padding: 15px 30px;
  border-radius: 35px;
  font-weight: 700;
  font-size: 1rem;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  transition: all 0.3s ease;
}

.btn-secondary:hover {
  background: rgba(255, 77, 109, 0.15);
  border-color: var(--rose-main);
  transform: translateY(-2px);
}

/* Sections */
.reasons-section, .memories-section {
  position: relative;
  z-index: 10;
  padding: 60px 24px;
}

.section-container {
  max-width: 1150px;
  margin: 0 auto;
}

.section-header {
  text-align: center;
  margin-bottom: 45px;
}

.section-title {
  font-family: var(--font-serif);
  font-size: 2.2rem;
  margin-bottom: 12px;
}

.section-subtitle {
  color: var(--text-muted);
  font-size: 1rem;
}

/* Flip Cards */
.cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 24px;
}

.flip-card {
  background-color: transparent;
  height: 260px;
  perspective: 1000px;
  cursor: pointer;
}

.flip-card-inner {
  position: relative;
  width: 100%;
  height: 100%;
  text-align: center;
  transition: transform 0.6s cubic-bezier(0.4, 0.2, 0.2, 1);
  transform-style: preserve-3d;
}

.flip-card:hover .flip-card-inner,
.flip-card.flipped .flip-card-inner {
  transform: rotateY(180deg);
}

.flip-card-front, .flip-card-back {
  position: absolute;
  width: 100%;
  height: 100%;
  -webkit-backface-visibility: hidden;
  backface-visibility: hidden;
  border-radius: 20px;
  padding: 30px 22px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  border: 1px solid var(--border-card);
  backdrop-filter: blur(12px);
}

.flip-card-front {
  background: var(--bg-card);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
}

.card-icon {
  font-size: 2.4rem;
  margin-bottom: 16px;
}

.flip-card-front h3 {
  font-size: 1.25rem;
  font-weight: 700;
  margin-bottom: 12px;
}

.tap-hint {
  font-size: 0.8rem;
  color: var(--rose-soft);
  font-weight: 600;
  opacity: 0.8;
}

.flip-card-back {
  background: linear-gradient(145deg, rgba(40, 15, 30, 0.95), rgba(20, 8, 16, 0.95));
  color: var(--text-light);
  transform: rotateY(180deg);
  border-color: var(--rose-main);
  box-shadow: 0 10px 35px var(--rose-glow);
  font-size: 0.95rem;
  line-height: 1.6;
}

/* Polaroid Gallery */
.gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 30px;
}

.polaroid-card {
  background: #ffffff;
  border-radius: 12px;
  padding: 16px 16px 24px;
  box-shadow: 0 15px 35px rgba(0, 0, 0, 0.45);
  transition: all 0.35s ease;
  transform: rotate(-1.5deg);
}

.polaroid-card:nth-child(2) {
  transform: rotate(1.8deg);
}

.polaroid-card:nth-child(3) {
  transform: rotate(-1deg);
}

.polaroid-card:hover {
  transform: scale(1.04) rotate(0deg);
  box-shadow: 0 20px 45px var(--rose-glow);
  z-index: 5;
}

.polaroid-img {
  width: 100%;
  height: 240px;
  border-radius: 8px;
  overflow: hidden;
  margin-bottom: 14px;
}

.polaroid-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.4s ease;
}

.polaroid-card:hover .polaroid-img img {
  transform: scale(1.06);
}

.polaroid-caption {
  font-family: var(--font-serif);
  font-style: italic;
  color: #2b1820;
  font-size: 1rem;
  text-align: center;
  font-weight: 600;
}

/* Love Letter Modal */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(10, 3, 7, 0.82);
  backdrop-filter: blur(10px);
  z-index: 1000;
  display: none;
  align-items: center;
  justify-content: center;
  padding: 20px;
  opacity: 0;
  transition: opacity 0.3s ease;
}

.modal-backdrop.active {
  display: flex;
  opacity: 1;
}

.modal-card {
  background: #fff8f0;
  color: #2d1820;
  border-radius: 20px;
  max-width: 580px;
  width: 100%;
  padding: 40px;
  position: relative;
  box-shadow: 0 25px 60px rgba(0, 0, 0, 0.6), 0 0 50px var(--rose-glow);
  transform: scale(0.92);
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
  border: 8px solid rgba(255, 77, 109, 0.15);
}

.modal-backdrop.active .modal-card {
  transform: scale(1);
}

.close-btn {
  position: absolute;
  top: 18px;
  right: 18px;
  background: rgba(45, 24, 32, 0.08);
  border: none;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  font-size: 1rem;
  color: #2d1820;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
}

.close-btn:hover {
  background: var(--rose-main);
  color: white;
}

.letter-envelope-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
  border-bottom: 1px dashed rgba(45, 24, 32, 0.2);
  padding-bottom: 16px;
}

.wax-seal {
  font-size: 2.2rem;
}

.envelope-tag {
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: var(--crimson);
  font-weight: 700;
}

.letter-content {
  font-family: var(--font-serif);
  font-size: 1.12rem;
  line-height: 1.8;
  color: #3b2029;
}

.letter-salutation {
  font-size: 1.5rem;
  margin-bottom: 16px;
  color: var(--crimson);
}

.letter-content p {
  margin-bottom: 16px;
}

.letter-signoff {
  margin-top: 24px;
  font-weight: 700;
}

.signoff-heart {
  color: var(--crimson);
  font-size: 1.2rem;
}

.modal-close-action {
  width: 100%;
  margin-top: 24px;
  justify-content: center;
}

/* Toast Burst */
.toast-container {
  position: fixed;
  bottom: 30px;
  right: 30px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 12px;
  pointer-events: none;
}

.toast-item {
  background: linear-gradient(135deg, var(--rose-main), var(--crimson));
  color: white;
  padding: 14px 24px;
  border-radius: 30px;
  box-shadow: 0 8px 24px rgba(201, 24, 74, 0.4);
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 10px;
  animation: slideUp 0.35s ease forwards;
}

@keyframes slideUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Exploding Mini-Heart Particles */
.floating-particle-heart {
  position: fixed;
  pointer-events: none;
  z-index: 9998;
  font-size: 1.4rem;
  animation: floatBurst 1.5s ease-out forwards;
}

@keyframes floatBurst {
  0% { opacity: 1; transform: translate(0, 0) scale(0.6); }
  100% { opacity: 0; transform: translate(var(--tx), var(--ty)) scale(1.6) rotate(var(--rot)); }
}

/* Footer */
.footer {
  text-align: center;
  padding: 50px 24px;
  border-top: 1px solid var(--border-card);
  color: var(--text-muted);
  font-size: 0.95rem;
  position: relative;
  z-index: 10;
}

@media (max-width: 768px) {
  .hero-title { font-size: 2.3rem; }
  .hero-subtitle { font-size: 1rem; }
  .modal-card { padding: 26px 20px; }
  .letter-content { font-size: 1rem; }
}
`,
        },
        {
          path: "script.js",
          language: "javascript",
          content: `// ── 60fps Floating Hearts Canvas Engine ─────────────────────────────────────
const canvas = document.getElementById("heartsCanvas");
const ctx = canvas.getContext("2d");

let width = (canvas.width = window.innerWidth);
let height = (canvas.height = window.innerHeight);

window.addEventListener("resize", () => {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
});

let mouse = { x: -1000, y: -1000 };
window.addEventListener("mousemove", (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});
window.addEventListener("touchmove", (e) => {
  if (e.touches.length > 0) {
    mouse.x = e.touches[0].clientX;
    mouse.y = e.touches[0].clientY;
  }
});

class HeartParticle {
  constructor() {
    this.reset(true);
  }

  reset(initial = false) {
    this.x = Math.random() * width;
    this.y = initial ? Math.random() * height : height + 30;
    this.size = Math.random() * 14 + 10;
    this.speed = Math.random() * 1.2 + 0.6;
    this.swaySpeed = Math.random() * 0.02 + 0.01;
    this.swayDistance = Math.random() * 25 + 10;
    this.angle = Math.random() * Math.PI * 2;
    this.opacity = Math.random() * 0.5 + 0.25;
    this.color = ["#ff4d6d", "#ff758f", "#c9184a", "#ffd166"][Math.floor(Math.random() * 4)];
  }

  update() {
    this.y -= this.speed;
    this.angle += this.swaySpeed;
    this.x += Math.sin(this.angle) * 0.5;

    // Gentle attraction to cursor
    const dx = mouse.x - this.x;
    const dy = mouse.y - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 180) {
      this.x += (dx / dist) * 1.5;
      this.y += (dy / dist) * 1.5;
    }

    if (this.y < -40 || this.x < -40 || this.x > width + 40) {
      this.reset();
    }
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.globalAlpha = this.opacity;
    ctx.fillStyle = this.color;

    // Draw bezier heart
    const s = this.size / 30;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-15 * s, -15 * s, -30 * s, 10 * s, 0, 30 * s);
    ctx.bezierCurveTo(30 * s, 10 * s, 15 * s, -15 * s, 0, 0);
    ctx.fill();
    ctx.restore();
  }
}

const particles = Array.from({ length: 42 }, () => new HeartParticle());

function animateCanvas() {
  ctx.clearRect(0, 0, width, height);
  particles.forEach((p) => {
    p.update();
    p.draw();
  });
  requestAnimationFrame(animateCanvas);
}
animateCanvas();

// ── Interactive Flip Cards (Touch & Click Support) ─────────────────────────
document.querySelectorAll(".flip-card").forEach((card) => {
  card.addEventListener("click", () => {
    card.classList.toggle("flipped");
  });
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      card.classList.toggle("flipped");
    }
  });
});

// ── Love Letter Modal Controller ───────────────────────────────────────────
const modal = document.getElementById("letterModal");
const openBtn = document.getElementById("openLetterBtn");
const closeBtn = document.getElementById("closeLetterBtn");
const closeActionBtn = document.getElementById("closeLetterActionBtn");

function openModal() {
  modal.classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeModal() {
  modal.classList.remove("active");
  document.body.style.overflow = "";
}

openBtn.addEventListener("click", openModal);
closeBtn.addEventListener("click", closeModal);
closeActionBtn.addEventListener("click", closeModal);

modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modal.classList.contains("active")) {
    closeModal();
  }
});

// ── Virtual Hug Generator & Heart Burst ────────────────────────────────────
let hugCount = parseInt(localStorage.getItem("virtual_hug_count") || "0", 10);
const hugCountSpan = document.getElementById("hugCount");
hugCountSpan.innerText = hugCount;

const hugBtn = document.getElementById("hugBtn");
hugBtn.addEventListener("click", (e) => {
  hugCount++;
  localStorage.setItem("virtual_hug_count", hugCount);
  hugCountSpan.innerText = hugCount;

  // Trigger heart burst from button position
  const rect = hugBtn.getBoundingClientRect();
  const startX = rect.left + rect.width / 2;
  const startY = rect.top + rect.height / 2;

  for (let i = 0; i < 18; i++) {
    createHeartBurst(startX, startY);
  }

  showToast("A warm, tight hug just arrived for you! 🥰");
});

function createHeartBurst(x, y) {
  const heart = document.createElement("div");
  heart.className = "floating-particle-heart";
  heart.innerText = ["❤️", "💖", "💕", "✨", "🥰"][Math.floor(Math.random() * 5)];
  heart.style.left = \`\${x}px\`;
  heart.style.top = \`\${y}px\`;

  const angle = Math.random() * Math.PI * 2;
  const distance = Math.random() * 150 + 60;
  const tx = Math.cos(angle) * distance;
  const ty = Math.sin(angle) * distance - 80;
  const rot = (Math.random() - 0.5) * 60;

  heart.style.setProperty("--tx", \`\${tx}px\`);
  heart.style.setProperty("--ty", \`\${ty}px\`);
  heart.style.setProperty("--rot", \`\${rot}deg\`);

  document.body.appendChild(heart);
  setTimeout(() => heart.remove(), 1500);
}

function showToast(msg) {
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = "toast-item";
  toast.innerText = msg;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-10px)";
    setTimeout(() => toast.remove(), 400);
  }, 3000);
}

// ── Web Audio API Romantic Melody Synthesizer ─────────────────────────────
let audioCtx = null;
let isPlayingMelody = false;
let melodyInterval = null;

const audioToggleBtn = document.getElementById("audioToggle");
const audioLabel = document.getElementById("audioLabel");

const romanticNotes = [
  261.63, // C4
  329.63, // E4
  392.00, // G4
  440.00, // A4
  523.25, // C5
  659.25, // E5
  523.25, // C5
  440.00, // A4
];

function playRomanticNote(freq) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);

  // Gentle soft fade in/out
  gain.gain.setValueAtTime(0, audioCtx.currentTime);
  gain.gain.linearRampToValueAtTime(0.12, audioCtx.currentTime + 0.1);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.2);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start();
  osc.stop(audioCtx.currentTime + 1.3);
}

audioToggleBtn.addEventListener("click", () => {
  if (!isPlayingMelody) {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    isPlayingMelody = true;
    audioLabel.innerText = "Pause Melody";
    audioToggleBtn.style.background = "var(--rose-main)";

    let noteIdx = 0;
    playRomanticNote(romanticNotes[noteIdx]);
    melodyInterval = setInterval(() => {
      noteIdx = (noteIdx + 1) % romanticNotes.length;
      playRomanticNote(romanticNotes[noteIdx]);
    }, 600);

    showToast("Romantic melody playing... 🎶");
  } else {
    isPlayingMelody = false;
    audioLabel.innerText = "Play Sweet Melody";
    audioToggleBtn.style.background = "";
    clearInterval(melodyInterval);
  }
});
`,
        },
      ],
      model: "AutoGenesis Autonomous Romantic Engine",
    };
  }

  const isCricketOrSports = rawPrompt.toLowerCase().includes("cricket") ||
                            rawPrompt.toLowerCase().includes("bat") ||
                            rawPrompt.toLowerCase().includes("ball") ||
                            rawPrompt.toLowerCase().includes("sport") ||
                            rawPrompt.toLowerCase().includes("game");

  if (isCricketOrSports) {
    return {
      projectName: "CricketPro-Simulator",
      description: "Interactive Cricket Bat & Ball Simulator featuring physics-based shot controls, pitch dynamics, and stadium graphics.",
      steps: [
        "Synthesize cricket stadium grass canvas & pitch boundaries",
        "Render precision SVG English Willow bat & leather seam cricket ball",
        "Build interactive shot controls (Cover Drive, Lofted Six, Straight Drive, Hook)",
        "Implement shot physics trajectory, collision timing, & live scoreboard",
      ],
      files: [
        {
          path: "index.html",
          language: "html",
          content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Cricket Master 3D — Bat & Ball Simulator</title>
  <link rel="stylesheet" href="style.css">
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800;900&display=swap" rel="stylesheet">
</head>
<body>
  <div class="stadium-container">
    <!-- Header Scoreboard -->
    <header class="scoreboard">
      <div class="score-card">
        <span class="label">TOTAL RUNS</span>
        <span class="value" id="runs">0</span>
      </div>
      <div class="score-card main-board">
        <div class="team-title">🏏 CRICKET STADIUM 3D</div>
        <div class="match-info" id="commentary">Select your shot and click HIT BALL!</div>
      </div>
      <div class="score-card">
        <span class="label">LAST SHOT</span>
        <span class="value" id="last-shot">0m</span>
      </div>
    </header>

    <!-- Cricket Ground Canvas Stage -->
    <main class="cricket-pitch" id="pitch">
      <div class="boundary-rope"></div>
      <div class="crease"></div>
      
      <!-- Stumps / Wickets -->
      <div class="wickets bowler-wickets">
        <div class="stump"></div><div class="stump"></div><div class="stump"></div>
      </div>
      <div class="wickets batsman-wickets">
        <div class="stump"></div><div class="stump"></div><div class="stump"></div>
      </div>

      <!-- Wooden Cricket Bat -->
      <div class="cricket-bat" id="bat">
        <div class="bat-handle"></div>
        <div class="bat-blade">
          <div class="bat-grain"></div>
        </div>
      </div>

      <!-- Red Leather Cricket Ball -->
      <div class="cricket-ball" id="ball">
        <div class="ball-seam"></div>
      </div>

      <!-- Dynamic Impact Effect -->
      <div class="impact-flash" id="impact">BOOM!</div>
    </main>

    <!-- Interactive Shot & Power Controls -->
    <footer class="controls-bar">
      <div class="control-group">
        <label>SHOT TYPE:</label>
        <select id="shot-type">
          <option value="six">Lofted Six (100m+)</option>
          <option value="four">Cover Drive (Boundary Four)</option>
          <option value="straight">Straight Drive (Ground Shot)</option>
          <option value="pull">Pull Shot (Leg Side)</option>
        </select>
      </div>

      <div class="control-group">
        <label>TIMING & POWER:</label>
        <input type="range" id="power-slider" min="50" max="120" value="95">
      </div>

      <div class="action-buttons">
        <button class="btn-hit" id="hit-btn">⚡ HIT BALL</button>
        <button class="btn-reset" id="reset-btn">🔄 RESET PITCH</button>
      </div>
    </footer>
  </div>
  <script src="script.js"></script>
</body>
</html>`
        },
        {
          path: "style.css",
          language: "css",
          content: `:root {
  --grass-dark: #0A2F1D;
  --grass-light: #134E2A;
  --pitch-color: #D4A373;
  --accent: #E76F51;
  --gold: #F4A261;
}

* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: 'Outfit', sans-serif;
  background: #05140C;
  color: #FFFFFF;
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
}

.stadium-container {
  width: 100%;
  max-width: 950px;
  background: radial-gradient(circle at center, #113822 0%, #06190E 100%);
  border-radius: 24px;
  border: 2px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
  overflow: hidden;
}

/* Scoreboard */
.scoreboard {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 30px;
  background: rgba(0, 0, 0, 0.4);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.score-card {
  background: rgba(255, 255, 255, 0.05);
  padding: 12px 24px;
  border-radius: 16px;
  text-align: center;
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.score-card.main-board { flex-grow: 1; margin: 0 20px; }
.label { font-size: 0.75rem; color: #A0AEC0; font-weight: 700; letter-spacing: 1px; }
.value { font-size: 2rem; font-weight: 900; color: var(--gold); }
.team-title { font-size: 1.25rem; font-weight: 800; color: #FFF; }
.match-info { font-size: 0.9rem; color: #38BDF8; margin-top: 4px; font-weight: 600; }

/* Cricket Pitch */
.cricket-pitch {
  height: 420px;
  position: relative;
  background: linear-gradient(180deg, #134E2A 0%, #0B331A 100%);
  overflow: hidden;
  display: flex;
  justify-content: center;
  align-items: center;
}

.boundary-rope {
  position: absolute;
  width: 90%;
  height: 85%;
  border: 4px dashed rgba(255, 255, 255, 0.2);
  border-radius: 50%;
}

.crease {
  position: absolute;
  width: 140px;
  height: 300px;
  background: #C29B72;
  border: 4px solid #FFF;
  border-radius: 8px;
}

/* Wickets */
.wickets {
  position: absolute;
  display: flex;
  gap: 6px;
}
.batsman-wickets { bottom: 60px; }
.bowler-wickets { top: 60px; }
.stump {
  width: 8px;
  height: 40px;
  background: #FAEDCD;
  border-radius: 2px;
  box-shadow: 2px 2px 5px rgba(0,0,0,0.5);
}

/* Cricket Bat */
.cricket-bat {
  position: absolute;
  bottom: 80px;
  left: 50%;
  transform: translateX(-50%) rotate(-25deg);
  transform-origin: top center;
  transition: transform 0.15s ease-out;
  cursor: pointer;
  z-index: 10;
}
.bat-handle {
  width: 14px;
  height: 45px;
  background: repeating-linear-gradient(0deg, #E63946, #E63946 4px, #FFF 4px, #FFF 8px);
  border-radius: 6px 6px 0 0;
  margin: 0 auto;
}
.bat-blade {
  width: 32px;
  height: 110px;
  background: linear-gradient(90deg, #D4A373 0%, #CCD5AE 50%, #BC6C25 100%);
  border-radius: 4px 4px 16px 16px;
  border: 2px solid #8B5E3C;
}

/* Red Leather Cricket Ball */
.cricket-ball {
  position: absolute;
  top: 75px;
  left: 50%;
  transform: translateX(-50%);
  width: 28px;
  height: 28px;
  background: radial-gradient(circle at 30% 30%, #FF4D4D, #990000);
  border-radius: 50%;
  box-shadow: 0 4px 10px rgba(0,0,0,0.6);
  z-index: 9;
}
.ball-seam {
  position: absolute;
  top: 50%;
  left: 0;
  width: 100%;
  height: 2px;
  background: #FFFFFF;
  transform: translateY(-50%) rotate(45deg);
  opacity: 0.8;
}

/* Impact Flash */
.impact-flash {
  position: absolute;
  bottom: 120px;
  font-size: 2.5rem;
  font-weight: 900;
  color: #FACC15;
  text-shadow: 0 0 20px #EAB308;
  opacity: 0;
  transform: scale(0.5);
  transition: all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
  pointer-events: none;
  z-index: 20;
}

/* Controls Bar */
.controls-bar {
  padding: 24px 30px;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}

.control-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.control-group label { font-size: 0.8rem; font-weight: 700; color: #94A3B8; }
select, input[type="range"] {
  background: #0F172A;
  color: #FFF;
  border: 1px solid rgba(255,255,255,0.15);
  padding: 10px 16px;
  border-radius: 10px;
  font-family: inherit;
  font-size: 0.95rem;
  outline: none;
}

.action-buttons { display: flex; gap: 12px; }
.btn-hit {
  background: linear-gradient(135deg, #10B981 0%, #059669 100%);
  color: white;
  border: none;
  padding: 14px 28px;
  border-radius: 12px;
  font-weight: 800;
  font-size: 1rem;
  cursor: pointer;
  box-shadow: 0 10px 20px -5px rgba(16, 185, 129, 0.4);
  transition: all 0.2s ease;
}
.btn-hit:hover { transform: translateY(-2px); box-shadow: 0 15px 25px -5px rgba(16, 185, 129, 0.6); }

.btn-reset {
  background: rgba(255,255,255,0.1);
  color: white;
  border: 1px solid rgba(255,255,255,0.2);
  padding: 14px 20px;
  border-radius: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
}
.btn-reset:hover { background: rgba(255,255,255,0.2); }`
        },
        {
          path: "script.js",
          language: "javascript",
          content: `document.addEventListener("DOMContentLoaded", () => {
  const bat = document.getElementById("bat");
  const ball = document.getElementById("ball");
  const hitBtn = document.getElementById("hit-btn");
  const resetBtn = document.getElementById("reset-btn");
  const commentary = document.getElementById("commentary");
  const runsEl = document.getElementById("runs");
  const lastShotEl = document.getElementById("last-shot");
  const impact = document.getElementById("impact");
  const shotTypeSelect = document.getElementById("shot-type");
  const powerSlider = document.getElementById("power-slider");

  let totalRuns = 0;
  let isPlaying = false;

  hitBtn.addEventListener("click", () => {
    if (isPlaying) return;
    isPlaying = true;

    const shotType = shotTypeSelect.value;
    const power = parseInt(powerSlider.value, 10);

    commentary.textContent = "Bowler runs in... Ball delivered!";

    // 1. Ball delivers down the pitch
    ball.style.transition = "top 0.4s ease-in";
    ball.style.top = "260px";

    setTimeout(() => {
      // 2. Bat Swings
      bat.style.transform = "translateX(-50%) rotate(45deg) scale(1.1)";
      
      // 3. Impact Flash
      impact.style.opacity = "1";
      impact.style.transform = "scale(1.2)";

      // Calculate Shot Outcome
      let runsGained = 0;
      let distance = 0;
      let message = "";

      if (shotType === "six") {
        runsGained = 6;
        distance = Math.floor(95 + (power * 0.4));
        message = \`🚀 MASSIVE SIX! Ball cleared the stadium roof (\${distance}m)!\`;
      } else if (shotType === "four") {
        runsGained = 4;
        distance = Math.floor(65 + (power * 0.3));
        message = \`🔥 BEAUTIFUL COVER DRIVE! Raced to the boundary for 4!\`;
      } else if (shotType === "straight") {
        runsGained = 2;
        distance = Math.floor(40 + (power * 0.2));
        message = \`⚡ Clean Straight Drive down the ground for 2 runs (\${distance}m).\`;
      } else {
        runsGained = 1;
        distance = Math.floor(30 + (power * 0.2));
        message = \`🏏 Pull shot executed smoothly for a single (\${distance}m).\`;
      }

      totalRuns += runsGained;
      runsEl.textContent = totalRuns;
      lastShotEl.textContent = \`\${distance}m\`;
      commentary.textContent = message;

      // 4. Ball flies off bat
      ball.style.transition = "all 0.6s cubic-bezier(0.25, 1, 0.5, 1)";
      if (shotType === "six") {
        ball.style.top = "-100px";
        ball.style.transform = "translateX(-50%) scale(0.3)";
      } else {
        ball.style.top = "30px";
        ball.style.left = "80%";
      }

      setTimeout(() => {
        impact.style.opacity = "0";
      }, 500);

    }, 380);
  });

  resetBtn.addEventListener("click", () => {
    isPlaying = false;
    ball.style.transition = "none";
    ball.style.top = "75px";
    ball.style.left = "50%";
    ball.style.transform = "translateX(-50%) scale(1)";
    bat.style.transform = "translateX(-50%) rotate(-25deg) scale(1)";
    impact.style.opacity = "0";
    commentary.textContent = "Pitch reset! Choose shot & HIT BALL!";
  });
});`
        }
      ],
      model: "AutoGenesis Autonomous Cricket Engine"
    };
  }

  const isMovieApp = rawPrompt.toLowerCase().includes("movie") || rawPrompt.toLowerCase().includes("netflix") || rawPrompt.toLowerCase().includes("stream") || rawPrompt.toLowerCase().includes("cinema");

  if (isMovieApp) {
    return {
      projectName: "CineVerse",
      description: "A billion-dollar cinematic movie streaming platform inspired by modern entertainment services.",
      steps: [
        "Synthesize glassmorphism design system & typography",
        "Build TMDB video trailer slider & movie cards grid",
        "Construct custom video streaming player & modal overlays",
        "Assemble watchlist, categories, & search filters",
      ],
      files: [
        {
          path: "index.html",
          language: "html",
          content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CineVerse — Modern Movie Streaming Platform</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
</head>
<body>
  <!-- Floating Glass Navbar -->
  <nav class="navbar">
    <div class="nav-brand">
      <span class="logo-icon">🍿</span>
      <span class="brand-name">CINE<span class="highlight">VERSE</span></span>
    </div>
    <ul class="nav-links">
      <li><a href="#hero" class="active">Home</a></li>
      <li><a href="#trending">Trending</a></li>
      <li><a href="#top-rated">Top Rated</a></li>
      <li><a href="#categories">Categories</a></li>
      <li><a href="#watchlist">Watchlist (<span id="watchlist-count">0</span>)</a></li>
    </ul>
    <div class="nav-actions">
      <div class="search-box">
        <input type="text" id="search-input" placeholder="Search movies, actors, genres...">
        <span class="search-icon">🔍</span>
      </div>
      <button class="btn-profile" id="user-btn">
        <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80" alt="Avatar" class="avatar-img">
      </button>
    </div>
  </nav>

  <!-- Hero Slider -->
  <section class="hero" id="hero">
    <div class="hero-bg-overlay"></div>
    <div class="hero-[#backdrop]" id="hero-backdrop" style="background-image: url('https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1600&auto=format&fit=crop&q=80');"></div>
    
    <div class="hero-content">
      <div class="hero-badges">
        <span class="badge-tag glow-red">CINEVERSE ORIGINAL</span>
        <span class="badge-tag glass">4K ULTRA HD</span>
        <span class="badge-tag rating">★ 9.8</span>
      </div>
      <h1 class="hero-title" id="hero-title">Cyberpunk: Neon Horizon</h1>
      <p class="hero-overview" id="hero-overview">
        In a dystopian mega-city ruled by ruthless tech conglomerates, a rogue cybernetic operative uncovers a conspiracy that threatens humanity's final frontier.
      </p>
      <div class="hero-buttons">
        <button class="btn-primary" id="play-hero-btn">
          <span class="play-icon">▶</span> Play Now
        </button>
        <button class="btn-glass" id="info-hero-btn">
          <span>ℹ</span> More Info
        </button>
        <button class="btn-glass-circle" id="mute-btn" title="Toggle Audio">
          <span>🔊</span>
        </button>
      </div>
    </div>
  </section>

  <!-- Content Rows -->
  <main class="main-content">
    <!-- Trending Row -->
    <section class="movie-section" id="trending">
      <div class="section-header">
        <h2 class="section-title"><span class="accent-line"></span> Trending Today 🔥</h2>
        <span class="view-all">Explore All →</span>
      </div>
      <div class="movie-grid" id="trending-grid">
        <!-- Cards dynamically injected by script.js -->
      </div>
    </section>

    <!-- Top Rated Row -->
    <section class="movie-section" id="top-rated">
      <div class="section-header">
        <h2 class="section-title"><span class="accent-line"></span> Top Rated Blockbusters 🎬</h2>
        <span class="view-all">Explore All →</span>
      </div>
      <div class="movie-grid" id="top-rated-grid">
        <!-- Cards dynamically injected -->
      </div>
    </section>

    <!-- Categories Pills -->
    <section class="categories-section" id="categories">
      <h2 class="section-title"><span class="accent-line"></span> Browse by Genre</h2>
      <div class="category-pills">
        <button class="pill active" data-genre="all">All Genres</button>
        <button class="pill" data-genre="action">Action & Adventure</button>
        <button class="pill" data-genre="scifi">Sci-Fi & Cyberpunk</button>
        <button class="pill" data-genre="drama">Drama & Mystery</button>
        <button class="pill" data-genre="horror">Horror & Thriller</button>
        <button class="pill" data-genre="comedy">Comedy & Anime</button>
      </div>
    </section>

    <!-- Filtered Grid -->
    <section class="movie-section">
      <div class="movie-grid" id="category-grid">
        <!-- Filtered cards injected here -->
      </div>
    </section>
  </main>

  <!-- Custom Video Player Modal -->
  <div class="player-modal" id="player-modal">
    <div class="player-container">
      <button class="close-player" id="close-player-btn">✕</button>
      <video id="main-video" controls autoplay poster="https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1600&auto=format&fit=crop&q=80">
        <source src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4" type="video/mp4">
        Your browser does not support HTML5 video playback.
      </video>
    </div>
  </div>

  <!-- Movie Details Modal -->
  <div class="modal-overlay" id="details-modal">
    <div class="details-card">
      <button class="close-modal" id="close-details-btn">✕</button>
      <div class="details-backdrop" id="modal-backdrop"></div>
      <div class="details-body">
        <h2 id="modal-title">Movie Title</h2>
        <div class="modal-meta">
          <span class="match-score">98% Match</span>
          <span class="year">2026</span>
          <span class="badge-sm">HDR</span>
          <span class="runtime">2h 14m</span>
        </div>
        <p id="modal-overview">Detailed synopsis of the selected cinematic experience.</p>
        <div class="modal-actions">
          <button class="btn-primary" id="modal-play-btn">▶ Play</button>
          <button class="btn-glass" id="modal-watchlist-btn">+ Add to Watchlist</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Footer -->
  <footer class="footer">
    <div class="footer-content">
      <div class="footer-brand">
        <span class="logo-icon">🍿</span> CineVerse Streaming
        <p>A Next-Generation Billion-Dollar Cinematic Experience.</p>
      </div>
      <div class="footer-links">
        <div>
          <h4>Navigation</h4>
          <a href="#">Home</a>
          <a href="#">Movies</a>
          <a href="#">TV Series</a>
          <a href="#">Originals</a>
        </div>
        <div>
          <h4>Support</h4>
          <a href="#">Help Center</a>
          <a href="#">Supported Devices</a>
          <a href="#">Terms of Use</a>
          <a href="#">Privacy Policy</a>
        </div>
      </div>
    </div>
    <div class="footer-bottom">
      <p>© 2026 CineVerse Engine Inc. All rights reserved. Powered by TMDB & AutoGenesis.</p>
    </div>
  </footer>

  <script src="script.js"></script>
</body>
</html>`,
        },
        {
          path: "style.css",
          language: "css",
          content: `:root {
  --bg-dark: #0B0B0B;
  --bg-card: #141414;
  --bg-glass: rgba(20, 20, 20, 0.75);
  --accent-red: #E50914;
  --accent-glow: rgba(229, 9, 20, 0.4);
  --text-main: #FFFFFF;
  --text-muted: #A3A3A3;
  --border-glass: rgba(255, 255, 255, 0.1);
  --font: 'Inter', system-ui, sans-serif;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  background-color: var(--bg-dark);
  color: var(--text-main);
  font-family: var(--font);
  overflow-x: hidden;
  line-height: 1.5;
}

/* Glass Navbar */
.navbar {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 40px;
  background: linear-gradient(180deg, rgba(11,11,11,0.95) 0%, rgba(11,11,11,0.4) 80%, transparent 100%);
  backdrop-filter: blur(16px);
  z-index: 1000;
  border-bottom: 1px solid var(--border-glass);
}

.nav-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1.4rem;
  font-weight: 900;
  letter-spacing: -0.5px;
}

.highlight {
  color: var(--accent-red);
}

.nav-links {
  display: flex;
  list-style: none;
  gap: 28px;
}

.nav-links a {
  color: var(--text-muted);
  text-decoration: none;
  font-weight: 500;
  font-size: 0.95rem;
  transition: color 0.2s ease;
}

.nav-links a.active, .nav-links a:hover {
  color: var(--text-main);
}

.nav-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.search-box {
  position: relative;
}

.search-box input {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid var(--border-glass);
  padding: 8px 16px 8px 36px;
  border-radius: 20px;
  color: white;
  font-size: 0.85rem;
  outline: none;
  width: 220px;
  transition: all 0.3s ease;
}

.search-box input:focus {
  width: 280px;
  border-color: var(--accent-red);
  box-shadow: 0 0 12px var(--accent-glow);
}

.search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 0.8rem;
  opacity: 0.6;
}

.avatar-img {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 2px solid var(--accent-red);
  object-fit: cover;
  cursor: pointer;
}

/* Hero Banner */
.hero {
  position: relative;
  height: 85vh;
  width: 100%;
  display: flex;
  align-items: center;
  padding: 0 60px;
  overflow: hidden;
}

.hero-[#backdrop] {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-size: cover;
  background-position: center;
  filter: brightness(0.7);
  transition: background-image 0.6s ease-in-out;
}

.hero-bg-overlay {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 70% 30%, transparent 20%, #0B0B0B 90%),
              linear-gradient(0deg, #0B0B0B 0%, transparent 60%);
  z-index: 2;
}

.hero-content {
  position: relative;
  z-index: 10;
  max-width: 650px;
}

.hero-badges {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;
}

.badge-tag {
  padding: 4px 12px;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.5px;
}

.glow-red {
  background: var(--accent-red);
  color: white;
  box-shadow: 0 0 15px var(--accent-glow);
}

.glass {
  background: rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.rating {
  background: rgba(255, 193, 7, 0.2);
  color: #FFC107;
  border: 1px solid rgba(255, 193, 7, 0.4);
}

.hero-title {
  font-size: 3.8rem;
  font-weight: 900;
  line-height: 1.1;
  margin-bottom: 16px;
  text-shadow: 0 4px 20px rgba(0,0,0,0.8);
}

.hero-overview {
  font-size: 1.05rem;
  color: var(--text-muted);
  margin-bottom: 28px;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.hero-buttons {
  display: flex;
  gap: 16px;
  align-items: center;
}

.btn-primary {
  background: var(--accent-red);
  color: white;
  border: none;
  padding: 14px 32px;
  border-radius: 10px;
  font-weight: 700;
  font-size: 1rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.25s ease;
  box-shadow: 0 4px 20px var(--accent-glow);
}

.btn-primary:hover {
  transform: scale(1.04);
  background: #B80710;
}

.btn-glass {
  background: rgba(255, 255, 255, 0.12);
  color: white;
  border: 1px solid var(--border-glass);
  padding: 14px 28px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 1rem;
  cursor: pointer;
  backdrop-filter: blur(10px);
  transition: all 0.25s ease;
}

.btn-glass:hover {
  background: rgba(255, 255, 255, 0.25);
}

.btn-glass-circle {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid var(--border-glass);
  color: white;
  font-size: 1.2rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Movie Grids */
.main-content {
  padding: 40px 60px;
}

.movie-section {
  margin-bottom: 50px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.section-title {
  font-size: 1.5rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  gap: 10px;
}

.accent-line {
  width: 4px;
  height: 22px;
  background: var(--accent-red);
  border-radius: 2px;
}

.view-all {
  color: var(--accent-red);
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
}

.movie-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 24px;
}

.movie-card {
  position: relative;
  background: var(--bg-card);
  border-radius: 14px;
  overflow: hidden;
  cursor: pointer;
  border: 1px solid var(--border-glass);
  transition: all 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}

.movie-card:hover {
  transform: translateY(-8px) scale(1.03);
  border-color: var(--accent-red);
  box-shadow: 0 12px 30px rgba(0,0,0,0.8), 0 0 20px var(--accent-glow);
}

.movie-poster {
  width: 100%;
  height: 320px;
  object-fit: cover;
}

.movie-info {
  padding: 14px;
  background: linear-gradient(180deg, rgba(20,20,20,0.8) 0%, rgba(20,20,20,1) 100%);
}

.movie-title {
  font-size: 1rem;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 6px;
}

.movie-meta {
  display: flex;
  justify-content: space-between;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.rating-badge {
  color: #FFC107;
  font-weight: 700;
}

/* Category Pills */
.category-pills {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin: 20px 0 30px;
}

.pill {
  padding: 10px 22px;
  border-radius: 30px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--border-glass);
  color: var(--text-muted);
  font-weight: 600;
  cursor: pointer;
  transition: all 0.25s ease;
}

.pill.active, .pill:hover {
  background: var(--accent-red);
  color: white;
  border-color: var(--accent-red);
  box-shadow: 0 0 15px var(--accent-glow);
}

/* Player Modal */
.player-modal {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.95);
  z-index: 2000;
  display: none;
  align-items: center;
  justify-content: center;
}

.player-modal.active {
  display: flex;
}

.player-container {
  position: relative;
  width: 90vw;
  max-width: 1200px;
  aspect-ratio: 16/9;
}

.close-player {
  position: absolute;
  top: -40px;
  right: 0;
  background: none;
  border: none;
  color: white;
  font-size: 1.8rem;
  cursor: pointer;
}

#main-video {
  width: 100%;
  height: 100%;
  border-radius: 12px;
  box-shadow: 0 0 40px rgba(0,0,0,0.9);
}

/* Details Modal */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.8);
  backdrop-filter: blur(12px);
  z-index: 1500;
  display: none;
  align-items: center;
  justify-content: center;
}

.modal-overlay.active {
  display: flex;
}

.details-card {
  position: relative;
  width: 90vw;
  max-width: 700px;
  background: var(--bg-card);
  border-radius: 20px;
  overflow: hidden;
  border: 1px solid var(--border-glass);
}

.close-modal {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 10;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(0,0,0,0.6);
  border: none;
  color: white;
  font-size: 1.2rem;
  cursor: pointer;
}

.details-backdrop {
  height: 280px;
  background-size: cover;
  background-position: center;
}

.details-body {
  padding: 24px;
}

.modal-meta {
  display: flex;
  gap: 14px;
  font-size: 0.85rem;
  margin: 12px 0;
}

.match-score {
  color: #22C55E;
  font-weight: 700;
}

.modal-actions {
  display: flex;
  gap: 12px;
  margin-top: 20px;
}

/* Footer */
.footer {
  padding: 60px;
  background: #070707;
  border-top: 1px solid var(--border-glass);
}

.footer-content {
  display: flex;
  justify-content: space-between;
  margin-bottom: 40px;
}

.footer-links {
  display: flex;
  gap: 60px;
}

.footer-links div {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.footer-links a {
  color: var(--text-muted);
  text-decoration: none;
  font-size: 0.9rem;
}

.footer-bottom {
  text-align: center;
  color: var(--text-muted);
  font-size: 0.85rem;
}`,
        },
        {
          path: "script.js",
          language: "javascript",
          content: `// CineVerse Streaming Application Engine
const MOVIES_DATABASE = [
  {
    id: 101,
    title: "Cyberpunk: Neon Horizon",
    category: "scifi",
    rating: "9.8",
    year: "2026",
    poster: "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=500&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1600&auto=format&fit=crop&q=80",
    overview: "In a dystopian mega-city ruled by ruthless tech conglomerates, a rogue cybernetic operative uncovers a conspiracy that threatens humanity's final frontier."
  },
  {
    id: 102,
    title: "Apex Predator: Resurrection",
    category: "action",
    rating: "9.4",
    year: "2025",
    poster: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=500&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=1600&auto=format&fit=crop&q=80",
    overview: "An elite tactical squad is deployed into an uncharted jungle abyss to track down an ancient bio-engineered apex hunter."
  },
  {
    id: 103,
    title: "Shadows of Eldoria",
    category: "drama",
    rating: "9.6",
    year: "2026",
    poster: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=500&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1514539079130-25950c84af65?w=1600&auto=format&fit=crop&q=80",
    overview: "A mythical kingdom falls into darkness when a forgotten heir returns with dark arcane magic to reclaim his throne."
  },
  {
    id: 104,
    title: "Interstellar Abyss",
    category: "scifi",
    rating: "9.7",
    year: "2025",
    poster: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=500&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=1600&auto=format&fit=crop&q=80",
    overview: "Deep-space explorers navigate a supermassive singularity to discover an alternate universe thriving outside space and time."
  },
  {
    id: 105,
    title: "Nightmare at Blackwood Sanatorium",
    category: "horror",
    rating: "9.1",
    year: "2026",
    poster: "https://images.unsplash.com/photo-1509248961158-e54f6934749c?w=500&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1600&auto=format&fit=crop&q=80",
    overview: "A team of paranormal investigators uncovers sinister psychological experiments hidden beneath an abandoned asylum."
  },
  {
    id: 106,
    title: "The Velocity Protocol",
    category: "action",
    rating: "9.3",
    year: "2025",
    poster: "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=500&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1600&auto=format&fit=crop&q=80",
    overview: "High-octane underground street racing meets international espionage in a high-stakes heist across European capitals."
  }
];

let watchlist = [];

document.addEventListener("DOMContentLoaded", () => {
  renderGrids();
  setupEventListeners();
});

function renderGrids() {
  const trendingGrid = document.getElementById("trending-grid");
  const topRatedGrid = document.getElementById("top-rated-grid");
  const categoryGrid = document.getElementById("category-grid");

  if (trendingGrid) {
    trendingGrid.innerHTML = MOVIES_DATABASE.map(createMovieCard).join("");
  }
  if (topRatedGrid) {
    topRatedGrid.innerHTML = MOVIES_DATABASE.slice().reverse().map(createMovieCard).join("");
  }
  if (categoryGrid) {
    categoryGrid.innerHTML = MOVIES_DATABASE.map(createMovieCard).join("");
  }
}

function createMovieCard(movie) {
  return \`
    <div class="movie-card" onclick="openDetails(\${movie.id})">
      <img src="\${movie.poster}" alt="\${movie.title}" class="movie-poster" loading="lazy">
      <div class="movie-info">
        <h3 class="movie-title">\${movie.title}</h3>
        <div class="movie-meta">
          <span>\${movie.year}</span>
          <span class="rating-badge">★ \${movie.rating}</span>
        </div>
      </div>
    </div>
  \`;
}

function openDetails(movieId) {
  const movie = MOVIES_DATABASE.find(m => m.id === movieId);
  if (!movie) return;

  document.getElementById("modal-title").innerText = movie.title;
  document.getElementById("modal-overview").innerText = movie.overview;
  document.getElementById("modal-backdrop").style.backgroundImage = \`url('\${movie.backdrop}')\`;

  const detailsModal = document.getElementById("details-modal");
  detailsModal.classList.add("active");

  document.getElementById("modal-play-btn").onclick = () => {
    detailsModal.classList.remove("active");
    openPlayer();
  };
}

function openPlayer() {
  const playerModal = document.getElementById("player-modal");
  const video = document.getElementById("main-video");
  playerModal.classList.add("active");
  video.play();
}

function setupEventListeners() {
  // Hero Play Button
  const playHeroBtn = document.getElementById("play-hero-btn");
  if (playHeroBtn) {
    playHeroBtn.addEventListener("click", openPlayer);
  }

  // Close Player Button
  const closePlayerBtn = document.getElementById("close-player-btn");
  if (closePlayerBtn) {
    closePlayerBtn.addEventListener("click", () => {
      const playerModal = document.getElementById("player-modal");
      const video = document.getElementById("main-video");
      video.pause();
      playerModal.classList.remove("active");
    });
  }

  // Close Details Modal
  const closeDetailsBtn = document.getElementById("close-details-btn");
  if (closeDetailsBtn) {
    closeDetailsBtn.addEventListener("click", () => {
      document.getElementById("details-modal").classList.remove("active");
    });
  }

  // Search Filter
  const searchInput = document.getElementById("search-input");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      const term = e.target.value.toLowerCase();
      const filtered = MOVIES_DATABASE.filter(m => m.title.toLowerCase().includes(term) || m.overview.toLowerCase().includes(term));
      const categoryGrid = document.getElementById("category-grid");
      if (categoryGrid) {
        categoryGrid.innerHTML = filtered.map(createMovieCard).join("");
      }
    });
  }

  // Category Pills
  const pills = document.querySelectorAll(".pill");
  pills.forEach(pill => {
    pill.addEventListener("click", () => {
      pills.forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      const genre = pill.dataset.genre;
      const categoryGrid = document.getElementById("category-grid");
      if (categoryGrid) {
        if (genre === "all") {
          categoryGrid.innerHTML = MOVIES_DATABASE.map(createMovieCard).join("");
        } else {
          const filtered = MOVIES_DATABASE.filter(m => m.category === genre);
          categoryGrid.innerHTML = filtered.map(createMovieCard).join("");
        }
      }
    });
  });
}`,
        },
      ],
      model: "AutoGenesis Autonomous Engine",
    };
  }

  const isFoodOrChicken =
    rawPrompt.toLowerCase().includes("chicken") ||
    rawPrompt.toLowerCase().includes("food") ||
    rawPrompt.toLowerCase().includes("restaurant") ||
    rawPrompt.toLowerCase().includes("order") ||
    rawPrompt.toLowerCase().includes("delivery") ||
    rawPrompt.toLowerCase().includes("meat") ||
    rawPrompt.toLowerCase().includes("poultry") ||
    rawPrompt.toLowerCase().includes("kitchen");

  if (isFoodOrChicken) {
    return {
      projectName: "CrispyCluck-Express",
      description: "A premium online chicken ordering and delivery platform featuring real-time cart, fresh cuts catalog, and checkout tracking.",
      steps: [
        "Synthesize farm-to-table product catalog & pricing architecture",
        "Construct responsive navigation, search filters & cart drawer",
        "Implement cart state management, checkout modal & live order simulator",
        "Apply dark amber culinary styling & interactive glassmorphism UI",
      ],
      files: [
        {
          path: "index.html",
          language: "html",
          content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CrispyCluck — Farm-Fresh & Gourmet Chicken Delivered in 30 Mins</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
</head>
<body>
  <!-- Header Navbar -->
  <header class="navbar">
    <div class="nav-container">
      <div class="nav-brand">
        <span class="brand-icon">🍗</span>
        <span class="brand-name">Crispy<span class="highlight">Cluck</span></span>
        <span class="delivery-badge">⚡ 30-min express</span>
      </div>
      <div class="search-bar">
        <input type="text" id="search-input" placeholder="Search fresh cuts, crispy buckets, wings...">
        <span class="search-icon">🔍</span>
      </div>
      <div class="nav-actions">
        <button class="cart-btn" id="cart-btn">
          <span class="cart-icon">🛒</span>
          <span class="cart-text">Cart</span>
          <span class="cart-count" id="cart-count">0</span>
        </button>
      </div>
    </div>
  </header>

  <!-- Hero Section -->
  <section class="hero-section">
    <div class="hero-overlay"></div>
    <div class="hero-content">
      <div class="hero-tags">
        <span class="tag-pill">🌱 100% Antibiotic & Hormone Free</span>
        <span class="tag-pill">❄️ 0°C Cold-Chain Sealed</span>
        <span class="tag-pill">★ 4.9 (14,200+ Reviews)</span>
      </div>
      <h1 class="hero-title">Farm-Fresh Cuts & <span class="highlight-text">Crispy Gourmet</span> Chicken</h1>
      <p class="hero-subtitle">
        Hygienically cleaned, temperature-controlled, and delivered directly from farm to your kitchen in 30 minutes.
      </p>
      <div class="hero-cta-group">
        <a href="#menu-section" class="btn-primary">Order Now 🔥</a>
        <a href="#why-us" class="btn-secondary">Why CrispyCluck?</a>
      </div>
    </div>
  </section>

  <!-- Category Filter Pills -->
  <section class="categories-section" id="menu-section">
    <div class="section-container">
      <div class="category-pills">
        <button class="cat-pill active" data-cat="all">All Items</button>
        <button class="cat-pill" data-cat="fresh">Raw & Fresh Cuts</button>
        <button class="cat-pill" data-cat="fried">Crispy Fried</button>
        <button class="cat-pill" data-cat="wings">Wings & Tenders</button>
        <button class="cat-pill" data-cat="combos">Family Feasts</button>
      </div>
    </div>
  </section>

  <!-- Products Grid -->
  <section class="products-section">
    <div class="section-container">
      <div class="section-heading">
        <h2>🔥 Popular Selections</h2>
        <p>Freshly prepped daily by master butchers and culinary chefs.</p>
      </div>
      <div class="products-grid" id="products-grid">
        <!-- Injected via JavaScript -->
      </div>
    </div>
  </section>

  <!-- Why Choose Us -->
  <section class="features-section" id="why-us">
    <div class="section-container">
      <div class="section-heading">
        <h2>The CrispyCluck Promise</h2>
        <p>Setting the standard in fresh poultry and fast delivery.</p>
      </div>
      <div class="features-grid">
        <div class="feature-card">
          <div class="feature-icon">🌿</div>
          <h3>100% Antibiotic Free</h3>
          <p>Raised naturally on certified grain feed without chemical accelerants or growth hormones.</p>
        </div>
        <div class="feature-card">
          <div class="feature-icon">❄️</div>
          <h3>Chilled at 0° to 4°C</h3>
          <p>Sealed in vacuum-packed nitrogen trays preserving natural juices and peak tenderness.</p>
        </div>
        <div class="feature-card">
          <div class="feature-icon">⚡</div>
          <h3>30-Min Fast Dispatch</h3>
          <p>Thermal insulated delivery bags ensure your orders arrive searing hot or chilled cold.</p>
        </div>
      </div>
    </div>
  </section>

  <!-- Cart Drawer -->
  <div class="cart-backdrop" id="cart-backdrop"></div>
  <aside class="cart-drawer" id="cart-drawer">
    <div class="cart-header">
      <h3>Your Order (<span id="drawer-count">0</span>)</h3>
      <button class="close-drawer" id="close-drawer">✕</button>
    </div>
    <div class="cart-items" id="cart-items">
      <div class="empty-cart-msg">Your basket is empty. Add some delicious chicken!</div>
    </div>
    <div class="cart-footer">
      <div class="cart-summary-row">
        <span>Subtotal</span>
        <span id="cart-subtotal">$0.00</span>
      </div>
      <div class="cart-summary-row">
        <span>Delivery Fee</span>
        <span id="cart-delivery">$2.99</span>
      </div>
      <div class="cart-summary-row total-row">
        <span>Total</span>
        <span id="cart-total">$0.00</span>
      </div>
      <button class="btn-checkout" id="checkout-btn">Proceed to Checkout →</button>
    </div>
  </aside>

  <!-- Checkout Modal -->
  <div class="modal-backdrop" id="checkout-modal">
    <div class="modal-content">
      <div class="modal-header">
        <h3>Complete Your Order</h3>
        <button class="close-modal" id="close-modal">✕</button>
      </div>
      <form id="order-form" class="order-form">
        <div class="form-group">
          <label>Full Name</label>
          <input type="text" id="cust-name" required placeholder="Alex Johnson">
        </div>
        <div class="form-group">
          <label>Phone Number</label>
          <input type="tel" id="cust-phone" required placeholder="+1 (555) 234-5678">
        </div>
        <div class="form-group">
          <label>Delivery Address</label>
          <textarea id="cust-address" required placeholder="Street address, apartment, or suite number"></textarea>
        </div>
        <div class="form-group">
          <label>Payment Method</label>
          <select id="cust-pay">
            <option value="cod">Cash on Delivery</option>
            <option value="card">Credit / Debit Card</option>
            <option value="applepay">Apple Pay / Google Pay</option>
          </select>
        </div>
        <button type="submit" class="btn-primary btn-submit">Place Order & Dispatch 🚀</button>
      </form>
      <div id="order-success" class="order-success hidden">
        <div class="success-icon">🎉</div>
        <h3>Order Placed Successfully!</h3>
        <p>Order ID: <strong id="order-id">#CC-84920</strong></p>
        <p>Estimated Delivery: <strong class="text-accent">24 mins</strong></p>
        <div class="delivery-progress">
          <div class="progress-step active">✓ Confirmed</div>
          <div class="progress-step active">👨‍🍳 Prepping</div>
          <div class="progress-step active">🛵 On the way</div>
        </div>
        <button class="btn-secondary mt-4" id="continue-shopping">Order More</button>
      </div>
    </div>
  </div>

  <footer class="footer">
    <p>© 2026 CrispyCluck Inc. Powered by AutoGenesis Operating System.</p>
  </footer>

  <script src="script.js"></script>
</body>
</html>`,
        },
        {
          path: "style.css",
          language: "css",
          content: `:root {
  --bg-dark: #0A0E17;
  --bg-card: #121826;
  --bg-card-hover: #1A2236;
  --accent: #F97316;
  --accent-hover: #EA580C;
  --accent-amber: #FBBF24;
  --text-main: #F8FAFC;
  --text-muted: #94A3B8;
  --border: rgba(255, 255, 255, 0.08);
  --font: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
}

* { box-sizing: border-box; margin: 0; padding: 0; }
body { background-color: var(--bg-dark); color: var(--text-main); font-family: var(--font); line-height: 1.5; overflow-x: hidden; }

/* Navbar */
.navbar { position: sticky; top: 0; background: rgba(10, 14, 23, 0.85); backdrop-filter: blur(16px); border-bottom: 1px solid var(--border); z-index: 100; padding: 14px 0; }
.nav-container { max-width: 1200px; margin: 0 auto; padding: 0 20px; display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.nav-brand { display: flex; align-items: center; gap: 8px; font-size: 1.4rem; font-weight: 800; }
.brand-icon { font-size: 1.6rem; }
.highlight { color: var(--accent); }
.delivery-badge { background: rgba(249, 115, 22, 0.15); color: var(--accent); font-size: 0.75rem; font-weight: 700; padding: 4px 10px; border-radius: 20px; border: 1px solid rgba(249, 115, 22, 0.3); }

.search-bar { flex: 1; max-width: 450px; position: relative; }
.search-bar input { width: 100%; background: var(--bg-card); border: 1px solid var(--border); color: var(--text-main); padding: 10px 16px 10px 40px; border-radius: 12px; font-size: 0.9rem; outline: none; transition: border-color 0.2s; }
.search-bar input:focus { border-color: var(--accent); }
.search-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); font-size: 0.9rem; opacity: 0.6; }

.cart-btn { background: var(--accent); color: white; border: none; padding: 10px 18px; border-radius: 12px; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 8px; transition: all 0.2s; }
.cart-btn:hover { background: var(--accent-hover); transform: translateY(-1px); }
.cart-count { background: white; color: var(--accent); font-size: 0.75rem; font-weight: 800; border-radius: 10px; padding: 2px 7px; }

/* Hero */
.hero-section { position: relative; padding: 80px 20px 60px; text-align: center; background: radial-gradient(circle at center, rgba(249, 115, 22, 0.15) 0%, transparent 70%); }
.hero-content { max-width: 850px; margin: 0 auto; }
.hero-tags { display: flex; justify-content: center; flex-wrap: wrap; gap: 10px; margin-bottom: 24px; }
.tag-pill { background: var(--bg-card); border: 1px solid var(--border); padding: 6px 14px; border-radius: 20px; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); }
.hero-title { font-size: 3.4rem; font-weight: 900; line-height: 1.15; margin-bottom: 18px; }
.highlight-text { color: var(--accent); text-decoration: underline wavy var(--accent-amber) 4px; }
.hero-subtitle { font-size: 1.15rem; color: var(--text-muted); margin-bottom: 32px; }
.hero-cta-group { display: flex; justify-content: center; gap: 16px; }

.btn-primary { background: var(--accent); color: white; padding: 14px 28px; border-radius: 12px; font-weight: 700; text-decoration: none; display: inline-block; cursor: pointer; border: none; transition: all 0.2s; }
.btn-primary:hover { background: var(--accent-hover); transform: translateY(-2px); box-shadow: 0 8px 24px rgba(249, 115, 22, 0.35); }
.btn-secondary { background: var(--bg-card); color: var(--text-main); border: 1px solid var(--border); padding: 14px 28px; border-radius: 12px; font-weight: 700; text-decoration: none; display: inline-block; cursor: pointer; transition: all 0.2s; }
.btn-secondary:hover { background: var(--bg-card-hover); }

/* Categories */
.section-container { max-width: 1200px; margin: 0 auto; padding: 40px 20px; }
.category-pills { display: flex; justify-content: center; flex-wrap: wrap; gap: 12px; }
.cat-pill { background: var(--bg-card); border: 1px solid var(--border); color: var(--text-muted); padding: 10px 22px; border-radius: 30px; font-size: 0.95rem; font-weight: 600; cursor: pointer; transition: all 0.2s; }
.cat-pill.active, .cat-pill:hover { background: var(--accent); color: white; border-color: var(--accent); }

/* Products Grid */
.section-heading { margin-bottom: 30px; }
.section-heading h2 { font-size: 2rem; font-weight: 800; }
.section-heading p { color: var(--text-muted); }
.products-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 24px; }
.product-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: 18px; overflow: hidden; transition: all 0.3s ease; display: flex; flex-direction: column; }
.product-card:hover { transform: translateY(-5px); border-color: rgba(249, 115, 22, 0.4); box-shadow: 0 12px 32px rgba(0, 0, 0, 0.4); }
.product-image-box { position: relative; height: 200px; overflow: hidden; }
.product-image-box img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.4s ease; }
.product-card:hover .product-image-box img { transform: scale(1.06); }
.product-badge { position: absolute; top: 12px; left: 12px; background: rgba(10, 14, 23, 0.85); backdrop-filter: blur(8px); color: var(--accent-amber); font-size: 0.75rem; font-weight: 800; padding: 4px 10px; border-radius: 8px; border: 1px solid rgba(251, 191, 36, 0.3); }

.product-body { padding: 20px; flex: 1; display: flex; flex-direction: column; }
.product-title { font-size: 1.25rem; font-weight: 700; margin-bottom: 6px; }
.product-desc { font-size: 0.85rem; color: var(--text-muted); margin-bottom: 16px; flex: 1; }
.product-meta { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border); padding-top: 14px; }
.product-price { font-size: 1.35rem; font-weight: 800; }
.add-cart-btn { background: var(--bg-card-hover); border: 1px solid var(--border); color: var(--text-main); padding: 8px 16px; border-radius: 10px; font-weight: 700; cursor: pointer; transition: all 0.2s; }
.add-cart-btn:hover { background: var(--accent); color: white; border-color: var(--accent); }

/* Features */
.features-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 24px; }
.feature-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; padding: 28px; text-align: center; }
.feature-icon { font-size: 2.2rem; margin-bottom: 14px; }
.feature-card h3 { margin-bottom: 8px; font-size: 1.2rem; }
.feature-card p { color: var(--text-muted); font-size: 0.9rem; }

/* Cart Drawer */
.cart-backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.65); backdrop-filter: blur(4px); z-index: 200; display: none; }
.cart-backdrop.active { display: block; }
.cart-drawer { position: fixed; top: 0; right: -450px; width: 420px; max-width: 90vw; height: 100vh; background: var(--bg-card); border-left: 1px solid var(--border); z-index: 210; display: flex; flex-direction: column; transition: right 0.35s cubic-bezier(0.16, 1, 0.3, 1); }
.cart-drawer.active { right: 0; }
.cart-header { padding: 20px; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; }
.close-drawer, .close-modal { background: none; border: none; color: var(--text-muted); font-size: 1.2rem; cursor: pointer; }
.cart-items { flex: 1; overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
.empty-cart-msg { text-align: center; color: var(--text-muted); margin-top: 60px; }
.cart-item { display: flex; align-items: center; gap: 12px; padding: 12px; background: var(--bg-dark); border: 1px solid var(--border); border-radius: 12px; }
.cart-item-info { flex: 1; }
.cart-item-title { font-weight: 700; font-size: 0.95rem; }
.cart-item-price { color: var(--accent); font-size: 0.85rem; }
.qty-controls { display: flex; align-items: center; gap: 8px; }
.qty-btn { background: var(--bg-card); border: 1px solid var(--border); color: var(--text-main); width: 26px; height: 26px; border-radius: 6px; cursor: pointer; }
.cart-footer { padding: 20px; border-top: 1px solid var(--border); background: var(--bg-dark); }
.cart-summary-row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 0.9rem; color: var(--text-muted); }
.total-row { font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border); }
.btn-checkout { width: 100%; background: var(--accent); color: white; border: none; padding: 14px; border-radius: 12px; font-weight: 700; font-size: 1rem; margin-top: 16px; cursor: pointer; }

/* Modal */
.modal-backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.7); backdrop-filter: blur(8px); z-index: 300; display: none; align-items: center; justify-content: center; padding: 20px; }
.modal-backdrop.active { display: flex; }
.modal-content { background: var(--bg-card); border: 1px solid var(--border); border-radius: 20px; width: 100%; max-width: 480px; padding: 28px; }
.modal-header { display: flex; justify-content: space-between; margin-bottom: 20px; }
.order-form .form-group { margin-bottom: 16px; }
.form-group label { display: block; font-size: 0.85rem; font-weight: 600; margin-bottom: 6px; color: var(--text-muted); }
.form-group input, .form-group textarea, .form-group select { width: 100%; background: var(--bg-dark); border: 1px solid var(--border); color: var(--text-main); padding: 10px 14px; border-radius: 10px; outline: none; }
.btn-submit { width: 100%; margin-top: 10px; }
.order-success { text-align: center; padding: 20px 0; }
.order-success.hidden { display: none; }
.success-icon { font-size: 3rem; margin-bottom: 12px; }
.text-accent { color: var(--accent); }
.delivery-progress { display: flex; justify-content: space-around; margin: 20px 0; padding: 12px; background: var(--bg-dark); border-radius: 12px; font-size: 0.85rem; font-weight: 700; color: var(--accent-amber); }
.footer { text-align: center; padding: 40px; border-top: 1px solid var(--border); color: var(--text-muted); font-size: 0.9rem; }`,
        },
        {
          path: "script.js",
          language: "javascript",
          content: `const CHICKEN_ITEMS = [
  { id: 1, category: "fresh", name: "Farm-Fresh Whole Bird (Curry Cut)", desc: "Tender, antibiotic-free whole chicken cut into 14-16 succulent pieces.", price: 11.99, badge: "100% FRESH", image: "https://images.unsplash.com/photo-1587593810167-a84920ea0781?w=800&auto=format&fit=crop&q=80" },
  { id: 2, category: "fried", name: "Golden Crispy Fried Bucket (8 pcs)", desc: "Pressure-fried with 11 secret herbs and spices. Juicy inside with unmatched crunch.", price: 18.99, badge: "BESTSELLER 🔥", image: "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=800&auto=format&fit=crop&q=80" },
  { id: 3, category: "wings", name: "Smoky BBQ Glazed Wings (12 pcs)", desc: "Caramelized hickory BBQ glaze over tender jumbo chicken wings.", price: 14.50, badge: "CHEF PICK", image: "https://images.unsplash.com/photo-1527477378377-f38b25114e9f?w=800&auto=format&fit=crop&q=80" },
  { id: 4, category: "fresh", name: "Premium Skinless Breast Fillets", desc: "Lean, high-protein chicken breast cut into tender steaks. Vacuum packed.", price: 9.99, badge: "FITNESS CHOICE", image: "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=800&auto=format&fit=crop&q=80" },
  { id: 5, category: "fried", name: "Fiery Peri-Peri Chicken Burger Meal", desc: "Crispy fried breast topped with spicy peri-peri aioli and seasoned fries.", price: 12.99, badge: "NEW", image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&auto=format&fit=crop&q=80" },
  { id: 6, category: "combos", name: "Family Mega Feast Combo", desc: "12 pcs crispy fried chicken, 6 fiery wings, 2 large fries, 3 dips & 2L drink.", price: 29.99, badge: "VALUE PACK", image: "https://images.unsplash.com/photo-1513639776629-7b61b0ac49cb?w=800&auto=format&fit=crop&q=80" }
];

let cart = [];

document.addEventListener("DOMContentLoaded", () => {
  renderProducts(CHICKEN_ITEMS);
  setupListeners();
});

function renderProducts(items) {
  const grid = document.getElementById("products-grid");
  if (!grid) return;
  grid.innerHTML = items.map(item => \`
    <div class="product-card" data-id="\${item.id}">
      <div class="product-image-box">
        <img src="\${item.image}" alt="\${item.name}" loading="lazy">
        <span class="product-badge">\${item.badge}</span>
      </div>
      <div class="product-body">
        <h3 class="product-title">\${item.name}</h3>
        <p class="product-desc">\${item.desc}</p>
        <div class="product-meta">
          <span class="product-price">$\${item.price.toFixed(2)}</span>
          <button class="add-cart-btn" onclick="addToCart(\${item.id})">+ Add to Cart</button>
        </div>
      </div>
    </div>
  \`).join("");
}

window.addToCart = function(id) {
  const item = CHICKEN_ITEMS.find(i => i.id === id);
  if (!item) return;
  const existing = cart.find(i => i.id === id);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ ...item, qty: 1 });
  }
  updateCartUI();
  openCartDrawer();
};

window.changeQty = function(id, delta) {
  const item = cart.find(i => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
  updateCartUI();
};

function updateCartUI() {
  const totalCount = cart.reduce((acc, item) => acc + item.qty, 0);
  const subtotal = cart.reduce((acc, item) => acc + (item.price * item.qty), 0);
  const delivery = subtotal > 25 || subtotal === 0 ? 0.00 : 2.99;
  const total = subtotal + delivery;

  document.getElementById("cart-count").innerText = totalCount;
  document.getElementById("drawer-count").innerText = totalCount;
  document.getElementById("cart-subtotal").innerText = "$" + subtotal.toFixed(2);
  document.getElementById("cart-delivery").innerText = delivery === 0 ? "FREE" : "$" + delivery.toFixed(2);
  document.getElementById("cart-total").innerText = "$" + total.toFixed(2);

  const itemsContainer = document.getElementById("cart-items");
  if (cart.length === 0) {
    itemsContainer.innerHTML = '<div class="empty-cart-msg">Your basket is empty. Add some delicious chicken!</div>';
  } else {
    itemsContainer.innerHTML = cart.map(item => \`
      <div class="cart-item">
        <div class="cart-item-info">
          <div class="cart-item-title">\${item.name}</div>
          <div class="cart-item-price">$\${item.price.toFixed(2)} ea</div>
        </div>
        <div class="qty-controls">
          <button class="qty-btn" onclick="changeQty(\${item.id}, -1)">-</button>
          <span>\${item.qty}</span>
          <button class="qty-btn" onclick="changeQty(\${item.id}, 1)">+</button>
        </div>
      </div>
    \`).join("");
  }
}

function openCartDrawer() {
  document.getElementById("cart-drawer").classList.add("active");
  document.getElementById("cart-backdrop").classList.add("active");
}

function closeCartDrawer() {
  document.getElementById("cart-drawer").classList.remove("active");
  document.getElementById("cart-backdrop").classList.remove("active");
}

function setupListeners() {
  document.getElementById("cart-btn").onclick = openCartDrawer;
  document.getElementById("close-drawer").onclick = closeCartDrawer;
  document.getElementById("cart-backdrop").onclick = closeCartDrawer;

  const searchInput = document.getElementById("search-input");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      const q = e.target.value.toLowerCase();
      const filtered = CHICKEN_ITEMS.filter(i => 
        i.name.toLowerCase().includes(q) || i.desc.toLowerCase().includes(q)
      );
      renderProducts(filtered);
    });
  }

  const pills = document.querySelectorAll(".cat-pill");
  pills.forEach(pill => {
    pill.addEventListener("click", () => {
      pills.forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      const cat = pill.dataset.cat;
      if (cat === "all") renderProducts(CHICKEN_ITEMS);
      else renderProducts(CHICKEN_ITEMS.filter(i => i.category === cat));
    });
  });

  const checkoutBtn = document.getElementById("checkout-btn");
  const checkoutModal = document.getElementById("checkout-modal");
  const closeModal = document.getElementById("close-modal");
  const orderForm = document.getElementById("order-form");
  const orderSuccess = document.getElementById("order-success");

  checkoutBtn.onclick = () => {
    if (cart.length === 0) {
      alert("Please add items to your cart before proceeding!");
      return;
    }
    closeCartDrawer();
    checkoutModal.classList.add("active");
  };

  closeModal.onclick = () => { checkoutModal.classList.remove("active"); };

  orderForm.onsubmit = (e) => {
    e.preventDefault();
    orderForm.classList.add("hidden");
    orderSuccess.classList.remove("hidden");
    document.getElementById("order-id").innerText = "#CC-" + Math.floor(10000 + Math.random() * 90000);
    cart = [];
    updateCartUI();
  };

  document.getElementById("continue-shopping").onclick = () => {
    checkoutModal.classList.remove("active");
    orderForm.classList.remove("hidden");
    orderSuccess.classList.add("hidden");
  };
}`,
        },
      ],
      model: "AutoGenesis Autonomous Food Engine",
    };
  }

  // Dynamic full-stack SaaS & Application Fallback
  return {
    projectName: "GenesisPlatform",
    description: `Production web platform for: ${rawPrompt}`,
    steps: [
      "Synthesize responsive modern design token system",
      "Construct high-conversion hero, feature matrix & interactive playground",
      "Implement client-side state management & live feedback modal",
    ],
    files: [
      {
        path: "index.html",
        language: "html",
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${rawPrompt.slice(0, 45)} — Powered by AutoGenesis</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
</head>
<body>
  <nav class="nav">
    <div class="nav-brand">✨ <span>AutoGenesis</span></div>
    <div class="nav-links">
      <a href="#features">Features</a>
      <a href="#demo">Live Demo</a>
      <a href="#pricing">Pricing</a>
    </div>
    <button class="btn-primary" onclick="alert('Welcome to your application!')">Launch App</button>
  </nav>

  <header class="hero">
    <div class="hero-badge">Next-Generation Platform</div>
    <h1>${rawPrompt}</h1>
    <p class="hero-sub">Autonomous application synthesized and built to production standards.</p>
    <div class="cta-row">
      <a href="#demo" class="btn-primary">Try Live Demo →</a>
      <a href="#features" class="btn-secondary">Explore Features</a>
    </div>
  </header>

  <section class="section" id="features">
    <h2>Powerful Capabilities</h2>
    <div class="grid">
      <div class="card">
        <div class="card-icon">⚡</div>
        <h3>Lightning Fast</h3>
        <p>Instant state updates, client-side caching, and blazing-fast interaction speeds.</p>
      </div>
      <div class="card">
        <div class="card-icon">🛡️</div>
        <h3>Enterprise Grade</h3>
        <p>Built-in security hardening, validated data flow, and resilient architecture.</p>
      </div>
      <div class="card">
        <div class="card-icon">🎨</div>
        <h3>Modern UI Tokens</h3>
        <p>Rich dark mode palette, smooth micro-animations, and responsive layouts.</p>
      </div>
    </div>
  </section>

  <section class="section demo-section" id="demo">
    <h2>Interactive Playground</h2>
    <div class="demo-box">
      <p>Type below to test live real-time synthesis:</p>
      <input type="text" id="demo-input" placeholder="Type a message or command...">
      <button class="btn-primary" id="demo-submit">Submit</button>
      <div id="demo-output" class="demo-output">Ready for input...</div>
    </div>
  </section>

  <footer class="footer">
    <p>© 2026 AutoGenesis OS. Synthesized for modern web standards.</p>
  </footer>
  <script src="script.js"></script>
</body>
</html>`,
      },
      {
        path: "style.css",
        language: "css",
        content: `* { box-sizing: border-box; margin: 0; padding: 0; }
body { background: #0B0F19; color: #F8FAFC; font-family: 'Inter', sans-serif; line-height: 1.6; }
.nav { display: flex; justify-content: space-between; align-items: center; padding: 18px 40px; background: rgba(11,15,25,0.8); backdrop-filter: blur(12px); border-bottom: 1px solid rgba(255,255,255,0.08); position: sticky; top: 0; z-index: 50; }
.nav-brand { font-size: 1.25rem; font-weight: 800; color: #6366F1; }
.nav-links { display: flex; gap: 24px; }
.nav-links a { color: #94A3B8; text-decoration: none; font-weight: 500; }
.hero { text-align: center; padding: 100px 20px 60px; max-width: 900px; margin: 0 auto; }
.hero-badge { display: inline-block; background: rgba(99,102,241,0.15); color: #818CF8; border: 1px solid rgba(99,102,241,0.3); padding: 6px 16px; border-radius: 20px; font-size: 0.8rem; font-weight: 700; margin-bottom: 20px; }
.hero h1 { font-size: 3rem; font-weight: 900; line-height: 1.2; margin-bottom: 16px; }
.hero-sub { font-size: 1.15rem; color: #94A3B8; margin-bottom: 32px; }
.cta-row { display: flex; justify-content: center; gap: 16px; }
.btn-primary { background: #6366F1; color: white; border: none; padding: 12px 28px; border-radius: 10px; font-weight: 700; cursor: pointer; text-decoration: none; display: inline-block; }
.btn-primary:hover { background: #4F46E5; }
.btn-secondary { background: #1E293B; color: white; border: 1px solid rgba(255,255,255,0.1); padding: 12px 28px; border-radius: 10px; font-weight: 700; text-decoration: none; display: inline-block; }
.section { max-width: 1100px; margin: 60px auto; padding: 0 20px; text-align: center; }
.section h2 { font-size: 2.2rem; font-weight: 800; margin-bottom: 36px; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 24px; }
.card { background: #131B2E; border: 1px solid rgba(255,255,255,0.08); border-radius: 16px; padding: 32px; text-align: left; }
.card-icon { font-size: 2rem; margin-bottom: 12px; }
.card h3 { font-size: 1.2rem; margin-bottom: 8px; }
.card p { color: #94A3B8; font-size: 0.95rem; }
.demo-box { max-width: 600px; margin: 0 auto; background: #131B2E; border: 1px solid rgba(255,255,255,0.08); border-radius: 16px; padding: 30px; }
.demo-box input { width: 100%; background: #0B0F19; border: 1px solid rgba(255,255,255,0.15); color: white; padding: 12px; border-radius: 8px; margin: 12px 0; outline: none; }
.demo-output { margin-top: 16px; padding: 14px; background: #0B0F19; border-radius: 8px; font-family: monospace; color: #10B981; }
.footer { text-align: center; padding: 40px; color: #64748B; border-top: 1px solid rgba(255,255,255,0.06); margin-top: 80px; }`,
      },
      {
        path: "script.js",
        language: "javascript",
        content: `document.addEventListener("DOMContentLoaded", () => {
  const input = document.getElementById("demo-input");
  const submit = document.getElementById("demo-submit");
  const output = document.getElementById("demo-output");

  if (submit && input && output) {
    submit.addEventListener("click", () => {
      const val = input.value.trim();
      if (!val) {
        output.textContent = "Please enter something to process.";
        output.style.color = "#EF4444";
        return;
      }
      output.style.color = "#10B981";
      output.textContent = "Processing: " + val + "... Done! Application running smoothly.";
      input.value = "";
    });
  }
});`,
      },
    ],
    model: "AutoGenesis Autonomous Engine",
  };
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

  const modelsToTry = aiModels.getModelCandidates();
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
  generateAutonomousFallback,
  extractProjectPayloadRobustly,
  chatWithAI,
  validatePrompt,
  validPlanningDocuments,
  MAX_PROMPT_LENGTH,
};
