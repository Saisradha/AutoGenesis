/**
 * Sentry Server-Side Configuration
 *
 * Initializes Sentry for Next.js server-side rendering and API route monitoring.
 *
 * SECURITY:
 * - SENTRY_DSN is read from environment variables.
 * - Sensitive user authentication headers and AI generation prompt/code contents
 *   are redacted prior to transmission to Sentry.
 */
import * as Sentry from "@sentry/nextjs";

const SENTRY_DSN = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;

if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,

    environment: process.env.APP_ENV || process.env.NODE_ENV || "development",
    release: process.env.RELEASE_VERSION || undefined,

    // Conservative server-side tracing: 10% in production, 100% in development
    tracesSampleRate: process.env.APP_ENV === "production" ? 0.1 : 1.0,

    // Filter sensitive data before transmission
    beforeSend(event, hint) {
      const err = hint?.originalException;

      // Redact request body that may contain AI prompts or source code
      if (event.request?.data) {
        const data = event.request.data as Record<string, unknown>;
        const sanitized: Record<string, unknown> = {};
        for (const key of Object.keys(data)) {
          if (
            ["prompt", "content", "code", "password", "token", "secret", "key", "credential"].some((s) =>
              key.toLowerCase().includes(s)
            )
          ) {
            sanitized[key] = "[REDACTED]";
          } else {
            sanitized[key] = data[key];
          }
        }
        event.request.data = sanitized;
      }

      // Strip authentication headers
      if (event.request?.headers) {
        const sanitized = { ...event.request.headers };
        delete sanitized["authorization"];
        delete sanitized["cookie"];
        delete sanitized["x-api-key"];
        event.request.headers = sanitized;
      }

      // Ignore expected network disconnects / DNS timeouts
      if (err instanceof Error) {
        const msg = err.message || "";
        if (
          msg.includes("DNS_PROBE_FINISHED_NXDOMAIN") ||
          msg.includes("ENOTFOUND") ||
          (msg.includes("fetch") && msg.includes("supabase"))
        ) {
          return null;
        }
      }

      return event;
    },
  });
}
