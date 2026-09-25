/**
 * Next.js Instrumentation Hook
 *
 * This file is the official Next.js 15+ mechanism for initializing server-side
 * monitoring, tracing, and observability tools. It runs once per server startup.
 *
 * Sentry server and edge SDKs are initialized here to capture uncaught exceptions,
 * unhandled promise rejections, and performance spans across all server code.
 */

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Dynamically import server config to avoid bundling server code on the client
    await import("./sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

/**
 * Global error handler for the React Server Component error boundary.
 * This is the official Next.js 15+ hook that receives RSC render errors
 * and forwards them to Sentry.
 */
export const onRequestError = async (
  err: unknown,
  request: { path: string; method: string },
  context: { routeType: string }
) => {
  // Dynamically import Sentry to avoid bundling issues
  const { captureException } = await import("@sentry/nextjs");

  captureException(err, {
    extra: {
      path: request.path,
      method: request.method,
      routeType: context.routeType,
    },
  });
};
