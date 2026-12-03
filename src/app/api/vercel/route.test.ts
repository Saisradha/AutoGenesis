import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const { getUser, from, eq, maybeSingle } = vi.hoisted(() => ({
  getUser: vi.fn(), from: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn(),
}));
vi.mock("@/utils/supabase/server", () => ({ createClient: async () => ({ auth: { getUser }, from }) }));
const request = (query = "") => new Request("https://app.example/api/vercel" + query);
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("VERCEL_TOKEN", "platform-fixture");
  vi.stubGlobal("fetch", vi.fn());
  getUser.mockResolvedValue({ data: { user: { id: "member" } } });
  from.mockReturnValue({ select: () => ({ eq }) });
  eq.mockReturnValue({ maybeSingle });
  maybeSingle.mockResolvedValue({ data: { vercel_token: "member-fixture", vercel_team_id: "team" } });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("requires the current user's connection even when platform credentials exist", async () => {
  maybeSingle.mockResolvedValue({ data: null });
  expect((await GET(request())).status).toBe(409);
  expect(eq).toHaveBeenCalledWith("user_id", "member");
  expect(fetch).not.toHaveBeenCalled();
});
it("lists only display fields using the authorized team and token", async () => {
  vi.mocked(fetch).mockResolvedValue(Response.json({ projects: [{ id: "p", name: "demo", env: ["secret"] }] }));
  const response = await GET(request());
  expect(await response.json()).toEqual({ projects: [{ id: "p", name: "demo" }] });
  const [url, options] = vi.mocked(fetch).mock.calls[0];
  expect(String(url)).toBe("https://api.vercel.com/v10/projects?teamId=team");
  expect(options?.headers).toMatchObject({ Authorization: "Bearer member-fixture" });
});
it("reports denied log access without exposing the provider body", async () => {
  vi.mocked(fetch).mockResolvedValue(new Response("upstream-private", { status: 403 }));
  const response = await GET(request("?action=logs&deploymentId=dpl_123"));
  expect(response.status).toBe(403);
  expect(await response.text()).not.toContain("upstream-private");
});
it("creates projects with the user's supplied repository", async () => {
  vi.mocked(fetch).mockResolvedValue(Response.json({ id: "p", name: "demo" }));
  const response = await POST(new Request(request(), { method: "POST", body: JSON.stringify({
    action: "create_project", name: "demo", gitRepo: "org/repo",
  }) }));
  expect(response.status).toBe(200);
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body)).gitRepository).toEqual({ type: "github", repo: "org/repo" });
});
