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

  console.error("AI Planner all candidate models failed, falling back to stack-tailored plan:", lastError?.message);
  const { extractRequirements } = require("./stackDetector");
  const spec = extractRequirements(prompt);

  if (spec.language === "Python") {
    const mainFile = spec.backend === "Django" ? "manage.py" : (spec.backend === "Flask" ? "app.py" : "main.py");
    return {
      goal: `Build ${spec.backend || "Python"} project: ${prompt}`,
      tasks: [
        {
          title: `Configure Python dependencies (${spec.backend || "FastAPI"})`,
          description: `Setup requirements.txt with ${spec.backend || "FastAPI"} and runtime dependencies`,
          filesToEdit: ["requirements.txt"],
          action: "create",
        },
        {
          title: `Implement application entrypoint (${mainFile})`,
          description: `Create ${spec.backend || "FastAPI"} application routing, models, and endpoints for: ${prompt}`,
          filesToEdit: [mainFile],
          action: "create",
        },
      ],
    };
  }

  if (spec.language === "Java") {
    return {
      goal: `Build Spring Boot application: ${prompt}`,
      tasks: [
        {
          title: "Configure Maven dependencies (pom.xml)",
          description: "Setup Spring Boot starter dependencies and build configuration",
          filesToEdit: ["pom.xml"],
          action: "create",
        },
        {
          title: "Implement Spring Boot Application",
          description: `Create Application.java and controllers for: ${prompt}`,
          filesToEdit: ["src/main/java/com/autogenesis/Application.java"],
          action: "create",
        },
      ],
    };
  }

  if (spec.frontend === "Next.js" || spec.language === "TypeScript") {
    return {
      goal: `Build Next.js project: ${prompt}`,
      tasks: [
        {
          title: "Configure Next.js dependencies (package.json)",
          description: "Setup package.json, scripts, and TypeScript dependencies",
          filesToEdit: ["package.json"],
          action: "create",
        },
        {
          title: "Implement Next.js App Router (src/app/page.tsx)",
          description: `Create page layout and interactive components for: ${prompt}`,
          filesToEdit: ["src/app/page.tsx", "src/app/layout.tsx"],
          action: "create",
        },
      ],
    };
  }

  // General web application fallback
  return {
    goal: `Create: ${prompt}`,
    tasks: [
      {
        title: "Build semantic structure (index.html)",
        description: `Create HTML structure for: ${prompt}`,
        filesToEdit: ["index.html"],
        action: "create",
      },
      {
        title: "Create responsive styling (style.css)",
        description: `Build modern stylesheet for: ${prompt}`,
        filesToEdit: ["style.css"],
        action: "create",
      },
      {
        title: "Add interactive logic (script.js)",
        description: `Implement client-side behavior for: ${prompt}`,
        filesToEdit: ["script.js"],
        action: "create",
      },
    ],
  };
}

module.exports = {
  generateExecutionPlan,
};
