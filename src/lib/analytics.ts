/**
 * AutoGenesis — Analytics Event Definitions and Tracking Utility
 *
 * This is the single source of truth for all PostHog analytics events.
 * It defines:
 *   1. Event name constants (centralized naming convention)
 *   2. Event property schemas (typed, documented)
 *   3. The main `track()` function and user identification helpers
 *
 * PRIVACY RULES enforced in this module:
 * - Never send passwords, tokens, session data, or credentials.
 * - Never send source code, AI prompts, or generated content.
 * - Never send private project content or workspace file contents.
 * - Only send stable, opaque internal user IDs — never emails or names directly.
 * - Events must never block or throw — analytics failures are non-fatal.
 *
 * NAMING CONVENTION:
 * - Format: `domain:action` (snake_case for both parts)
 * - Domain examples: auth, project, ai_generation, workspace
 */

// ─── Event Name Constants ─────────────────────────────────────────────────────

export const ANALYTICS_EVENTS = {
  // Auth events
  USER_SIGNED_UP: "auth:user_signed_up",
  USER_LOGGED_IN: "auth:user_logged_in",
  USER_LOGGED_OUT: "auth:user_logged_out",
  AUTH_FAILED: "auth:auth_failed",

  // Project events
  PROJECT_CREATED: "project:created",
  PROJECT_OPENED: "project:opened",
  PROJECT_DELETED: "project:deleted",
  PROJECT_ARCHIVED: "project:archived",
  PROJECT_DUPLICATED: "project:duplicated",
  PROJECT_RENAMED: "project:renamed",
  PROJECT_STARRED: "project:starred",

  // AI generation events
  AI_GENERATION_STARTED: "ai_generation:started",
  AI_GENERATION_COMPLETED: "ai_generation:completed",
  AI_GENERATION_FAILED: "ai_generation:failed",
  AI_GENERATION_RETRIED: "ai_generation:retried",
  AI_CHANGES_APPLIED: "ai_generation:changes_applied",
  AI_CHANGES_UNDONE: "ai_generation:changes_undone",

  // Workspace events
  WORKSPACE_OPENED: "workspace:opened",
  WORKSPACE_FILE_VIEWED: "workspace:file_viewed",
  WORKSPACE_TERMINAL_USED: "workspace:terminal_used",
  WORKSPACE_DEPLOYED: "workspace:deployed",
  WORKSPACE_GIT_PUSHED: "workspace:git_pushed",

  // Feature usage
  FEATURE_SETTINGS_OPENED: "feature:settings_opened",
  FEATURE_BILLING_OPENED: "feature:billing_opened",
  FEATURE_FEEDBACK_SUBMITTED: "feature:feedback_submitted",
} as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

// ─── Event Property Schemas ───────────────────────────────────────────────────

export interface AuthEventProperties {
  provider?: "email" | "google" | "github" | "phone";
  error_code?: string; // Non-sensitive error code only, not message
  [key: string]: string | number | boolean | undefined;
}

export interface ProjectEventProperties {
  project_id: string;
  framework?: string;
  has_template?: boolean;
  tag_count?: number;
  [key: string]: string | number | boolean | undefined;
}

export interface AIGenerationEventProperties {
  project_id: string;
  agent_mode?: string;
  file_count?: number;
  retry_count?: number;
  duration_ms?: number;
  error_type?: string; // Generic error type, not message
  correlation_id?: string;
  [key: string]: string | number | boolean | undefined;
}

export interface WorkspaceEventProperties {
  project_id: string;
  file_language?: string;
  provider?: string;
  [key: string]: string | number | boolean | undefined;
}

// ─── PostHog Client Access ────────────────────────────────────────────────────

/**
 * Safely get the PostHog client instance.
 * Returns null when PostHog is not initialized (e.g., during SSR or when key is missing).
 */
function getPostHog() {
  if (typeof window === "undefined") return null;

  try {
    // posthog-js attaches itself to window when initialized
    const ph = (window as any).posthog;
    if (ph && typeof ph.capture === "function") return ph;
    return null;
  } catch {
    return null;
  }
}

// ─── Deduplication Guard ──────────────────────────────────────────────────────

// Track recently sent events to prevent duplicate firing from React re-renders
const recentEvents = new Map<string, number>();
const DEDUP_WINDOW_MS = 2000; // 2 seconds

function isDuplicate(eventName: string, dedupKey?: string): boolean {
  const key = dedupKey ? `${eventName}:${dedupKey}` : eventName;
  const lastSent = recentEvents.get(key);
  const now = Date.now();

  if (lastSent && now - lastSent < DEDUP_WINDOW_MS) {
    return true;
  }

  recentEvents.set(key, now);

  // Clean up old entries to prevent memory growth
  if (recentEvents.size > 100) {
    const cutoff = now - DEDUP_WINDOW_MS * 10;
    for (const [k, t] of recentEvents) {
      if (t < cutoff) recentEvents.delete(k);
    }
  }

  return false;
}

// ─── Core Tracking Functions ──────────────────────────────────────────────────

/**
 * Track an analytics event. Safe to call anywhere — never throws.
 *
 * @param eventName - Use a constant from ANALYTICS_EVENTS
 * @param properties - Event properties (no secrets, prompts, or user content)
 * @param dedupKey - Optional key to prevent duplicate events (e.g., projectId)
 */
export function track(
  eventName: AnalyticsEvent | string,
  properties?: Record<string, string | number | boolean | undefined>,
  dedupKey?: string
): void {
  // Development logging for visibility
  if (process.env.NODE_ENV === "development") {
    console.debug(`[analytics] ${eventName}`, properties);
  }

  // Skip during SSR
  if (typeof window === "undefined") return;

  // Skip if this exact event was fired very recently (React StrictMode double-render guard)
  if (isDuplicate(eventName, dedupKey)) return;

  try {
    const ph = getPostHog();
    if (!ph) return;

    // Remove undefined values before sending
    const cleanProps: Record<string, string | number | boolean> = {};
    if (properties) {
      for (const [k, v] of Object.entries(properties)) {
        if (v !== undefined) {
          cleanProps[k] = v;
        }
      }
    }

    ph.capture(eventName, {
      ...cleanProps,
      // Always include environment tag
      $app_env: process.env.NEXT_PUBLIC_APP_ENV || process.env.NODE_ENV || "development",
    });
  } catch (err) {
    // Analytics failures must never break the application
    if (process.env.NODE_ENV === "development") {
      console.warn("[analytics] Track error (non-fatal):", err);
    }
  }
}

/**
 * Identify an authenticated user by their stable internal ID.
 *
 * Only call after successful authentication — never on anonymous/guest users.
 * Never pass email, name, phone, or any PII as the identifier.
 *
 * @param userId - Stable internal user UUID from Supabase
 * @param traits - Optional non-sensitive user traits
 */
export function identifyUser(
  userId: string,
  traits?: { plan?: string; created_at?: string }
): void {
  if (typeof window === "undefined") return;

  try {
    const ph = getPostHog();
    if (!ph) return;

    ph.identify(userId, traits || {});
  } catch (err) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[analytics] Identify error (non-fatal):", err);
    }
  }
}

/**
 * Reset the analytics identity on logout.
 * Must be called when the user signs out to prevent cross-user data leakage.
 */
export function resetAnalyticsIdentity(): void {
  if (typeof window === "undefined") return;

  try {
    const ph = getPostHog();
    if (!ph) return;

    ph.reset();
  } catch (err) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[analytics] Reset error (non-fatal):", err);
    }
  }
}

// ─── Convenience Tracking Helpers ─────────────────────────────────────────────

/** Track user sign-up */
export function trackSignUp(provider: AuthEventProperties["provider"]): void {
  track(ANALYTICS_EVENTS.USER_SIGNED_UP, { provider }, `signup:${provider}`);
}

/** Track successful login */
export function trackLogin(provider: AuthEventProperties["provider"]): void {
  track(ANALYTICS_EVENTS.USER_LOGGED_IN, { provider }, `login:${provider}`);
}

/** Track logout — also resets PostHog identity */
export function trackLogout(): void {
  track(ANALYTICS_EVENTS.USER_LOGGED_OUT, {});
  resetAnalyticsIdentity();
}

/** Track project creation */
export function trackProjectCreated(props: ProjectEventProperties): void {
  track(ANALYTICS_EVENTS.PROJECT_CREATED, props, `project_created:${props.project_id}`);
}

/** Track AI generation started */
export function trackAIGenerationStarted(props: AIGenerationEventProperties): void {
  track(ANALYTICS_EVENTS.AI_GENERATION_STARTED, props, `ai_started:${props.project_id}:${props.correlation_id}`);
}

/** Track AI generation completed */
export function trackAIGenerationCompleted(props: AIGenerationEventProperties): void {
  track(ANALYTICS_EVENTS.AI_GENERATION_COMPLETED, props, `ai_completed:${props.project_id}:${props.correlation_id}`);
}

/** Track AI generation failed */
export function trackAIGenerationFailed(props: AIGenerationEventProperties): void {
  track(ANALYTICS_EVENTS.AI_GENERATION_FAILED, props);
}

/** Track AI generation retry */
export function trackAIGenerationRetried(props: AIGenerationEventProperties): void {
  track(ANALYTICS_EVENTS.AI_GENERATION_RETRIED, props);
}

/** Track workspace opened */
export function trackWorkspaceOpened(projectId: string): void {
  track(ANALYTICS_EVENTS.WORKSPACE_OPENED, { project_id: projectId }, `ws_opened:${projectId}`);
}
