import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  output: "standalone",
  // Don't advertise "Next.js" via the X-Powered-By response header.
  poweredByHeader: false,
  // Explicit for clarity; this is Next's default in production builds.
  compress: true,
  reactStrictMode: true,

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
        ],
      },
    ];
  },
  async rewrites() {
    const backendUrl =
      process.env.BACKEND_URL ||
      (process.env.NODE_ENV !== "production" ? "http://127.0.0.1:5000" : process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:5000");
    return {
      fallback: [
        {
          source: "/api/:path*",
          destination: `${backendUrl}/api/:path*`,
        },
        {
          source: "/workspaces/:path*",
          destination: `${backendUrl}/workspaces/:path*`,
        },
      ],
    };
  },
};

// Sentry Next.js plugin configuration
// Only active when NEXT_PUBLIC_SENTRY_DSN is set — safe to run without it
const sentryWebpackOptions = {
  // Suppress verbose Sentry CLI output during builds
  silent: true,

  // Organization and project from your Sentry dashboard
  org: process.env.SENTRY_ORG || "",
  project: process.env.SENTRY_PROJECT || "autogenesis",

  // Only upload source maps in CI/production when auth token is available
  authToken: process.env.SENTRY_AUTH_TOKEN,

  // Automatically instrument Next.js data fetching methods
  autoInstrumentServerFunctions: true,
  autoInstrumentMiddleware: true,
  autoInstrumentAppDirectory: true,

  // Disable Sentry plugin entirely when DSN is not configured
  disableServerWebpackPlugin: !process.env.NEXT_PUBLIC_SENTRY_DSN,
  disableClientWebpackPlugin: !process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Widen source map scope for accurate production stack traces
  widenClientFileUpload: true,

  // Hide source maps from the public /static directory
  hideSourceMaps: true,
};

export default withSentryConfig(nextConfig, sentryWebpackOptions);
