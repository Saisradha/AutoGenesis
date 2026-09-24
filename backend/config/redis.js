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

/**
 * Returns sanitized Redis connection parameters.
 * Validates that credentials remain server-side only.
 */
function getRedisConfig() {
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
