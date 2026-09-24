/**
 * High-Performance API Cache Middleware (Phase 2 Distributed Redis)
 * Provides centralized caching with TTL for idempotent backend GET responses across instances.
 */

const { getRedisClient } = require("../services/redisService");
const { RedisKeys } = require("../services/redisKeys");
const structuredLogger = require("./structuredLogger");

function cacheMiddleware(durationSeconds = 60) {
  return async (req, res, next) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    const key = RedisKeys.raw(`cache:api:${req.originalUrl || req.url}`);
    const client = getRedisClient();

    try {
      const cached = await client.get(key);
      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        try {
          return res.json(JSON.parse(cached));
        } catch (_) {
          return res.send(cached);
        }
      }
    } catch (err) {
      structuredLogger.warn("[CacheMiddleware] Error reading from cache, proceeding to handler", {
        extra: { key, error: err.message },
      });
    }

    const originalJson = res.json.bind(res);
    res.json = (body) => {
      res.setHeader('X-Cache', 'MISS');
      try {
        client.set(key, JSON.stringify(body), "EX", durationSeconds).catch(() => {});
      } catch (_) {}
      return originalJson(body);
    };

    next();
  };
}

async function clearCache(pattern = "cache:api:*") {
  const client = getRedisClient();
  try {
    if (typeof client.del === "function") {
      const fullKey = RedisKeys.raw(pattern);
      await client.del(fullKey);
    }
  } catch (_) {}
}

module.exports = {
  cacheMiddleware,
  clearCache,
};
