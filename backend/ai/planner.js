const { SYSTEM_PLANNER, getPromptForAgent } = require("./prompts");
const aiModels = require("../config/aiModels");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

/**
 * Robustly extract a JSON object from LLM output (handles markdown fences, preamble).
 */
function extractJson(text) {
  if (!text) return null;
  let clean = text.replace(/```(?:json)?\s*/gi, "").replace(/```/g, "").trim();
  try { return JSON.parse(clean); } catch (_) {}
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try { return JSON.parse(clean.slice(start, end + 1)); } catch (_) {}
  }
  return null;
}

/**
 * Phase 5 — Mode-aware execution plan generator.
 * Creates a detailed, ordered task plan based on user prompt and workspace context.
 */
async function generateExecutionPlan(prompt, workspaceContext, mode = "edit", agentMode = "software-engineer") {
  const modeHint = `\n\nOPERATING MODE: ${mode.toUpperCase()}\nGenerate tasks appropriate for "${mode}" mode.`;
  const agentPrompt = getPromptForAgent(agentMode);
  const systemPrompt = agentPrompt ? `${SYSTEM_PLANNER}\n\n${agentPrompt}` : SYSTEM_PLANNER;

  const candidateModels = aiModels.getModelCandidates();
  let lastError = null;

  for (const model of candidateModels) {
    try {
      const apiKey = process.env.OPENROUTER_API_KEY;
      if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set.");

      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        signal: AbortSignal.timeout(25000),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "AutoGenesis AI Planner",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            {
              role: "user",
              content: `CONTEXT:\n${workspaceContext}${modeHint}\n\nUSER PROMPT: ${prompt}\n\nRespond ONLY with a JSON object: {"goal":"...","tasks":[{"title":"...","description":"...","filesToEdit":[],"action":"create|edit"}]}`,
            },
          ],
          max_tokens: 4000,
          temperature: 0.2,
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`OpenRouter (${model}) returned status ${response.status}: ${err.slice(0, 120)}`);
      }

      const data = await response.json();
      const text = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
      if (!text) {
        throw new Error(`No planner response content returned from ${model}`);
      }

      const parsed = extractJson(text);
      if (!parsed || !parsed.goal || !Array.isArray(parsed.tasks)) {
        throw new Error("Malformed planner JSON output (missing goal or tasks)");
      }

      return parsed;
    } catch (err) {
      lastError = err;
      console.warn(`[AI Planner] Model ${model} attempt failed: ${err.message}`);
    }
  }

  console.error("AI Planner all candidate models failed, falling back to autonomous plan:", lastError?.message);
    const lowerPrompt = prompt.toLowerCase();
    const isStyleRequest = lowerPrompt.includes("style") ||
                           lowerPrompt.includes("animation") ||
                           lowerPrompt.includes("color") ||
                           lowerPrompt.includes("design") ||
                           lowerPrompt.includes("plain") ||
                           lowerPrompt.includes("look") ||
                           lowerPrompt.includes("css") ||
                           lowerPrompt.includes("impress") ||
                           lowerPrompt.includes("beautiful") ||
                           lowerPrompt.includes("pretty") ||
                           lowerPrompt.includes("theme");

    const isCreateRequest = mode === "create" ||
                            lowerPrompt.includes("build") ||
                            lowerPrompt.includes("create") ||
                            lowerPrompt.includes("make") ||
                            lowerPrompt.includes("page") ||
                            lowerPrompt.includes("website") ||
                            lowerPrompt.includes("app") ||
                            lowerPrompt.includes("site");

    if (isStyleRequest) {
      return {
        goal: "Enhance visual design, modern color palette, and fluid animations",
        tasks: [
          {
            title: "Synthesize comprehensive modern stylesheet with animations (style.css)",
            description: `Design rich modern styles, glowing colors, keyframes, floating particles, and responsive cards for: ${prompt}`,
            filesToEdit: ["style.css", "index.html"],
            action: "create",
          },
          {
            title: "Connect interactive animations & modal controllers (script.js)",
            description: `Add dynamic interactivity and smooth transitions for: ${prompt}`,
            filesToEdit: ["script.js"],
            action: "edit",
          },
        ],
      };
    }

    if (isCreateRequest) {
      return {
        goal: `Create: ${prompt}`,
        tasks: [
          {
            title: "Build complete HTML structure",
            description: `Create the full HTML page with proper semantic structure for: ${prompt}`,
            filesToEdit: ["index.html"],
            action: "create",
          },
          {
            title: "Create comprehensive CSS styles",
            description: `Build modern, responsive styles with animations for: ${prompt}`,
            filesToEdit: ["style.css"],
            action: "create",
          },
          {
            title: "Add JavaScript interactivity",
            description: `Implement interactive features and dynamic behavior for: ${prompt}`,
            filesToEdit: ["script.js"],
            action: "create",
          },
        ],
      };
    }

    // Return a default single-task plan fallback
    return {
      goal: "Implement user requirement",
      tasks: [
        {
          title: "Implement requirements",
          description: `Direct implementation of: ${prompt}`,
          filesToEdit: ["index.html", "style.css", "script.js"],
          action: "edit",
        },
      ],
    };
  }

module.exports = {
  generateExecutionPlan,
};
