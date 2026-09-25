/**
 * AutoGenesis — Structured Error Reporting Utility
 *
 * Provides a safe, consistent interface for capturing errors in Sentry
 * with appropriate context. All functions degrade gracefully when Sentry
 * is not configured (missing DSN) — they log to console instead.
 *
 * SECURITY RULES enforced in this module:
 * - Never include passwords, tokens, API keys, session data, or user PII.
 * - Source code, prompts, and generated content are always redacted.
 * - Only stable internal user IDs (not emails or names) are set as user context.
 */

import * as Sentry from "@sentry/nextjs";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ErrorContext {
  /** Operation label for grouping (e.g. "orchestrate", "applyChanges") */
  operation: string;
  /** Optional project ID for correlation — never a project name or content */
  projectId?: string;
  /** Correlation / request ID if available */
  correlationId?: string;
  /** Additional safe key-value metadata (no secrets) */
  extra?: Record<string, string | number | boolean>;
}

export interface AuthErrorContext {
  operation: "signInWithPassword" | "signInWithOAuth" | "signUp" | "signOut" | "getUser";
  provider?: "google" | "github" | "email" | "phone";
  /** HTTP status code from the auth service, if available */
  statusCode?: number;
  /** Supabase error code (non-sensitive, e.g. "invalid_credentials") */
  errorCode?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const isSentryEnabled = (): boolean => {
  return !!(
    process.env.NEXT_PUBLIC_SENTRY_DSN ||
    (typeof window === "undefined" && process.env.SENTRY_DSN)
  );
};

/** Sanitize user context — only include stable opaque ID, never email/name */
export function setSentryUser(userId: string | null): void {
  if (!isSentryEnabled()) return;

  if (userId) {
    Sentry.setUser({ id: userId });
  } else {
    Sentry.setUser(null);
  }
}

/** Clear Sentry user context on logout */
export function clearSentryUser(): void {
  if (!isSentryEnabled()) return;
  Sentry.setUser(null);
}

// ─── Core Capture Functions ───────────────────────────────────────────────────

/**
 * Capture an unexpected application error with structured context.
 *
 * Safe to call anywhere — fails silently if Sentry is not configured.
 */
export function captureAppError(error: unknown, ctx: ErrorContext): void {
  if (!isSentryEnabled()) {
    console.error(`[${ctx.operation}] Error:`, error);
    return;
  }

  Sentry.withScope((scope) => {
    scope.setTag("operation", ctx.operation);

    if (ctx.projectId) {
      scope.setTag("project_id", ctx.projectId);
    }

    if (ctx.correlationId) {
      scope.setTag("correlation_id", ctx.correlationId);
    }

    if (ctx.extra) {
      scope.setExtras(ctx.extra as Record<string, unknown>);
    }

    Sentry.captureException(error);
  });
}

/**
 * Capture an authentication-related error.
 * Never includes user credentials or session tokens.
 */
export function captureAuthError(error: unknown, ctx: AuthErrorContext): void {
  if (!isSentryEnabled()) {
    console.error(`[auth:${ctx.operation}] Error:`, error);
    return;
  }

  Sentry.withScope((scope) => {
    scope.setTag("operation", `auth.${ctx.operation}`);
    scope.setTag("auth.domain", "authentication");

    if (ctx.provider) scope.setTag("auth.provider", ctx.provider);
    if (ctx.statusCode) scope.setTag("auth.status_code", String(ctx.statusCode));
    if (ctx.errorCode) scope.setTag("auth.error_code", ctx.errorCode);

    Sentry.captureException(error);
  });
}

/**
 * Capture an AI orchestration / generation error.
 * Source code, prompts, and generated content are never included.
 */
export function captureAIError(
  error: unknown,
  projectId: string,
  operation: "orchestrate" | "apply-changes" | "undo" | "plan" | "generate" | "retry",
  extra?: { retryCount?: number; agentMode?: string; correlationId?: string }
): void {
  if (!isSentryEnabled()) {
    console.error(`[ai:${operation}] Error for project ${projectId}:`, error);
    return;
  }

  Sentry.withScope((scope) => {
    scope.setTag("operation", `ai.${operation}`);
    scope.setTag("ai.domain", "generation");
    scope.setTag("project_id", projectId);

    if (extra?.retryCount !== undefined) {
      scope.setTag("ai.retry_count", String(extra.retryCount));
    }
    if (extra?.agentMode) {
      scope.setTag("ai.agent_mode", extra.agentMode);
    }
    if (extra?.correlationId) {
      scope.setTag("correlation_id", extra.correlationId);
    }

    Sentry.captureException(error);
  });
}

/**
 * Capture a database / Supabase operation error.
 * Never includes row data, user content, or query parameters.
 */
export function captureDBError(
  error: unknown,
  table: string,
  operation: "select" | "insert" | "update" | "delete" | "upsert" | "rpc"
): void {
  if (!isSentryEnabled()) {
    console.error(`[db:${table}:${operation}] Error:`, error);
    return;
  }

  Sentry.withScope((scope) => {
    scope.setTag("operation", `db.${operation}`);
    scope.setTag("db.table", table);
    scope.setTag("db.domain", "supabase");

    Sentry.captureException(error);
  });
}

/**
 * Capture a workspace / project workflow error.
 */
export function captureWorkspaceError(
  error: unknown,
  projectId: string,
  operation: string,
  extra?: Record<string, string | number | boolean>
): void {
  if (!isSentryEnabled()) {
    console.error(`[workspace:${operation}] Error for project ${projectId}:`, error);
    return;
  }

  Sentry.withScope((scope) => {
    scope.setTag("operation", `workspace.${operation}`);
    scope.setTag("project_id", projectId);

    if (extra) scope.setExtras(extra as Record<string, unknown>);

    Sentry.captureException(error);
  });
}

/**
 * Add a breadcrumb for an important application event.
 * Useful for reconstructing what happened before an error.
 */
export function addSentryBreadcrumb(
  message: string,
  category: string,
  level: "info" | "warning" | "error" = "info",
  data?: Record<string, string | number | boolean>
): void {
  if (!isSentryEnabled()) return;

  Sentry.addBreadcrumb({
    message,
    category,
    level,
    data,
    timestamp: Date.now() / 1000,
  });
}

/**
 * Manually send a test event to verify Sentry is configured correctly.
 * Only call this in development/staging — never in production automatically.
 */
export function sendSentryTestEvent(): void {
  if (!isSentryEnabled()) {
    console.warn("[sentry] Sentry DSN not configured — test event not sent.");
    return;
  }

  Sentry.captureMessage("AutoGenesis Sentry integration test event", "info");
  console.info("[sentry] Test event sent to Sentry.");
}
