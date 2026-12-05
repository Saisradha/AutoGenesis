import { createGenerationIdentity } from "./fingerprint";

const sections = {
  prd: ["Overview", "Problem", "Objectives", "Target users", "Roles and permissions",
    "Functional requirements", "Non-functional requirements", "Pages", "User journeys",
    "Feature specifications", "Data requirements", "Authentication", "Integrations",
    "UI and accessibility", "Business rules", "Security", "Acceptance criteria",
    "Deployment", "Assumptions and open questions", "Out of scope"],
  plan: ["Stack and rationale", "Architecture", "Routes and components", "File manifest",
    "Entities and relationships", "API contracts", "Authentication and authorization",
    "Business logic", "Dependencies and environment", "Engineering tasks", "Tests and acceptance",
    "Security", "Build and deployment"],
};

function readSections(content: unknown, requested: string[]) {
  const found: Record<string, string> = {};
  if (typeof content !== "string") return found;
  let parsed;
  try {
    parsed = JSON.parse(content.trim().replace(/^`{3}(?:json)?\s*/i, "").replace(/\s*`{3}$/, ""));
  } catch { return found; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return found;
  for (const [key, value] of Object.entries(parsed)) {
    const heading = requested.find(h => h.toLowerCase() === key.trim().toLowerCase());
    if (!heading) continue;
    if (typeof value === "string" && value.trim()) found[heading] = value.trim();
    else if (Array.isArray(value) && value.length && value.every(v => typeof v === "string" && v.trim())) {
      found[heading] = value.map(v => "- " + v.trim()).join("\n");
    }
  }
  return found;
}

export async function planningDocument(request: Request, kind: keyof typeof sections) {
  const body = await request.json().catch(() => null);
  const prompt = body?.prompt;
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 16000 ||
      (kind === "plan" && (typeof body.prdContent !== "string" || !body.prdContent.trim() || body.prdContent.length > 64000))) {
    return Response.json({ error: "Supply a project prompt and the required planning context." }, { status: 400 });
  }
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key) return Response.json({ error: "The AI service needs administrator configuration." }, { status: 503 });
  const headings = sections[kind];
  const instruction = kind === "prd"
    ? "Derive requirements from the original prompt. Label explicit and inferred requirements, assign requirement IDs and give measurable domain-specific acceptance criteria. Address requested visuals and accessibility. Identify missing decisions."
    : "Use the supplied PRD and stack. Specify concrete file paths, endpoints, fields, relations and dependencies. Each engineering task needs an ID, requirement IDs, prerequisite task IDs, affected files, and a testable completion condition.";
  const deadline = AbortSignal.timeout(165000);
  const signal = AbortSignal.any([request.signal, deadline]);
  const primary = process.env.AI_PRIMARY_MODEL?.trim() || process.env.AI_MODEL?.trim() || "openrouter/free";
  const fallbacks = (process.env.AI_FALLBACK_MODELS || "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const candidates = Array.from(new Set([
    primary,
    ...fallbacks,
    ...(primary.endsWith(":free") ? ["openrouter/free"] : []),
  ]));
  let candidateIndex = 0;
  const collected: Record<string, string> = {};
  try {
    const complete = (model: string, requested: string[], requestSignal: AbortSignal) =>
      fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST", redirect: "error", cache: "no-store",
        signal: requestSignal,
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: instruction + " Return one JSON object with a non-empty Markdown string for each exact key: " + JSON.stringify(requested) +
              ". Use concise, concrete entries. Explain when a section does not apply. Never claim to have run tests or deployed software." },
            { role: "user", content: JSON.stringify({ prompt, framework: body.framework || "auto", prd: kind === "plan" ? body.prdContent : undefined,
              completedSections: Object.keys(collected).length ? collected : undefined }) },
          ], temperature: 0.2, max_tokens: 6000,
        }),
      });
    for (let attempt = 1; attempt <= 2; attempt++) {
      const requested = headings.filter(h => !collected[h]);
      let response: Response | null = null;
      let payload: { choices?: { message?: { content?: unknown } }[] } | null = null;
      while (candidateIndex < candidates.length) {
        const hasFallback = candidateIndex + 1 < candidates.length;
        const attemptTimeout = hasFallback ? AbortSignal.timeout(45000) : null;
        const attemptSignal = attemptTimeout ? AbortSignal.any([signal, attemptTimeout]) : signal;
        try {
          response = await complete(candidates[candidateIndex], requested, attemptSignal);
          if (!response.ok) {
            const retryable = response.status === 404 || response.status === 429 || response.status >= 500;
            if (!retryable || !hasFallback) break;
            await response.body?.cancel();
            candidateIndex++;
            continue;
          }
          payload = await response.json().catch((error: unknown) => {
            if (error instanceof SyntaxError) return null;
            throw error;
          });
          break;
        } catch (err) {
          if (signal.aborted || !hasFallback) throw err;
          candidateIndex++;
        }
      }
      if (!response || !response.ok) {
        const status = response?.status ?? 503;
        const denied = [401, 403].includes(status);
        return Response.json({ error: denied ? "The AI provider denied access. Contact the platform administrator." :
          status === 429 ? "The AI service is rate limited. Try again later." : "The planning provider is unavailable." },
          { status: status === 429 ? 429 : 503 });
      }
      Object.assign(collected, readSections(payload?.choices?.[0]?.message?.content, requested));
      const count = Object.keys(collected).length;
      if (count === headings.length) break;
      console.warn("Incomplete planning response", { kind, attempt, received: count, required: headings.length });
      if (attempt === 2) return Response.json({ error: `The provider completed ${count} of ${headings.length} sections after two attempts. Retry generation.` }, { status: 502 });
    }
    const structured = Object.fromEntries(headings.map(h => [h, collected[h]]));
    const markdown = headings.map(h => "## " + h + "\n\n" + structured[h]).join("\n\n");
    const identity = createGenerationIdentity(body.projectId, prompt, body.generationId);
    return Response.json({ success: true, ...identity, structured,
      [kind === "prd" ? "prd" : "implementationPlan"]: markdown });
  } catch {
    if (deadline.aborted) return Response.json({ error: "The planning provider timed out. Retry generation." }, { status: 504 });
    return Response.json({ error: "Planning stopped before a complete document was received." }, { status: 502 });
  }
}
