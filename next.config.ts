import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Don't advertise "Next.js" via the X-Powered-By response header.
  poweredByHeader: false,
  // Explicit for clarity; this is Next's default in production builds.
  compress: true,
  reactStrictMode: true,
};

export default nextConfig;
