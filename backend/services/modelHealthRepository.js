/**
 * Centralized Redis Repository for AI Model Health & Distributed Circuit Breakers.
 * Synchronizes 429 rate limit cooldowns and model outage states across all server instances.
 */

const { RedisKeys } = require("./redisKeys");
const { TTLS } = require("./redisTtl");
const { getRedisClient } = require("./redisService");
const structuredLogger = require("../middleware/structuredLogger");

class ModelHealthRepository {
  constructor(clientOrProvider = getRedisClient) {
    if (typeof clientOrProvider === "function") {
      this.getClient = clientOrProvider;
    } else if (clientOrProvider && typeof clientOrProvider.get === "function") {
      this.getClient = () => clientOrProvider;
    } else if (clientOrProvider && clientOrProvider.redisClient) {
      const target = clientOrProvider.redisClient;
      this.getClient = typeof target === "function" ? target : () => target;
    } else {
      this.getClient = getRedisClient;
    }
  }

  /**
   * Generates the Redis key for a model health state.
   */
  getKey(modelId) {
    const sanitizedId = String(modelId || "unknown").trim();
    return RedisKeys.modelHealth(sanitizedId);
  }

  /**
   * Fetches health record for a given AI model candidate.
   * @param {string} modelId - Model identifier string.
   * @returns {Promise<{ isHealthy: boolean, unhealthyUntil: number, failureCount: number, lastCode: string, lastError: string }>}
   */
  async getModelHealth(modelId) {
    if (!modelId) return { isHealthy: true, unhealthyUntil: 0, failureCount: 0 };
    const client = this.getClient();
    const key = this.getKey(modelId);

    try {
      const raw = await client.get(key);
      if (!raw) {
        return { isHealthy: true, unhealthyUntil: 0, failureCount: 0 };
      }

      const parsed = JSON.parse(raw);
      const now = Date.now();
      const isHealthy = !parsed.unhealthyUntil || parsed.unhealthyUntil <= now;

      return {
        isHealthy,
        unhealthyUntil: parsed.unhealthyUntil || 0,
        failureCount: parsed.failureCount || 0,
        lastCode: parsed.lastCode || "UNKNOWN",
        lastError: parsed.lastError || "",
      };
    } catch (err) {
      structuredLogger.warn("[ModelHealthRepo] Error fetching model health status", {
        extra: { modelId, error: err.message },
      });
      return { isHealthy: true, unhealthyUntil: 0, failureCount: 0 };
    }
  }

  /**
   * Fast check if a model candidate is currently healthy and eligible for execution.
   */
  async isModelAvailable(modelId) {
    const health = await this.getModelHealth(modelId);
    return health.isHealthy;
  }

  /**
   * Persists a model failure and activates distributed cooldown across all instances.
   * @param {string} modelId - Model identifier string.
   * @param {{ code: string, cooldownMs: number }} classification - Error classification.
   * @param {string} [errorMessage=""] - Optional error message text.
   * @returns {Promise<{ code: string, cooldownMs: number, unhealthyUntil: number, failureCount: number }>}
   */
  async recordFailure(modelId, classification, errorMessage = "") {
    if (!modelId) return { code: "UNKNOWN_ERROR", cooldownMs: 0, unhealthyUntil: 0, failureCount: 0 };
    const client = this.getClient();
    const key = this.getKey(modelId);

    const now = Date.now();
    const currentHealth = await this.getModelHealth(modelId);
    const failureCount = (currentHealth.failureCount || 0) + 1;
    const multiplier = Math.min(3, failureCount);
    const baseCooldownMs = classification.cooldownMs !== undefined ? classification.cooldownMs : 30000;
    const cooldownMs = baseCooldownMs * multiplier;
    const unhealthyUntil = now + cooldownMs;
    const ttlSeconds = Math.max(1, Math.ceil(cooldownMs / 1000));

    const record = {
      modelId,
      failureCount,
      unhealthyUntil,
      lastCode: classification.code || "UNKNOWN",
      lastError: errorMessage ? String(errorMessage).slice(0, 200) : classification.code,
      updatedAt: now,
    };

    try {
      await client.set(key, JSON.stringify(record), "EX", ttlSeconds);
      structuredLogger.warn("[ModelHealthRepo] Activated model cooldown across cluster", {
        extra: {
          modelId,
          code: classification.code,
          cooldownSeconds: Math.ceil(cooldownMs / 1000),
          failureCount,
        },
      });
    } catch (err) {
      structuredLogger.warn("[ModelHealthRepo] Failed to persist model failure in Redis", {
        extra: { modelId, error: err.message },
      });
    }

    return {
      code: classification.code,
      cooldownMs,
      unhealthyUntil,
      failureCount,
    };
  }

  /**
   * Resets model circuit breaker state (manually or upon confirmed success).
   */
  async resetModelHealth(modelId) {
    if (!modelId) return true;
    const client = this.getClient();
    const key = this.getKey(modelId);
    try {
      await client.del(key);
      return true;
    } catch (err) {
      structuredLogger.warn("[ModelHealthRepo] Error resetting model health", {
        extra: { modelId, error: err.message },
      });
      return false;
    }
  }
}

const defaultModelHealthRepository = new ModelHealthRepository();

module.exports = {
  ModelHealthRepository,
  modelHealthRepository: defaultModelHealthRepository,
};
