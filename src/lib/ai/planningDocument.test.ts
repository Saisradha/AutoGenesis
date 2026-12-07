import { afterEach, expect, it, vi } from "vitest";
import { planningDocument } from "./planningDocument";

const request = (body: object) => new Request("https://example.test/api/plan/prd", {
  method: "POST", body: JSON.stringify(body),
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it.each(["College placement portal with interactive 3D particles", "E-commerce store", "Personal expense tracker"])(
  "preserves the original request and selected stack for %s", async prompt => {
    vi.stubEnv("OPENROUTER_API_KEY", "fixture");
    const fetchMock = vi.fn(async (_url: string, _options: RequestInit) => Response.json({ choices: [{ message: { content: "{}" } }] }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await planningDocument(request({ prompt, framework: "react" }), "prd");
    const messages = JSON.parse(String(fetchMock.mock.calls[0][1].body)).messages;
    expect(JSON.parse(messages[1].content)).toEqual({ prompt, framework: "react" });
    expect(response.status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect((await response.json()).error).toContain("0 of 20");
  },
);
it("rejects a plan without a PRD before requesting a completion", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  expect((await planningDocument(request({ prompt: "Plan a store" }), "plan")).status).toBe(400);
  expect(fetchMock).not.toHaveBeenCalled();
});
it("renders the validated plan and sends the edited PRD to the model", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "fixture");
  const prdContent = "REQ-1: Students can track placement applications.";
  const sections = Object.fromEntries([
    "Stack and rationale", "Architecture", "Routes and components", "File manifest",
    "Entities and relationships", "API contracts", "Authentication and authorization",
    "Business logic", "Dependencies and environment", "Engineering tasks", "Tests and acceptance",
    "Security", "Build and deployment",
  ].map(key => [key, "Fixture for " + key]));
  sections["Engineering tasks"] = "T1 implements REQ-1 in app/applications/page.tsx.";
  const { Security, ...partial } = sections;
  const completion = (value: object) => Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] });
  const provider = vi.fn().mockResolvedValueOnce(completion(partial))
    .mockResolvedValueOnce(completion({ security: [Security], Architecture: "Unexpected replacement" }));
  vi.stubGlobal("fetch", provider);
  const response = await planningDocument(request({ prompt: "Placement portal", prdContent, projectId: "example" }), "plan");
  const result = await response.json();
  expect(response.status).toBe(200);
  expect(result.implementationPlan).toContain(sections["Engineering tasks"]);
  expect(result.structured).toEqual({ ...sections, Security: "- " + Security });
  const followUp = JSON.parse(provider.mock.calls[1][1].body).messages;
  expect(followUp[0].content).toContain('["Security"]');
  expect(JSON.parse(followUp[1].content).completedSections).toEqual(partial);
  expect(JSON.parse(JSON.parse(provider.mock.calls[0][1].body).messages[1].content).prd).toBe(prdContent);
});
it("does not substitute a template for rejected credentials", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "fixture");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private detail", { status: 401 })));
  const response = await planningDocument(request({ prompt: "A college placement portal" }), "prd");
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: "The AI provider denied access. Contact the platform administrator." });
});

it("recovers from a retired free model using the free router", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "fixture");
  vi.stubEnv("AI_PRIMARY_MODEL", "obsolete/model:free");
  const provider = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }));
  vi.stubGlobal("fetch", provider);
  const response = await planningDocument(request({ prompt: "Placement portal" }), "prd");
  const bodies = provider.mock.calls.map(call => JSON.parse(call[1].body));
  expect(bodies.map(body => body.model)).toEqual(["obsolete/model:free", "openrouter/free"]);
  expect(bodies[1].messages).toEqual(bodies[0].messages);
  expect(bodies[1].response_format).toEqual({ type: "json_object" });
  expect(response.status).toBe(429);
});

it("fails over to AI_FALLBACK_MODELS when primary times out or returns 429", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "fixture");
  vi.stubEnv("AI_MODEL", "openrouter/free");
  vi.stubEnv("AI_FALLBACK_MODELS", "fast/model-a:free, fast/model-b:free");
  const prdSections = Object.fromEntries([
    "Overview", "Problem", "Objectives", "Target users", "Roles and permissions",
    "Functional requirements", "Non-functional requirements", "Pages", "User journeys",
    "Feature specifications", "Data requirements", "Authentication", "Integrations",
    "UI and accessibility", "Business rules", "Security", "Acceptance criteria",
    "Deployment", "Assumptions and open questions", "Out of scope",
  ].map(key => [key, `Content for ${key}`]));
  const provider = vi.fn()
    .mockRejectedValueOnce(new DOMException("signal timed out", "TimeoutError"))
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: JSON.stringify(prdSections) } }] }));
  vi.stubGlobal("fetch", provider);
  const response = await planningDocument(request({ prompt: "Build a calculator" }), "prd");
  expect(response.status).toBe(200);
  const models = provider.mock.calls.map(call => JSON.parse(call[1].body).model);
  expect(models).toEqual(["openrouter/free", "fast/model-a:free", "fast/model-b:free"]);
});

it("fails over on 400 and surfaces 429 when a later fallback is retired", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "fixture");
  vi.stubEnv("AI_MODEL", "model-bad-json:free");
  vi.stubEnv("AI_FALLBACK_MODELS", "rate-limited:free, retired:free");
  const provider = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 400 }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(null, { status: 404 }));
  vi.stubGlobal("fetch", provider);
  const response = await planningDocument(request({ prompt: "Build a calculator" }), "prd");
  expect(response.status).toBe(429);
  expect(await response.json()).toEqual({ error: "The AI service is rate limited. Try again later." });
});
