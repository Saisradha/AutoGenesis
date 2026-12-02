import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";
const { getUser, insert, from } = vi.hoisted(() => ({ getUser: vi.fn(), insert: vi.fn(), from: vi.fn() }));
vi.mock("@/utils/supabase/server", () => ({ createClient: async () => ({ auth: { getUser }, from }) }));
const body = { userId: "someone-else", title: "Save failed", description: "After refreshing", type: "bug", rating: 2 };
const submit = (input: unknown) => POST(new Request("https://app.example/api/beta/feedback", {
  method: "POST", body: JSON.stringify(input),
}));
beforeEach(() => {
  vi.resetAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "signed-in-user" } } });
  from.mockReturnValue({ insert });
  insert.mockResolvedValue({ error: null });
});
it("attributes a saved report to the verified user", async () => {
  expect((await submit(body)).status).toBe(201);
  expect(insert).toHaveBeenCalledWith(expect.objectContaining({ user_id: "signed-in-user" }));
});
it("keeps database failures distinct from success", async () => {
  insert.mockResolvedValue({ error: {} });
  expect((await submit(body)).status).toBe(503);
});
it("rejects invalid reports before writing", async () => {
  expect((await submit({ ...body, rating: 6 })).status).toBe(400);
  expect(insert).not.toHaveBeenCalled();
});
it("requires an authenticated account", async () => {
  getUser.mockResolvedValue({ data: { user: null } });
  expect((await submit(body)).status).toBe(401);
  expect(insert).not.toHaveBeenCalled();
});
