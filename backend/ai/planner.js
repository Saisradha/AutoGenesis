const fetch = require("node-fetch");
const { SYSTEM_PLANNER } = require("./prompts");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = process.env.AI_MODEL || "openrouter/free";

/**
 * Creates a task execution plan for a user prompt.
 */
async function generateExecutionPlan(prompt, workspaceContext) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set.");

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
          { role: "system", content: SYSTEM_PLANNER },
          { role: "user", content: `CONTEXT:\n${workspaceContext}\n\nUSER PROMPT: ${prompt}` },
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
    // Return a default simple single-task plan fallback
    return {
      goal: "Implement user requirement",
      tasks: [
        {
          title: "Implement requirements",
          description: `Direct implementation of: ${prompt}`,
          filesToEdit: [],
        },
      ],
    };
  }
}

module.exports = {
  generateExecutionPlan,
};
