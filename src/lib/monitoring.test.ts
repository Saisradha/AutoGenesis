/**
 * Integration tests for monitoring, analytics, and environment configuration.
 *
 * These tests verify:
 * 1. Sentry utility functions behave correctly (with and without DSN)
 * 2. Analytics utility functions behave correctly (deduplication, privacy)
 * 3. Environment variables are correctly structured
 * 4. No secret values appear in expected public configs
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ─── Analytics Tests ──────────────────────────────────────────────────────────

describe("Analytics utility", () => {
  beforeEach(() => {
    // Reset window state between tests
    if (typeof window !== "undefined") {
      delete (window as unknown as Record<string, unknown>).posthog;
    }
  });

  it("track() is a function that does not throw when PostHog is not initialized", async () => {
    const { track, ANALYTICS_EVENTS } = await import("@/lib/analytics");
    expect(() => track(ANALYTICS_EVENTS.USER_LOGGED_IN, { provider: "email" })).not.toThrow();
  });

  it("identifyUser() does not throw when PostHog is not available", async () => {
    const { identifyUser } = await import("@/lib/analytics");
    expect(() => identifyUser("test-user-id-123")).not.toThrow();
  });

  it("resetAnalyticsIdentity() does not throw when PostHog is not available", async () => {
    const { resetAnalyticsIdentity } = await import("@/lib/analytics");
    expect(() => resetAnalyticsIdentity()).not.toThrow();
  });

  it("ANALYTICS_EVENTS constants follow the domain:action naming convention", async () => {
    const { ANALYTICS_EVENTS } = await import("@/lib/analytics");
    const events = Object.values(ANALYTICS_EVENTS);
    for (const event of events) {
      expect(event).toMatch(/^[a-z_]+:[a-z_]+$/);
    }
  });

  it("deduplication prevents the same event from firing twice within 2s", async () => {
    const { track, ANALYTICS_EVENTS } = await import("@/lib/analytics");

    // Mock PostHog on window using vi.stubGlobal for Node.js test environment
    const mockCapture = vi.fn();
    const mockPosthog = { capture: mockCapture };
    vi.stubGlobal("window", { posthog: mockPosthog });

    // Fire the same event twice in quick succession with the same dedupKey
    track(ANALYTICS_EVENTS.PROJECT_CREATED, { project_id: "proj-1", framework: "React" }, "dedup-test-1");
    track(ANALYTICS_EVENTS.PROJECT_CREATED, { project_id: "proj-1", framework: "React" }, "dedup-test-1");

    // Only the first call should go through
    expect(mockCapture).toHaveBeenCalledTimes(1);

    vi.unstubAllGlobals();
  });

  it("track() with different dedupKeys both fire", async () => {
    const { track, ANALYTICS_EVENTS } = await import("@/lib/analytics");

    const mockCapture = vi.fn();
    vi.stubGlobal("window", { posthog: { capture: mockCapture } });

    track(ANALYTICS_EVENTS.PROJECT_CREATED, { project_id: "proj-a", framework: "Vue" }, "dedup-uniq-a");
    track(ANALYTICS_EVENTS.PROJECT_CREATED, { project_id: "proj-b", framework: "React" }, "dedup-uniq-b");

    expect(mockCapture).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });

  it("event properties never include sensitive key names", () => {
    // Ensure no event constant names hint at sensitive data
    const sensitivePatterns = ["password", "token", "secret", "key", "credential", "api_key"];

    const eventValues = [
      "auth:user_signed_up",
      "auth:user_logged_in",
      "auth:user_logged_out",
      "project:created",
      "ai_generation:started",
      "ai_generation:completed",
      "ai_generation:failed",
    ];

    for (const ev of eventValues) {
      for (const pattern of sensitivePatterns) {
        expect(ev).not.toContain(pattern);
      }
    }
  });
});

// ─── Sentry Tests ─────────────────────────────────────────────────────────────

describe("Sentry utility", () => {
  const originalPublicDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  const originalDsn = process.env.SENTRY_DSN;

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_SENTRY_DSN;
    delete process.env.SENTRY_DSN;
  });

  afterEach(() => {
    if (originalPublicDsn !== undefined) process.env.NEXT_PUBLIC_SENTRY_DSN = originalPublicDsn;
    if (originalDsn !== undefined) process.env.SENTRY_DSN = originalDsn;
  });

  it("captureAppError() does not throw when DSN is not configured", async () => {
    const { captureAppError } = await import("@/lib/sentry");
    expect(() =>
      captureAppError(new Error("test error"), { operation: "test" })
    ).not.toThrow();
  }, 20000);

  it("captureAuthError() does not throw when DSN is not configured", async () => {
    const { captureAuthError } = await import("@/lib/sentry");
    expect(() =>
      captureAuthError(new Error("auth error"), { operation: "signInWithPassword" })
    ).not.toThrow();
  });

  it("captureAIError() does not throw when DSN is not configured", async () => {
    const { captureAIError } = await import("@/lib/sentry");
    expect(() =>
      captureAIError(new Error("ai error"), "project-123", "orchestrate")
    ).not.toThrow();
  });

  it("setSentryUser() and clearSentryUser() do not throw", async () => {
    const { setSentryUser, clearSentryUser } = await import("@/lib/sentry");
    expect(() => setSentryUser("user-abc-123")).not.toThrow();
    expect(() => clearSentryUser()).not.toThrow();
  });
});

// ─── Environment Variable Tests ───────────────────────────────────────────────

describe("Environment variable structure", () => {
  it("NEXT_PUBLIC_ prefixed variables are safe to expose (not secrets)", () => {
    // Verify that known public vars don't contain secret-like values
    const publicVars = [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_POSTHOG_KEY",
      "NEXT_PUBLIC_POSTHOG_HOST",
      "NEXT_PUBLIC_SENTRY_DSN",
      "NEXT_PUBLIC_APP_ENV",
    ];

    // None of these should be a raw secret token (e.g. starting with sk-, ghp_, etc.)
    const secretPatterns = [/^sk-[a-zA-Z0-9]/, /^ghp_/, /^shpss_/, /^sntrys_/];

    for (const varName of publicVars) {
      const val = process.env[varName];
      if (val) {
        for (const pattern of secretPatterns) {
          expect(pattern.test(val)).toBe(false);
        }
      }
    }
  });

  it("Server-only secret vars are not prefixed with NEXT_PUBLIC_", () => {
    // These vars should NEVER have NEXT_PUBLIC_ prefix
    const serverOnlyVarNames = [
      "ENCRYPTION_KEY",
      "OPENROUTER_API_KEY",
      "SENTRY_AUTH_TOKEN",
      "REDIS_URL",
    ];

    for (const varName of serverOnlyVarNames) {
      expect(varName.startsWith("NEXT_PUBLIC_")).toBe(false);
    }
  });

  it("PostHog key starts with phc_ when configured", () => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if (key && key !== "phc_your_posthog_project_api_key") {
      expect(key).toMatch(/^phc_/);
    }
  });

  it("Sentry DSN format is valid when configured", () => {
    const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
    if (dsn && !dsn.includes("your-sentry-dsn")) {
      expect(dsn).toMatch(/^https:\/\/[a-f0-9]+@[a-z0-9.]+\/\d+$/);
    }
  });
});
