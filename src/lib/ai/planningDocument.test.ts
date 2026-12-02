import { afterEach, expect, it, vi } from "vitest";
import { planningDocument } from "./planningDocument";

const request = (body: object) => new Request("https://example.test/api/plan/prd", {
  method: "POST", body: JSON.stringify(body),
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it.each(["College placement portal with interactive 3D particles", "E-commerce store", "Personal expense tracker"])(
  "preserves the original request and selected stack for %s", async prompt => {
    vi.stubEnv("OPENROUTER_API_KEY", "fixture");
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: "{}" } }] }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await planningDocument(request({ prompt, framework: "react" }), "prd");
    const messages = JSON.parse(fetchMock.mock.calls[0][1].body).messages;
    expect(JSON.parse(messages[1].content)).toEqual({ prompt, framework: "react" });
    expect(response.status).toBe(502);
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
  const provider = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: JSON.stringify(sections) } }] }));
  vi.stubGlobal("fetch", provider);
  const response = await planningDocument(request({ prompt: "Placement portal", prdContent, projectId: "example" }), "plan");
  const result = await response.json();
  expect(response.status).toBe(200);
  expect(result.implementationPlan).toContain(sections["Engineering tasks"]);
  expect(result.structured).toEqual(sections);
  expect(JSON.parse(JSON.parse(provider.mock.calls[0][1].body).messages[1].content).prd).toBe(prdContent);
});
it("does not substitute a template for rejected credentials", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "fixture");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private detail", { status: 401 })));
  const response = await planningDocument(request({ prompt: "A college placement portal" }), "prd");
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: "The AI provider denied access. Contact the platform administrator." });
});
