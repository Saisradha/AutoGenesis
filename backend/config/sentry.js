/**
 * Sentry Backend Configuration for AutoGenesis Express Server
 *
 * Configures error tracking and performance tracing for Node.js/Express.
 * All DSN credentials are read from environment variables (SENTRY_DSN).
 *
 * SECURITY: All sensitive authentication tokens, API keys, and prompt/code contents
 * are scrubbed in beforeSend prior to transmission.
 */

const Sentry = require("@sentry/node");

const SENTRY_DSN = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;

function initSentry() {
  if (!SENTRY_DSN) {
    console.log("[Sentry Backend] No SENTRY_DSN configured. Error tracking disabled.");
    return false;
  }

  Sentry.init({
    dsn: SENTRY_DSN,
    environment: process.env.APP_ENV || process.env.NODE_ENV || "development",
    release: process.env.RELEASE_VERSION || "autogenesis-backend@2.0.0",

    // Sample rate: 10% in production, 100% in development/staging
    tracesSampleRate: process.env.APP_ENV === "production" ? 0.1 : 1.0,

    // Scrub sensitive data from error reports
    beforeSend(event, hint) {
      // 1. Scrub headers
      if (event.request?.headers) {
        const sanitizedHeaders = { ...event.request.headers };
        const sensitiveHeaders = [
          "authorization",
          "cookie",
          "x-api-key",
          "openrouter-api-key",
          "openai-api-key",
          "supabase-service-role-key",
        ];
        for (const h of sensitiveHeaders) {
          if (sanitizedHeaders[h]) {
            sanitizedHeaders[h] = "[REDACTED]";
          }
        }
        event.request.headers = sanitizedHeaders;
      }

      // 2. Scrub request data / body
      if (event.request?.data) {
        try {
          const raw = typeof event.request.data === "string" 
            ? JSON.parse(event.request.data) 
            : { ...event.request.data };

          const sensitiveKeys = [
            "prompt",
            "code",
            "content",
            "token",
            "secret",
            "key",
            "password",
            "credential",
            "apiKey",
            "openRouterApiKey",
          ];

          for (const k of Object.keys(raw)) {
            if (sensitiveKeys.some((s) => k.toLowerCase().includes(s.toLowerCase()))) {
              raw[k] = "[REDACTED]";
            }
          }
          event.request.data = raw;
        } catch {
          // If body is raw non-JSON string, truncate to avoid leaking code/prompts
          if (typeof event.request.data === "string" && event.request.data.length > 100) {
            event.request.data = "[TRUNCATED_PAYLOAD]";
          }
        }
      }

      return event;
    },
  });

  console.log("[Sentry Backend] Initialized successfully.");
  return true;
}

function isSentryEnabled() {
  return Boolean(SENTRY_DSN);
}

/**
 * Manually capture an error with safe context.
 */
function captureBackendError(err, context = {}) {
  if (!isSentryEnabled()) {
    return;
  }

  Sentry.withScope((scope) => {
    if (context.category) scope.setTag("error.category", context.category);
    if (context.route) scope.setTag("http.route", context.route);
    if (context.projectId) scope.setTag("project_id", context.projectId);
    if (context.userId && context.userId !== "anonymous") {
      // Set opaque user ID
      scope.setUser({ id: String(context.userId) });
    }

    if (context.extra) {
      scope.setExtras(context.extra);
    }

    Sentry.captureException(err);
  });
}

/**
 * Send a verification test event to Sentry.
 */
function sendBackendTestEvent() {
  if (!isSentryEnabled()) {
    throw new Error("Cannot send test event: SENTRY_DSN is not configured.");
  }

  const testError = new Error("AutoGenesis Backend Sentry Verification Event");
  testError.name = "AutoGenesisVerificationError";

  Sentry.withScope((scope) => {
    scope.setTag("test_event", "true");
    scope.setTag("component", "backend-express");
    scope.setExtra("timestamp", new Date().toISOString());
    Sentry.captureException(testError);
  });

  return { success: true, message: "Test event dispatched to Sentry backend." };
}

module.exports = {
  initSentry,
  isSentryEnabled,
  captureBackendError,
  sendBackendTestEvent,
  Sentry,
};
