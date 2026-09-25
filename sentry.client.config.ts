/**
 * Sentry Client-Side Configuration
 *
 * Initializes Sentry for browser-side error monitoring and performance tracing.
 * This file is auto-loaded by Next.js for client-side rendering.
 *
 * SECURITY: Never include passwords, tokens, API keys, or user PII in Sentry payloads.
 */
import * as Sentry from "@sentry/nextjs";

const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;

// Only initialize when a DSN is provided — app must start safely without Sentry
if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,

    // Environment label — distinguishes events from dev, staging, and production
    environment: process.env.NEXT_PUBLIC_APP_ENV || process.env.NODE_ENV || "development",

    // Release version for source-map correlation
    release: process.env.NEXT_PUBLIC_RELEASE_VERSION || undefined,

    // Conservative client-side trace sampling
    // 10% in production, 100% in development for debugging
    tracesSampleRate:
      process.env.NEXT_PUBLIC_APP_ENV === "production" ? 0.1 : 1.0,

    // Replay — record 5% of sessions, 100% of sessions with errors
    replaysSessionSampleRate: 0.05,
    replaysOnErrorSampleRate: 1.0,

    integrations: [
      Sentry.replayIntegration({
        // Never capture passwords, tokens, or auth form contents
        maskAllText: false,
        blockAllMedia: false,
        maskAllInputs: true, // Mask all inputs to avoid capturing sensitive form fields
      }),
    ],

    // Filter out noisy / non-actionable errors before sending
    beforeSend(event, hint) {
      const err = hint?.originalException;

      // Ignore Chrome extension errors (already filtered in layout.tsx but belt-and-suspenders)
      if (err instanceof Error) {
        const msg = err.message || "";
        const stack = err.stack || "";
        if (
          msg.includes("chrome-extension://") ||
          msg.includes("chrome: call method") ||
          stack.includes("chrome-extension://")
        ) {
          return null;
        }
      }

      // Ignore network errors that are expected during offline/Supabase-paused scenarios
      if (err instanceof TypeError && String(err.message).includes("Failed to fetch")) {
        // Only filter if it looks like a Supabase connectivity issue
        const stack = (err as any).stack || "";
        if (stack.includes("supabase") || stack.includes("updateSession")) {
          return null;
        }
      }

      // Strip sensitive fields from request headers
      if (event.request?.headers) {
        const sanitized = { ...event.request.headers };
        delete sanitized["authorization"];
        delete sanitized["cookie"];
        delete sanitized["x-api-key"];
        event.request.headers = sanitized;
      }

      return event;
    },

  });
}
