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

// Sentry Next.js configuration
export default withSentryConfig(nextConfig, {
  // Sentry organization and project settings
  org: process.env.SENTRY_ORG || "autogenesis",
  project: process.env.SENTRY_PROJECT || "autogenesis",

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // Auth token for uploading source maps
  authToken: process.env.SENTRY_AUTH_TOKEN,

  // Upload a larger set of source maps for clearer stack traces
  widenClientFileUpload: true,

  // Route browser requests to Sentry through Next.js rewrite to circumvent ad-blockers
  tunnelRoute: "/monitoring",

  webpack: {
    // Enables automatic instrumentation of Vercel Cron Monitors
    automaticVercelMonitors: true,

    // Automatically tree-shake Sentry logger statements to reduce bundle size
    treeshake: {
      removeDebugLogging: true,
    },
  },
});
