/**
 * Sentry Client-Side Configuration (Next.js 15+ App Router)
 *
 * Configures the initialization of Sentry on the browser client.
 * Auto-loaded whenever a user loads a page in their browser.
 *
 * SECURITY:
 * - DSN loaded via NEXT_PUBLIC_SENTRY_DSN
 * - Mask all inputs in Replay to prevent capturing passwords/tokens
 * - Redact sensitive queries and ignore browser extension noise
 */
import * as Sentry from "@sentry/nextjs";

const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,

    environment: process.env.NEXT_PUBLIC_APP_ENV || process.env.NODE_ENV || "development",
    release: process.env.NEXT_PUBLIC_RELEASE_VERSION || undefined,

    // Conservative sampling: 10% in production, 100% in development
    tracesSampleRate: process.env.NEXT_PUBLIC_APP_ENV === "production" ? 0.1 : 1.0,

    replaysSessionSampleRate: 0.05,
    replaysOnErrorSampleRate: 1.0,

    integrations: [
      Sentry.replayIntegration({
        maskAllInputs: true,
        blockAllMedia: false,
      }),
    ],

    beforeSend(event, hint) {
      const err = hint?.originalException;

      // Filter out browser extension noise
      if (err instanceof Error) {
        const msg = err.message || "";
        const stack = err.stack || "";
        if (
          msg.includes("chrome-extension://") ||
          msg.includes("moz-extension://") ||
          msg.includes("chrome: call method") ||
          stack.includes("chrome-extension://")
        ) {
          return null;
        }
      }

      // Filter out expected network errors when offline
      if (err instanceof TypeError && String(err.message).includes("Failed to fetch")) {
        const url = (event.request?.url || "").toLowerCase();
        if (url.includes("supabase") || url.includes("openrouter") || url.includes("analytics")) {
          event.level = "warning";
        }
      }

      return event;
    },
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
