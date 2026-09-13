/**
 * Authentication Error Classification & Safe Diagnostic Logging
 *
 * Strict, privacy-preserving error classification and safe diagnostic logging
 * for Supabase authentication requests. NEVER exposes passwords, tokens,
 * cookies, or encryption secrets.
 */

export interface SafeDiagnosticPayload {
  operation: "signInWithPassword" | "signUp" | "signInWithOAuth" | "resetPassword" | "resendVerification";
  success: boolean;
  status?: number;
  code?: string;
  message?: string;
  hasUser?: boolean;
  hasSession?: boolean;
  isEmailConfirmed?: boolean;
}

export interface ClassifiedAuthError {
  type:
    | "invalid_credentials"
    | "email_not_confirmed"
    | "oauth_only"
    | "oauth_account_conflict"
    | "user_already_exists"
    | "timeout"
    | "network_offline"
    | "session_failure"
    | "generic";
  userMessage: string;
  rawMessage: string;
  status?: number;
  code?: string;
}

/**
 * Safely logs diagnostic details of an auth call to console.
 * Strictly prevents any token, password, credential, or secret from being logged.
 */
export function logSafeAuthDiagnostic(payload: SafeDiagnosticPayload): void {
  const sanitized = {
    operation: payload.operation,
    success: payload.success,
    status: payload.status ?? (payload.success ? 200 : undefined),
    code: payload.code ?? "none",
    message: payload.message ?? "none",
    hasUser: !!payload.hasUser,
    hasSession: !!payload.hasSession,
    isEmailConfirmed: payload.isEmailConfirmed ?? false,
    timestamp: new Date().toISOString(),
  };

  // Safe logging: Never includes passwords, tokens, cookies, or secrets
  console.log("[AutoGenesis Auth Diagnostic]", JSON.stringify(sanitized, null, 2));
}

/**
 * Classifies Supabase Auth error responses into specific user-facing messages
 * without collapsing every failure into a generic "Invalid email or password".
 */
export function classifyAuthError(err: unknown): ClassifiedAuthError {
  if (!err) {
    return {
      type: "generic",
      userMessage: "An unexpected error occurred during authentication. Please try again.",
      rawMessage: "",
    };
  }

  const errObj = typeof err === "object" && err !== null ? (err as Record<string, unknown>) : {};
  const status = typeof errObj.status === "number" ? errObj.status : undefined;
  const code = typeof errObj.code === "string" ? errObj.code : undefined;
  const rawMessage = (
    typeof errObj.message === "string" ? errObj.message : err instanceof Error ? err.message : String(err)
  ).trim();
  const lower = rawMessage.toLowerCase();

  // 1. Service Timeout (HTTP 504 Gateway Timeout, commonly SMTP failure)
  if (status === 504 || lower.includes("504") || lower.includes("gateway timeout") || lower.includes("timeout")) {
    return {
      type: "timeout",
      userMessage: "Authentication service request timed out. If you requested a password reset, the project email service may be unavailable. Please try again or sign in with GitHub/Google.",
      rawMessage,
      status: 504,
      code: code || "gateway_timeout",
    };
  }

  // 2. Network Unreachable
  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("load failed") ||
    lower.includes("fetch failed") ||
    lower.includes("enotfound") ||
    lower.includes("dns_probe")
  ) {
    return {
      type: "network_offline",
      userMessage: "Unable to reach the authentication service. Please check your internet connection and try again.",
      rawMessage,
      status,
      code: code || "network_error",
    };
  }

  // 3. Unconfirmed Email
  if (lower.includes("email not confirmed") || code === "email_not_confirmed") {
    return {
      type: "email_not_confirmed",
      userMessage: "Please verify your email before logging in. Check your inbox and spam folder for the verification link.",
      rawMessage,
      status: 400,
      code: "email_not_confirmed",
    };
  }

  // 4. Duplicate Account on Signup
  if (
    lower.includes("user already registered") ||
    lower.includes("user already exists") ||
    code === "user_already_exists"
  ) {
    return {
      type: "user_already_exists",
      userMessage: "An account with this email already exists. Please log in or use your registered social login button.",
      rawMessage,
      status: 422,
      code: "user_already_exists",
    };
  }

  // 5. Invalid Credentials / Account Provider Mismatch
  if (
    lower.includes("invalid login credentials") ||
    lower.includes("invalid credentials") ||
    code === "invalid_credentials"
  ) {
    return {
      type: "invalid_credentials",
      userMessage: "Invalid email or password. If this account was registered using Google or GitHub, please use the corresponding social login button.",
      rawMessage,
      status: 400,
      code: "invalid_credentials",
    };
  }

  // 6. OAuth Multiple Accounts Conflict (Supabase GoTrue identity linking conflict)
  if (
    lower.includes("multiple accounts with the same email address") ||
    lower.includes("linking domain detected") ||
    (lower.includes("multiple accounts") && lower.includes("linking"))
  ) {
    return {
      type: "oauth_account_conflict",
      userMessage:
        "Account Identity Conflict: Multiple user identities exist for this email address in Supabase (e.g. an email/password account and a social login). Supabase prevents merging them automatically for security.",
      rawMessage,
      status: status || 500,
      code: code || "oauth_account_conflict",
    };
  }

  // 7. Expired Session / Missing Token (Password reset or magic link expiration)
  if (
    lower.includes("auth session missing") ||
    lower.includes("session expired") ||
    lower.includes("token has expired") ||
    lower.includes("otp_expired") ||
    lower.includes("invalid or has expired") ||
    code === "session_expired" ||
    code === "otp_expired"
  ) {
    return {
      type: "session_failure",
      userMessage: "Your authentication session has expired or the link is invalid. Please request a new link.",
      rawMessage,
      status: status || 400,
      code: code || "session_expired",
    };
  }

  // 8. Generic Fallback (preserve raw message safely without sensitive tokens)
  return {
    type: "generic",
    userMessage: rawMessage || "Authentication failed. Please check your credentials and try again.",
    rawMessage,
    status,
    code,
  };
}
