import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/deployment/workspace/route";

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/utils/supabase/server", () => ({ createClient }));

const projectId = "65bdb76f-574b-47b7-a275-e8ce3541754d";
const endpoint = "http://localhost/api/deployment/workspace?projectId=" + projectId;
const request = () => new Request(endpoint, { method: "POST", body: JSON.stringify({
  environment: "preview", buildCommand: "npm run build", outputDirectory: "dist",
}) });

function database(owner = true, token: string | null = "provider-test-token") {
  const files = [{ path: "src/app.ts", content: "export {};" }, { path: ".env.local", content: "fixture" }];
  const from = vi.fn((table: string) => {
    const data = table === "projects" ? owner && { id: projectId } : { vercel_token: token };
    if (table === "files") return { select: () => ({ eq: () => ({ data: files, count: files.length }) }) };
    const query = { select: () => query, eq: () => query, maybeSingle: () => ({ data }) };
    return query;
  });
  createClient.mockResolvedValue({ auth: { getUser: () => ({ data: { user: { id: "owner" } } }) }, from });
}

beforeEach(() => {
  vi.stubEnv("VERCEL_TOKEN", "");
  vi.stubGlobal("fetch", vi.fn());
  database();
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("requires project ownership before contacting the provider", async () => {
  database(false);
  expect((await POST(request())).status).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
});

it("reports missing credentials without submitting a release", async () => {
  vi.stubEnv("VERCEL_TOKEN", "platform-owner-fixture");
  database(true, null);
  expect((await GET(new Request(endpoint))).status).toBe(409);
  expect(fetch).not.toHaveBeenCalled();
});

it("submits saved source and reports the provider's queued state", async () => {
  vi.mocked(fetch).mockResolvedValue(Response.json({ id: "deployment-1", readyState: "QUEUED" }));
  const res = await POST(request());
  const body = JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body));
  expect(body.files).toEqual([{ file: "src/app.ts", data: "export {};", encoding: "utf-8" }]);
  expect(body.projectSettings).toEqual({ buildCommand: "npm run build", outputDirectory: "dist" });
  expect((await res.json()).deployment).toMatchObject({ id: "deployment-1", status: "QUEUED", url: null });
});

it("returns provider failures and limits history to the current project", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ error: { message: "Invalid token" } }, { status: 403 }));
  expect(await (await POST(request())).json()).toEqual({ error: "Invalid token" });

  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ deployments: [
    { uid: "other", name: "other-project" }, { uid: "ours", name: "autogenesis-" + projectId, state: "READY" },
  ] }));
  const response = await GET(new Request(endpoint));
  expect((await response.json()).deployments.map((d: {id:string}) => d.id)).toEqual(["ours"]);
});
