/**
 * High-Performance API Cache Middleware
 * Provides in-memory caching with TTL for idempotent backend GET responses.
 */

const cacheStore = new Map();

function cacheMiddleware(durationSeconds = 60) {
  return (req, res, next) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    const key = req.originalUrl || req.url;
    const cached = cacheStore.get(key);

    if (cached && Date.now() < cached.expiresAt) {
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached.body);
    }

    const originalJson = res.json.bind(res);
    res.json = (body) => {
      cacheStore.set(key, {
        body,
        expiresAt: Date.now() + durationSeconds * 1000,
      });
      res.setHeader('X-Cache', 'MISS');
      return originalJson(body);
    };

    next();
  };
}

function clearCache() {
  cacheStore.clear();
}

module.exports = {
  cacheMiddleware,
  clearCache,
};
