import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "./route";

const { getUser, from } = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn() }));
vi.mock("@/utils/supabase/server", () => ({ createClient: async () => ({ auth: { getUser }, from }) }));
beforeEach(() => { vi.resetAllMocks(); });

it("requires a signed-in account", async () => {
  getUser.mockResolvedValue({ data: { user: null } });
  expect((await GET()).status).toBe(401);
  expect(from).not.toHaveBeenCalled();
});
it("scopes both queries to the session and preserves an empty history", async () => {
  getUser.mockResolvedValue({ data: { user: { id: "member" } } });
  const eq = vi.fn(() => ({
    maybeSingle: () => ({ data: null }), order: () => ({ limit: () => ({ data: [] }) }),
  }));
  from.mockReturnValue({ select: () => ({ eq }) });
  expect(await (await GET()).json()).toEqual({ account: null, invoices: [] });
  expect(eq.mock.calls).toEqual([["user_id", "member"], ["user_id", "member"]]);
});
