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
    it("returns 502 Bad Gateway for connection failures with friendly message", async () => {
      const err = new Error("Backend connection failed (ECONNREFUSED). Please verify server is running");
      const res = handleBackendError(err);

      expect(res.status).toBe(502);
      const json = await res.json();
      expect(json.error).toBe("AI backend is currently unreachable. Please try again.");
    });

    it("returns 503 Service Unavailable when backend is not configured", async () => {
      const err = new Error("AI backend microservice is not configured for this cloud deployment.");
      const res = handleBackendError(err);

      expect(res.status).toBe(503);
      const json = await res.json();
      expect(json.error).toBe("AI backend is not configured for this deployment.");
    });

    it("returns 504 Gateway Timeout for timeouts or aborted requests", async () => {
      const err = new Error("The request timed out while waiting for response");
      const res = handleBackendError(err);

      expect(res.status).toBe(504);
      const json = await res.json();
      expect(json.error).toBe("The AI generation request timed out. Please retry.");
    });

    it("returns 500 Internal Server Error for generic errors", async () => {
      const err = new Error("Unexpected database syntax failure");
      const res = handleBackendError(err);

      expect(res.status).toBe(500);
      const json = await res.json();
      expect(json.error).toBe("Unexpected database syntax failure");
    });

    it("handles non-Error objects safely", async () => {
      const res = handleBackendError(12345);
      expect(res.status).toBe(500);
      const json = await res.json();
      expect(json.error).toBe("Internal Server Error");
    });
  });

  describe("getBackendUrl & getClientBackendUrl in production", () => {
    it("never returns localhost or 127.0.0.1 in production mode", async () => {
      const originalEnv = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = "production";
        delete process.env.BACKEND_URL;
        delete process.env.NEXT_PUBLIC_BACKEND_URL;

        const { getBackendUrl } = await import("./backendFetch");
        const url = getBackendUrl();
        expect(url).not.toContain("127.0.0.1");
        expect(url).not.toContain("localhost");
        expect(url).toBe("");
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
    });
  });
});
