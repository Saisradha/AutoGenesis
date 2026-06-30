const Anthropic = require("@anthropic-ai/sdk");

const MODEL = process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest";

let client = null;
function getClient() {
  if (!client) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error(
        "ANTHROPIC_API_KEY is not set. Add it to backend/.env before starting the server."
      );
    }
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return client;
}

const MAX_PROMPT_LENGTH = 2000;

/**
 * Validates a raw prompt coming from a socket client.
 * Throws a descriptive Error if invalid; otherwise returns the trimmed prompt.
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

const PLAN_SYSTEM_PROMPT = `You are the Planner Agent inside AutoGenesis, an AI product-generation tool.
Given a one-line product idea, respond with ONLY valid JSON (no markdown fences, no commentary) matching this shape:
{
  "steps": string[],      // 3-5 short, concrete build steps, present tense, e.g. "Scaffold a React component for the dashboard layout"
  "fileName": string,     // a sensible filename for a single starter file, e.g. "App.tsx"
  "language": string,     // language for syntax purposes, e.g. "tsx"
  "code": string          // a real, working, reasonably short starter implementation for that single file, addressing the prompt
}
Keep "code" focused and under ~80 lines. It should actually run/compile, not be pseudocode.`;

/**
 * Calls Claude to produce a short build plan + a single starter file for the
 * given prompt. This is intentionally scoped to "plan + one starter file" —
 * a full multi-file IDE/sandbox pipeline is tracked as future work.
 */
async function generatePlanAndStarterFile(rawPrompt) {
  const prompt = validatePrompt(rawPrompt);
  const anthropic = getClient();

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 1500,
    system: PLAN_SYSTEM_PROMPT,
    messages: [{ role: "user", content: prompt }],
  });

  const textBlock = response.content.find((block) => block.type === "text");
  if (!textBlock) {
    throw new Error("Model returned no text content.");
  }

  let parsed;
  try {
    parsed = JSON.parse(textBlock.text);
  } catch {
    throw new Error("Model returned malformed JSON.");
  }

  if (!Array.isArray(parsed.steps) || typeof parsed.code !== "string") {
    throw new Error("Model response was missing required fields.");
  }

  return {
    steps: parsed.steps.slice(0, 5),
    fileName: parsed.fileName || "App.tsx",
    language: parsed.language || "tsx",
    code: parsed.code,
  };
}

module.exports = { generatePlanAndStarterFile, validatePrompt, MAX_PROMPT_LENGTH };
