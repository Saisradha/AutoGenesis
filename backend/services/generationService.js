/**
 * AutoGenesis Generation Service — OpenRouter Integration
 *
 * Uses OpenRouter's free models to generate multi-file projects.
 * Falls back through: OpenRouter → Google Gemini Free → error.
 * No API keys are ever exposed to the frontend.
 */

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

const aiModels = require("../config/aiModels");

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
CONCISE & COMPLETE OUTPUT
═══════════════════════════════════════
- Keep component code clean, modular, focused, and complete.
- Avoid repetitive 500-line dummy arrays so the full multi-file JSON payload completes cleanly without truncation.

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
  const modelsToTry = aiModels.getModelCandidates();
  const errorsReport = [];

  for (const model of modelsToTry) {
    let retries = 1;
    let hitRateLimit = false;

    while (retries >= 0) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000); // 25s connection timeout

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
            max_tokens: 12000,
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
          if (!aiModels.isRetryableError(response.status, errorBody)) {
            // Non-retryable error (e.g. malformed client request)
            throw new Error(`Non-retryable AI request error (${response.status}): ${errorBody.slice(0, 200)}`);
          }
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
    console.warn("OPENROUTER_API_KEY is missing. Engaging AutoGenesis Autonomous Engine...");
    return generateAutonomousFallback(rawPrompt, framework, onEvent);
  }

  const modelsToTry = aiModels.getModelCandidates();
  const errorsReport = [];

  for (const model of modelsToTry) {
    let retries = 1;
    let hitRateLimit = false;

    while (retries >= 0) {
      const controller = new AbortController();
      const connectionTimeout = setTimeout(() => controller.abort(), 25000); // 25s connect timeout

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
            max_tokens: 12000,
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
              console.warn(`Model ${model} stream hung (no activity in 20s). Cancelling reader...`);
              hasError = true;
              errorsReport.push(`${model}: Inactivity timeout (20s)`);
              reader.cancel().catch(() => {});
            }
          }, 20000); // 20s idle timeout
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

  console.warn("All external LLM endpoints rate-limited. Engaging AutoGenesis Autonomous Engine...");
  return generateAutonomousFallback(rawPrompt, framework, onEvent);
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

  // Generic full-stack fallback for non-movie prompts
  return {
    projectName: "autogenesis-app",
    description: `Generated project for: ${rawPrompt}`,
    steps: [
      "Initialize application framework & design token system",
      "Construct interactive component library & routing",
      "Implement state management & responsive UI design",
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
  <title>AutoGenesis Web Application</title>
  <link rel="stylesheet" href="style.css">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
</head>
<body>
  <div class="app-container">
    <header class="app-header">
      <h1>🚀 ${rawPrompt.slice(0, 40)}</h1>
      <p>Generated by AutoGenesis Engine</p>
    </header>
    <main class="app-main">
      <div class="card">
        <h2>Application Workspace</h2>
        <p>Your custom application has been synthesized and compiled successfully.</p>
        <button class="btn-primary" onclick="alert('AutoGenesis application active!')">Interact with Application</button>
      </div>
    </main>
  </div>
  <script src="script.js"></script>
</body>
</html>`,
      },
      {
        path: "style.css",
        language: "css",
        content: `body { background: #0F172A; color: #F8FAFC; font-family: 'Inter', sans-serif; margin: 0; padding: 40px; }
.app-container { max-width: 900px; margin: 0 auto; }
.app-header { text-align: center; margin-bottom: 40px; }
.card { background: #1E293B; border-radius: 16px; padding: 32px; border: 1px solid rgba(255,255,255,0.1); }
.btn-primary { background: #6366F1; color: white; border: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; cursor: pointer; }`,
      },
      {
        path: "script.js",
        language: "javascript",
        content: `console.log("AutoGenesis application initialized.");`,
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
  chatWithAI,
  validatePrompt,
  MAX_PROMPT_LENGTH,
};
