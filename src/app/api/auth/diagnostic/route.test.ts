import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { GET } from "./route";

describe("GET /api/auth/diagnostic", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("returns misconfigured status if NEXT_PUBLIC_SUPABASE_URL is missing", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    const res = await GET();
    expect(res.status).toBe(500);

    const body = await res.json();
    expect(body.status).toBe("misconfigured");
    expect(body.healthy).toBe(false);
  });

  it("returns healthy status with latency when Supabase endpoint responds ok", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ status: "ok" }), { status: 200 })
    );

    const res = await GET();
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.healthy).toBe(true);
    expect(body.status).toBe("healthy");
    expect(body.hasAnonKey).toBe(true);
    expect(body).not.toHaveProperty("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    expect(body).not.toHaveProperty("SUPABASE_SERVICE_ROLE_KEY");
  });

  it("returns unreachable status with advice when fetch fails", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";

    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("Network Error"));

    const res = await GET();
    expect(res.status).toBe(503);

    const body = await res.json();
    expect(body.healthy).toBe(false);
    expect(body.status).toBe("unreachable");
    expect(body.advice).toContain("Supabase dashboard");
  });
});
