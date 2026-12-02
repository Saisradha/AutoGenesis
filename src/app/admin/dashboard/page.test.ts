import { beforeEach, expect, it, vi } from "vitest";
import AdminDashboard from "./page";

const { getUser, backendFetch } = vi.hoisted(() => ({ getUser: vi.fn(), backendFetch: vi.fn() }));
vi.mock("@/utils/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));
vi.mock("@/utils/backendFetch", () => ({ backendFetch }));
beforeEach(() => vi.resetAllMocks());

it.each([
  null,
  { user_metadata: { role: "admin" }, app_metadata: {} },
  { is_anonymous: true, app_metadata: { role: "admin" } },
])("rejects unauthorized sessions before requesting feedback", async user => {
  getUser.mockResolvedValue({ data: { user } });
  await expect(AdminDashboard()).rejects.toThrow();
  expect(backendFetch).not.toHaveBeenCalled();
});

it("loads feedback for a verified administrator", async () => {
  getUser.mockResolvedValue({ data: { user: { app_metadata: { role: "admin" } } } });
  backendFetch.mockResolvedValue(Response.json([]));
  expect(await AdminDashboard()).toBeDefined();
  expect(backendFetch).toHaveBeenCalledWith("/api/beta/feedback");
});
