import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const { getUser, from, backendFetch } = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn(), backendFetch: vi.fn() }));
vi.mock("@/utils/supabase/server", () => ({ createClient: async () => ({ auth: { getUser }, from }) }));
vi.mock("@/utils/backendFetch", () => ({ backendFetch }));
const request = () => new Request("https://example.test/api/generate", {
  method: "POST", body: JSON.stringify({ prompt: "Build a tracker", projectId: "project" }),
});
function ownerResult(data: unknown) {
  const query = { select: () => query, eq: () => query, maybeSingle: () => ({ data }) };
  from.mockReturnValue(query);
}
beforeEach(() => {
  vi.resetAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "user" } } });
});
it("requires an authenticated user before reading workspace data", async () => {
  getUser.mockResolvedValue({ data: { user: null } });
  expect((await POST(request())).status).toBe(401);
  expect(from).not.toHaveBeenCalled();
});
it("stops when the ownership query returns no visible row", async () => {
  ownerResult(null);
  expect((await POST(request())).status).toBe(403);
  expect(backendFetch).not.toHaveBeenCalled();
});
it.each([401, 403, 429])("preserves backend denial %i", async status => {
  ownerResult({ id: "project" });
  backendFetch.mockResolvedValue(new Response(null, { status }));
  expect((await POST(request())).status).toBe(status);
});
