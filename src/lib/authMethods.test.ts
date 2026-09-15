import { describe, it, expect, vi } from "vitest";
import { classifyAuthError, logSafeAuthDiagnostic } from "@/lib/authErrorMapper";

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
    if (
      next.startsWith("/login") ||
      next.startsWith("/signup") ||
      next.startsWith("/forgot-password") ||
      next.startsWith("/auth")
    ) {
      return "/dashboard";
    }
    return next;
  }

  it("safely resolves valid relative redirect destinations", () => {
    expect(sanitizeNext("/dashboard?prompt=hello")).toBe("/dashboard?prompt=hello");
    expect(sanitizeNext("/workspace/proj-123")).toBe("/workspace/proj-123");
    expect(sanitizeNext("/workspace")).toBe("/workspace");
  });

  it("prevents open redirects and defaults to /dashboard on malicious paths", () => {
    expect(sanitizeNext("https://malicious.com")).toBe("/dashboard");
    expect(sanitizeNext("//malicious.com")).toBe("/dashboard");
    expect(sanitizeNext("javascript:alert(1)")).toBe("/dashboard");
    expect(sanitizeNext(null)).toBe("/dashboard");
  });

  it("prevents infinite redirect loops by rejecting auth routes as next destinations", () => {
    expect(sanitizeNext("/login")).toBe("/dashboard");
    expect(sanitizeNext("/signup")).toBe("/dashboard");
    expect(sanitizeNext("/forgot-password")).toBe("/dashboard");
    expect(sanitizeNext("/auth/callback")).toBe("/dashboard");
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

  // 4b. URL Query Sanitization when switching to clean manual login
  function cleanAuthUrl(rawUrl: string): string {
    const url = new URL(rawUrl, "http://localhost:3000");
    url.searchParams.delete("error");
    url.searchParams.delete("error_description");
    url.searchParams.delete("conflict");
    return `${url.pathname}${url.search ? url.search : ""}`;
  }

  it("strips error parameters from auth URL when switching to manual sign-in", () => {
    const dirtyUrl = "/login?error=exchange_failed&error_description=Multiple+accounts&next=/dashboard";
    const cleaned = cleanAuthUrl(dirtyUrl);
    expect(cleaned).toBe("/login?next=%2Fdashboard");
    expect(cleaned).not.toContain("error=");
    expect(cleaned).not.toContain("Multiple+accounts");
  });

  it("returns base /login when only error parameters were present", () => {
    const dirtyUrl = "/login?error=auth_callback_failed";
    const cleaned = cleanAuthUrl(dirtyUrl);
    expect(cleaned).toBe("/login");
  });

  // 5. Centralized Auth Error Classification Tests
  it("classifies invalid credentials with clear OAuth explanation without misleading signup prompt", () => {
    const res = classifyAuthError({
      message: "Invalid login credentials",
      status: 400,
      code: "invalid_credentials",
    });
    expect(res.type).toBe("invalid_credentials");
    expect(res.userMessage).toContain("Invalid email or password");
    expect(res.userMessage).toContain("Google or GitHub");
    expect(res.userMessage).not.toContain("Sign Up below to create an account");
  });

  it("classifies unconfirmed email correctly with verification instructions", () => {
    const res = classifyAuthError({
      message: "Email not confirmed",
      status: 400,
      code: "email_not_confirmed",
    });
    expect(res.type).toBe("email_not_confirmed");
    expect(res.userMessage).toContain("Please verify your email before logging in");
  });

  it("classifies duplicate account signup errors with recovery context", () => {
    const res = classifyAuthError({
      message: "User already registered",
      status: 422,
      code: "user_already_exists",
    });
    expect(res.type).toBe("user_already_exists");
    expect(res.userMessage).toContain("An account with this email already exists");
  });

  it("classifies HTTP 504 Gateway Timeout into service timeout notice", () => {
    const res = classifyAuthError({
      message: "{}",
      status: 504,
      code: undefined,
    });
    expect(res.type).toBe("timeout");
    expect(res.userMessage).toContain("Authentication service request timed out");
  });

  it("classifies network errors accurately", () => {
    const res = classifyAuthError(new Error("Failed to fetch"));
    expect(res.type).toBe("network_offline");
    expect(res.userMessage).toContain("Unable to reach the authentication service");
  });

  it("classifies GoTrue duplicate account linking domain error as oauth_account_conflict", () => {
    const res = classifyAuthError({
      message: "Multiple accounts with the same email address in the same linking domain detected: default",
      status: 500,
      code: "unexpected_failure",
    });
    expect(res.type).toBe("oauth_account_conflict");
    expect(res.userMessage).toContain("Account Identity Conflict");
    expect(res.userMessage).toContain("Multiple user identities exist for this email address");
  });

  // 6. Safe Diagnostic Logging Contract
  it("logs safe diagnostic telemetry without exposing passwords, tokens, or cookies", () => {
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    logSafeAuthDiagnostic({
      operation: "signInWithPassword",
      success: false,
      status: 400,
      code: "invalid_credentials",
      message: "Invalid login credentials",
      hasUser: false,
      hasSession: false,
      isEmailConfirmed: false,
    });

    expect(consoleSpy).toHaveBeenCalled();
    const loggedOutput = consoleSpy.mock.calls[0][1];
    const parsed = JSON.parse(loggedOutput);

    expect(parsed.operation).toBe("signInWithPassword");
    expect(parsed.status).toBe(400);
    expect(parsed.code).toBe("invalid_credentials");
    expect(parsed.hasUser).toBe(false);
    expect(parsed.hasSession).toBe(false);

    // Verify absolutely no sensitive keys exist in logged payload
    expect(parsed.password).toBeUndefined();
    expect(parsed.token).toBeUndefined();
    expect(parsed.access_token).toBeUndefined();
    expect(parsed.refresh_token).toBeUndefined();
    expect(parsed.cookie).toBeUndefined();
    expect(parsed.secret).toBeUndefined();

    consoleSpy.mockRestore();
  });

  // 7. Supabase enumeration detection
  function isExistingUserFromIdentities(user: { identities?: any[] } | null): boolean {
    return !!(user && Array.isArray(user.identities) && user.identities.length === 0);
  }

  it("detects existing user when Supabase obfuscates user enumeration with empty identities", () => {
    expect(isExistingUserFromIdentities({ identities: [] })).toBe(true);
    expect(isExistingUserFromIdentities({ identities: [{ provider: "email" }] })).toBe(false);
    expect(isExistingUserFromIdentities(null)).toBe(false);
  });

  // 8. Password recovery & reset password link verification
  it("classifies expired or invalid password reset tokens correctly", () => {
    const expiredRes = classifyAuthError({
      message: "Email link is invalid or has expired",
      code: "otp_expired",
      status: 400,
    });
    expect(expiredRes.userMessage).toBeTruthy();

    const sessionRes = classifyAuthError({
      message: "Auth session missing!",
      status: 400,
    });
    expect(sessionRes.type).toBe("session_failure");
    expect(sessionRes.userMessage).toContain("session has expired");
  });

  it("validates password length and match requirements for password updates", () => {
    function validateNewPassword(pw: string, confirmPw: string): { valid: boolean; error?: string } {
      if (!pw || pw.length < 6) return { valid: false, error: "Password must be at least 6 characters long." };
      if (pw !== confirmPw) return { valid: false, error: "Passwords do not match." };
      return { valid: true };
    }

    expect(validateNewPassword("short", "short").valid).toBe(false);
    expect(validateNewPassword("short", "short").error).toBe("Password must be at least 6 characters long.");
    expect(validateNewPassword("validPassword1", "differentPassword2").valid).toBe(false);
    expect(validateNewPassword("validPassword1", "differentPassword2").error).toBe("Passwords do not match.");
    expect(validateNewPassword("validPassword1", "validPassword1").valid).toBe(true);
  });
});
