import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { backendFetch, handleBackendError } from "./backendFetch";

describe("backendFetch utility", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("successfully fetches from primary backend URL", async () => {
    const mockResponse = new Response(JSON.stringify({ status: "ok" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

    const fetchMock = vi.fn().mockResolvedValue(mockResponse);
    vi.stubGlobal("fetch", fetchMock);

    const res = await backendFetch("/api/health");
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("ok");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/health"),
      expect.objectContaining({
        headers: expect.objectContaining({ "Content-Type": "application/json" }),
      })
    );
  });

  it("stringifies request body if provided as an object", async () => {
    const mockResponse = new Response(JSON.stringify({ received: true }), { status: 200 });
    const fetchMock = vi.fn().mockResolvedValue(mockResponse);
    vi.stubGlobal("fetch", fetchMock);

    await backendFetch("/api/plan/prd", {
      method: "POST",
      body: { prompt: "Build a chat app" },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        body: JSON.stringify({ prompt: "Build a chat app" }),
      })
    );
  });

  it("tries fallback URL when primary hostname fails", async () => {
    const successResponse = new Response(JSON.stringify({ success: true }), { status: 200 });

    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("connect ECONNREFUSED 127.0.0.1:5000"))
      .mockResolvedValueOnce(successResponse);

    vi.stubGlobal("fetch", fetchMock);

    const res = await backendFetch("/api/test");
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("throws immediately if AbortSignal is aborted", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      backendFetch("/api/long-poll", { signal: controller.signal })
    ).rejects.toThrow("This operation was aborted");
  });

  describe("handleBackendError", () => {
    it("returns 502 Bad Gateway for connection failures", async () => {
      const err = new Error("Backend connection failed (ECONNREFUSED). Please verify server is running");
      const res = handleBackendError(err);

      expect(res.status).toBe(502);
      const json = await res.json();
      expect(json.error).toContain("Backend connection failed");
    });

    it("returns 500 Internal Server Error for generic errors", async () => {
      const err = new Error("Database query timeout");
      const res = handleBackendError(err);

      expect(res.status).toBe(500);
      const json = await res.json();
      expect(json.error).toBe("Database query timeout");
    });

    it("handles non-Error objects safely", async () => {
      const res = handleBackendError("Unknown string failure");
      expect(res.status).toBe(500);
      const json = await res.json();
      expect(json.error).toBe("Internal Server Error");
    });
  });
});
