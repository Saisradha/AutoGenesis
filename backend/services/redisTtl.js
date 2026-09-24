/**
 * AutoGenesis Redis TTL & Expiration Utilities
 * Provides bounded TTL management, sliding window refreshes, and anti-thundering-herd jitter.
 */

const { REDIS_CONFIG } = require("../config/redis");

const TTLS = REDIS_CONFIG.DEFAULT_TTLS;

/**
 * Adds pseudo-random jitter (+/- pct) to avoid concurrent synchronized cache expirations.
 */
function addJitter(baseSeconds, jitterRatio = 0.1) {
  if (baseSeconds <= 0) return 0;
  const variance = baseSeconds * jitterRatio;
  const delta = (Math.random() * 2 - 1) * variance;
  return Math.max(1, Math.round(baseSeconds + delta));
}

/**
 * Safely applies an expiration to a key if the key exists.
 */
async function safeExpire(client, key, seconds) {
  if (!client || !key || !seconds || seconds <= 0) return false;
  try {
    const result = await client.expire(key, Math.round(seconds));
    return result === 1 || result === true;
  } catch (_) {
    return false;
  }
}

/**
 * Extends the TTL of an active key (used during generation heartbeat progress).
 */
async function extendTtl(client, key, additionalSeconds) {
  if (!client || !key || !additionalSeconds) return false;
  try {
    const currentTtl = await client.ttl(key);
    if (currentTtl < 0) {
      // Key has no TTL or does not exist
      if (currentTtl === -1) {
        return safeExpire(client, key, additionalSeconds);
      }
      return false;
    }
    const newTtl = Math.max(currentTtl, Math.round(additionalSeconds));
    return safeExpire(client, key, newTtl);
  } catch (_) {
    return false;
  }
}

module.exports = {
  TTLS,
  addJitter,
  safeExpire,
  extendTtl,
};
