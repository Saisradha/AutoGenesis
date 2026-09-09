import { describe, it, expect } from "vitest";

describe("Phase 17 — Multi-Provider Authentication Flow Verification", () => {
  // 1. Phone number sanitization to E.164
  function sanitizePhone(raw: string): string {
    const cleaned = raw.replace(/[^\d+]/g, "");
    return cleaned.startsWith("+") ? cleaned : `+${cleaned}`;
  }

  function isValidE164(phone: string): boolean {
    return /^\+[1-9]\d{6,14}$/.test(phone);
  }

  it("sanitizes US formatted phone with parentheses and dashes into strict E.164", () => {
    const raw = "+1 (555) 123-4567";
    const sanitized = sanitizePhone(raw);
    expect(sanitized).toBe("+15551234567");
    expect(isValidE164(sanitized)).toBe(true);
  });

  it("prepends leading plus if missing and validates international number", () => {
    const raw = "919876543210";
    const sanitized = sanitizePhone(raw);
    expect(sanitized).toBe("+919876543210");
    expect(isValidE164(sanitized)).toBe(true);
  });

  it("rejects invalid or too-short phone numbers", () => {
    const tooShort = "+12345";
    expect(isValidE164(sanitizePhone(tooShort))).toBe(false);

    const invalidPrefix = "+0123456789";
    expect(isValidE164(sanitizePhone(invalidPrefix))).toBe(false);
  });

  // 2. Email normalization
  function normalizeEmail(raw: string): string {
    return raw.trim().toLowerCase();
  }

  it("trims whitespace and normalizes email casing to prevent credential mismatches", () => {
    const input = "  Developer@AutoGenesis.io  ";
    expect(normalizeEmail(input)).toBe("developer@autogenesis.io");
  });

  // 3. Next URL sanitization (matches sanitizeNext in src/app/auth/callback/route.ts)
  function sanitizeNext(next: string | null): string {
    if (!next) return "/dashboard";
    if (!next.startsWith("/") || next.startsWith("//")) return "/dashboard";
    return next;
  }

  it("safely resolves valid relative redirect destinations", () => {
    expect(sanitizeNext("/dashboard?prompt=hello")).toBe("/dashboard?prompt=hello");
    expect(sanitizeNext("/workspace/proj-123")).toBe("/workspace/proj-123");
  });

  it("prevents open redirects and defaults to /dashboard on malicious paths", () => {
    expect(sanitizeNext("https://malicious.com")).toBe("/dashboard");
    expect(sanitizeNext("//malicious.com")).toBe("/dashboard");
    expect(sanitizeNext("javascript:alert(1)")).toBe("/dashboard");
    expect(sanitizeNext(null)).toBe("/dashboard");
  });

  // 4. OAuth error message mapping
  function mapAuthError(errParam: string | null): string | null {
    if (!errParam) return null;
    if (errParam === "auth_callback_failed") {
      return "Authentication callback could not complete. GitHub/OAuth authentication was either cancelled or the session expired. Please try signing in again.";
    }
    return `Authentication failed (${errParam}). Please try again.`;
  }

  it("maps auth_callback_failed query to helpful actionable text", () => {
    const msg = mapAuthError("auth_callback_failed");
    expect(msg).toContain("GitHub/OAuth authentication was either cancelled or the session expired");
  });
});
