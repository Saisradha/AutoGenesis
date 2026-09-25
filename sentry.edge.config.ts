/**
 * Sentry Edge Runtime Configuration
 *
 * Initializes Sentry for Next.js middleware and edge API routes.
 * The edge runtime has a restricted subset of Node.js APIs.
 */
import * as Sentry from "@sentry/nextjs";

const SENTRY_DSN = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;

if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,

    environment: process.env.APP_ENV || process.env.NODE_ENV || "development",
    release: process.env.RELEASE_VERSION || undefined,

    // Minimal sampling at the edge — middleware runs on every request
    tracesSampleRate: process.env.APP_ENV === "production" ? 0.05 : 0.5,

    // Redact headers before sending
    beforeSend(event) {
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
