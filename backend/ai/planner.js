const { SYSTEM_PLANNER, getPromptForAgent } = require("./prompts");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = process.env.AI_MODEL || "google/gemini-2.0-flash-exp:free";

/**
 * Phase 5 — Mode-aware execution plan generator.
 * Creates a detailed, ordered task plan based on user prompt and workspace context.
 */
async function generateExecutionPlan(prompt, workspaceContext, mode = "edit", agentMode = "software-engineer") {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set.");

  const modeHint = `\n\nOPERATING MODE: ${mode.toUpperCase()}\nGenerate tasks appropriate for "${mode}" mode.`;
  const agentPrompt = getPromptForAgent(agentMode);
  const systemPrompt = agentPrompt ? `${SYSTEM_PLANNER}\n\n${agentPrompt}` : SYSTEM_PLANNER;

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
        "X-Title": "AutoGenesis AI Planner",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `CONTEXT:\n${workspaceContext}${modeHint}\n\nUSER PROMPT: ${prompt}`,
          },
        ],
        max_tokens: 4000,
        temperature: 0.2,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`OpenRouter returned status ${response.status}: ${err}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
    if (!text) {
      throw new Error("No planner response content returned");
    }

    const parsed = JSON.parse(text.trim());
    if (!parsed.goal || !Array.isArray(parsed.tasks)) {
      throw new Error("Malformed planner JSON output (missing goal or tasks)");
    }

    return parsed;
  } catch (error) {
    console.error("AI Planner error:", error.message);
    // Return a default single-task plan fallback
    return {
      goal: "Implement user requirement",
      tasks: [
        {
          title: "Implement requirements",
          description: `Direct implementation of: ${prompt}`,
          filesToEdit: [],
          action: mode === "create" ? "create" : "edit",
        },
      ],
    };
  }
}

module.exports = {
  generateExecutionPlan,
};
