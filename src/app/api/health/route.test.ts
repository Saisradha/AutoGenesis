import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { GET } from "./route";

describe("GET /api/health", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns ok in autonomous-cloud mode when no backend URL is set in production", async () => {
    const originalEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = "production";
      delete process.env.BACKEND_URL;
      delete process.env.NEXT_PUBLIC_BACKEND_URL;

      const res = await GET();
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.status).toBe("ok");
      expect(json.mode).toBe("autonomous-cloud");
      expect(json.healthy).toBe(true);
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });

  it("returns ok with backend details when microservice responds successfully", async () => {
    const mockResponse = new Response(
      JSON.stringify({ status: "ok", uptime: 42 }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(mockResponse));

    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("ok");
  });
});
