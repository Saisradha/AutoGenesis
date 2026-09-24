/**
 * AutoGenesis Redis Configuration
 * Centralized settings and constants for Redis connections, timeouts, retry policies, and TTLs.
 */

const REDIS_CONFIG = Object.freeze({
  KEY_PREFIX: "autogenesis",
  CONNECT_TIMEOUT_MS: 5000,
  COMMAND_TIMEOUT_MS: 3000,
  MAX_RECONNECT_RETRIES: 10,
  RECONNECT_BASE_DELAY_MS: 250,
  RECONNECT_MAX_DELAY_MS: 3000,
  PING_INTERVAL_MS: 30000,

  DEFAULT_TTLS: Object.freeze({
    GENERATION: 3600, // 1 hour for active/completed generation records
    PROJECT_LOCK: 120, // 2 minutes lock TTL for safe auto-expiry
    RATE_LIMIT_WINDOW: 60, // 60 seconds rate limit counter window
    MODEL_HEALTH_429: 60, // 60 seconds cooldown for 429 rate limits
    MODEL_HEALTH_404: 300, // 5 minutes cooldown for de-listed models
  }),
});

// Strict Server-Only Runtime Boundary Guard
if (typeof window !== "undefined") {
  throw new Error("SECURITY VIOLATION: Redis configuration must never be imported or executed in a client-side environment.");
}

function assertServerOnlyEnvironment() {
  if (typeof window !== "undefined") {
    throw new Error("SECURITY VIOLATION: Redis configuration must never be accessed from the browser.");
  }
  if (process.env.NEXT_PUBLIC_REDIS_URL) {
    throw new Error("SECURITY VIOLATION: NEXT_PUBLIC_REDIS_URL is strictly prohibited. Redis credentials must not be client-exposed.");
  }
}

/**
 * Returns sanitized Redis connection parameters.
 * Validates that credentials remain server-side only.
 */
function getRedisConfig() {
  assertServerOnlyEnvironment();
  const url = process.env.REDIS_URL || null;
  return {
    url,
    enabled: Boolean(url),
    ...REDIS_CONFIG,
  };
}

module.exports = {
  REDIS_CONFIG,
  getRedisConfig,
};
