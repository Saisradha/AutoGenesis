/**
 * Centralized Redis Repository for Distributed Rate Limiting.
 * Manages atomic quota counting, sliding/fixed window TTLs, and cross-instance rate checks.
 */

const { RedisKeys } = require("./redisKeys");
const { TTLS } = require("./redisTtl");
const redisService = require("./redisService");
const { structuredLogger } = require("../middleware/structuredLogger");

class RateLimitRepository {
  constructor(clientOrProvider = () => redisService.getClient()) {
    if (typeof clientOrProvider === "function") {
      this.getClient = clientOrProvider;
    } else if (clientOrProvider && typeof clientOrProvider.get === "function") {
      this.getClient = () => clientOrProvider;
    } else if (clientOrProvider && clientOrProvider.redisClient) {
      const target = clientOrProvider.redisClient;
      this.getClient = typeof target === "function" ? target : () => target;
    } else {
      this.getClient = () => redisService.getClient();
    }
  }

  /**
   * Generates the namespaced Redis key for an identifier and scope.
   * @param {string} identifier - Client IP, user ID, or token
   * @param {string} scope - Rate limiter namespace (e.g. 'global', 'orchestrate', 'auth')
   */
  getKey(identifier, scope = "global") {
    const sanitizedId = String(identifier || "anonymous").trim();
    return RedisKeys.rateLimit(`${scope}:${sanitizedId}`);
  }

  /**
   * Fetches the current usage count and TTL without incrementing.
   */
  async getStatus(identifier, scope = "global") {
    const client = this.getClient();
    const key = this.getKey(identifier, scope);

    try {
      const countRaw = await client.get(key);
      const count = parseInt(countRaw || "0", 10);
      const ttlSec = await client.ttl(key);

      return {
        count: isNaN(count) ? 0 : count,
        ttlRemainingSeconds: ttlSec > 0 ? ttlSec : 0,
        isExpired: !countRaw || ttlSec <= 0,
      };
    } catch (err) {
      structuredLogger.warn("[RateLimitRepository] Error fetching rate status", {
        extra: { identifier, scope, error: err.message },
      });
      return { count: 0, ttlRemainingSeconds: 0, isExpired: true };
    }
  }

  /**
   * Resets or clears the rate limit counter for an identifier.
   */
  async reset(identifier, scope = "global") {
    const client = this.getClient();
    const key = this.getKey(identifier, scope);
    try {
      await client.del(key);
      return true;
    } catch (err) {
      structuredLogger.warn("[RateLimitRepository] Error resetting rate counter", {
        extra: { identifier, scope, error: err.message },
      });
      return false;
    }
  }
}

const defaultRateLimitRepository = new RateLimitRepository();

module.exports = {
  RateLimitRepository,
  rateLimitRepository: defaultRateLimitRepository,
};
