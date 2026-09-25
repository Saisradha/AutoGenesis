/**
 * PostHog Analytics Provider
 *
 * Wraps the application to initialize PostHog client-side analytics.
 * Initialization is deferred to avoid blocking application startup.
 *
 * This component:
 * - Initializes PostHog safely using the public API key
 * - Separates development and production analytics
 * - Never sends analytics data when the key is missing
 * - Is resilient to PostHog service outages — never throws
 */
"use client";

import { useEffect } from "react";
import posthog from "posthog-js";

interface PostHogProviderProps {
  children: React.ReactNode;
}

// Public PostHog configuration — safe to expose in client bundle
const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://app.posthog.com";

let posthogInitialized = false;

export default function PostHogProvider({ children }: PostHogProviderProps) {
  useEffect(() => {
    // Only initialize once — React StrictMode double-invokes effects in dev
    if (posthogInitialized) return;
    if (!POSTHOG_KEY) {
      if (process.env.NODE_ENV === "development") {
        console.debug("[analytics] PostHog key not set — analytics disabled.");
      }
      return;
    }

    try {
      posthog.init(POSTHOG_KEY, {
        api_host: POSTHOG_HOST,

        // Capture pageviews automatically on route change
        capture_pageview: false, // We handle this manually for Next.js SPA routing

        // Respect user privacy preferences
        respect_dnt: true,

        // Disable session recording in development
        disable_session_recording: process.env.NEXT_PUBLIC_APP_ENV !== "production",

        // Bootstrap feature flags immediately
        bootstrap: {},

        // Persistence: localStorage for anonymous users
        persistence: "localStorage+cookie",

        // Autocapture: disabled to prevent accidentally capturing sensitive inputs
        autocapture: false,

        // Cross-subdomain tracking (not needed for single-domain app)
        cross_subdomain_cookie: false,

        // Loaded callback
        loaded: (ph) => {
          // In development, expose posthog for debugging in browser console
          if (process.env.NODE_ENV === "development") {
            (window as any).__posthog = ph;
            console.debug("[analytics] PostHog initialized in development mode.");
          }
        },
      });

      posthogInitialized = true;

      // Expose the initialized instance on window so analytics.ts can access it
      (window as any).posthog = posthog;
    } catch (err) {
      // Analytics initialization must never crash the application
      console.warn("[analytics] PostHog initialization failed (non-fatal):", err);
    }
  }, []);

  return <>{children}</>;
}
