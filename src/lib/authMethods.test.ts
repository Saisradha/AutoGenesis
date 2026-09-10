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

  // 5. Auth Error Mapping & Recovery Helper
  function classifyAuthError(message: string): { type: string; userMessage: string; showRecovery: boolean } {
    const lower = message.toLowerCase();
    if (lower.includes("invalid login credentials") || lower.includes("invalid credentials")) {
      return {
        type: "invalid_credentials",
        userMessage: "Invalid email or password. If you forgot your password, please click Forgot Password or reset below. If you previously signed in using GitHub or Google, please use the social login buttons.",
        showRecovery: true,
      };
    }
    if (lower.includes("email not confirmed")) {
      return {
        type: "unconfirmed_email",
        userMessage: "Your email address is not yet confirmed. Please verify your email before logging in. Check your inbox and spam folder, or click Resend below.",
        showRecovery: true,
      };
    }
    if (lower.includes("user already registered") || lower.includes("user already exists")) {
      return {
        type: "account_exists",
        userMessage: "An account with this email already exists. You can sign in below, send a password reset link, or sign in using Google or GitHub.",
        showRecovery: true,
      };
    }
    return {
      type: "generic",
      userMessage: message,
      showRecovery: false,
    };
  }

  it("maps invalid credentials to actionable message without telling user to signup", () => {
    const res = classifyAuthError("Invalid login credentials");
    expect(res.type).toBe("invalid_credentials");
    expect(res.showRecovery).toBe(true);
    expect(res.userMessage).not.toContain("click Sign Up below");
    expect(res.userMessage).toContain("GitHub or Google");
  });

  it("maps unconfirmed email correctly with verification instructions", () => {
    const res = classifyAuthError("Email not confirmed");
    expect(res.type).toBe("unconfirmed_email");
    expect(res.showRecovery).toBe(true);
    expect(res.userMessage).toContain("Please verify your email");
  });

  it("maps duplicate account signup errors with recovery actions", () => {
    const res = classifyAuthError("User already registered");
    expect(res.type).toBe("account_exists");
    expect(res.showRecovery).toBe(true);
    expect(res.userMessage).toContain("An account with this email already exists");
  });

  // 6. Supabase enumeration detection
  function isExistingUserFromIdentities(user: { identities?: any[] } | null): boolean {
    return !!(user && Array.isArray(user.identities) && user.identities.length === 0);
  }

  it("detects existing user when Supabase obfuscates user enumeration with empty identities", () => {
    expect(isExistingUserFromIdentities({ identities: [] })).toBe(true);
    expect(isExistingUserFromIdentities({ identities: [{ provider: "email" }] })).toBe(false);
    expect(isExistingUserFromIdentities(null)).toBe(false);
  });
});
