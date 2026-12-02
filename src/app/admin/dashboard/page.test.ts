import { beforeEach, expect, it, vi } from "vitest";
import AdminDashboard from "./page";

const { getUser, from } = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn() }));
vi.mock("@/utils/supabase/server", () => ({ createClient: async () => ({ auth: { getUser }, from }) }));
beforeEach(() => vi.resetAllMocks());

it.each([
  null,
  { user_metadata: { role: "admin" }, app_metadata: {} },
  { is_anonymous: true, app_metadata: { role: "admin" } },
])("rejects unauthorized sessions before requesting feedback", async user => {
  getUser.mockResolvedValue({ data: { user } });
  await expect(AdminDashboard()).rejects.toThrow();
  expect(from).not.toHaveBeenCalled();
});

it("loads feedback for a verified administrator", async () => {
  getUser.mockResolvedValue({ data: { user: { app_metadata: { role: "admin" } } } });
  from.mockReturnValue({ select: () => ({ order: () => ({ limit: () => ({ data: [] }) }) }) });
  expect(await AdminDashboard()).toBeDefined();
  expect(from).toHaveBeenCalledWith("beta_feedback");
});
