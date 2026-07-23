// Rate Limiter Middleware for API endpoints

const rateLimitStore = new Map();

/**
 * Creates a rate limiting middleware function
 * @param {Object} options - { windowMs: number, max: number, message: string }
 */
function createRateLimiter(options = {}) {
  const windowMs = options.windowMs || 60 * 1000; // default 1 min
  const max = options.max || 100; // default 100 requests per window
  const message = options.message || "Too many requests from this IP, please try again later.";

  // Cleanup stale keys periodically
  setInterval(() => {
    const now = Date.now();
    for (const [key, data] of rateLimitStore.entries()) {
      if (now > data.resetTime) {
        rateLimitStore.delete(key);
      }
    }
  }, windowMs).unref?.();

  return (req, res, next) => {
    const key = req.ip || req.headers["x-forwarded-for"] || "global_client";
    const now = Date.now();
    
    let record = rateLimitStore.get(key);
    
    if (!record || now > record.resetTime) {
      record = {
        count: 1,
        resetTime: now + windowMs
      };
      rateLimitStore.set(key, record);
    } else {
      record.count += 1;
    }

    res.setHeader("X-RateLimit-Limit", max);
    res.setHeader("X-RateLimit-Remaining", Math.max(0, max - record.count));
    res.setHeader("X-RateLimit-Reset", Math.ceil(record.resetTime / 1000));

    if (record.count > max) {
      return res.status(429).json({ error: message, retryAfter: Math.ceil((record.resetTime - now) / 1000) });
    }

    next();
  };
}

module.exports = { createRateLimiter };
