// Rate Limiter Middleware for API endpoints - Phase 2 Distributed Redis Enhancement
const structuredLogger = require("./structuredLogger");

const DEFAULT_RATE_LIMIT_OPTIONS = {
  windowMs: 60 * 1000, // 1 minute default
  max: 100,            // 100 requests per window
  message: "Too many requests from this IP, please try again later.",
  scope: "global",
};

/**
 * Extracts normalized client identifier from request.
 */
function resolveClientIdentifier(req) {
  if (req.user && req.user.id) return `user_${req.user.id}`;
  const xForwardedFor = req.headers && req.headers["x-forwarded-for"];
  if (xForwardedFor) {
    const firstIp = String(xForwardedFor).split(",")[0].trim();
    if (firstIp) return firstIp;
  }
  return req.ip || req.connection?.remoteAddress || "global_client";
}

/**
 * Applies standard RFC rate limit headers to response.
 */
function setRateLimitHeaders(res, { limit, remaining, resetTimeMs }) {
  if (!res || typeof res.setHeader !== "function") return;
  res.setHeader("X-RateLimit-Limit", limit);
  res.setHeader("X-RateLimit-Remaining", Math.max(0, remaining));
  res.setHeader("X-RateLimit-Reset", Math.ceil(resetTimeMs / 1000));
}

const { rateLimitRepository } = require("../services/rateLimitRepository");

const rateLimitStore = new Map();

/**
 * Creates a rate limiting middleware function backed by Redis / distributed state
 * @param {Object} options - { windowMs: number, max: number, message: string, scope: string, repository: Object }
 */
function createRateLimiter(options = {}) {
  const windowMs = options.windowMs || DEFAULT_RATE_LIMIT_OPTIONS.windowMs;
  const max = options.max !== undefined ? options.max : DEFAULT_RATE_LIMIT_OPTIONS.max;
  const message = options.message || DEFAULT_RATE_LIMIT_OPTIONS.message;
  const scope = options.scope || DEFAULT_RATE_LIMIT_OPTIONS.scope;
  const repo = options.repository || rateLimitRepository;

  return async (req, res, next) => {
    const key = options.keyGenerator ? options.keyGenerator(req) : resolveClientIdentifier(req);
    try {
      const result = await repo.consume(key, { windowMs, max, scope });

      setRateLimitHeaders(res, {
        limit: result.limit,
        remaining: result.remaining,
        resetTimeMs: result.resetTimeMs,
      });

      if (!result.allowed) {
        return res.status(429).json({
          error: message,
          retryAfter: result.retryAfterSeconds,
        });
      }

      if (typeof next === "function") next();
    } catch (err) {
      structuredLogger.warn("[RateLimiter] Rate limiting error, allowing request through", {
        extra: { key, error: err.message },
      });
      if (typeof next === "function") next();
    }
  };
}

module.exports = {
  createRateLimiter,
  resolveClientIdentifier,
  setRateLimitHeaders,
  DEFAULT_RATE_LIMIT_OPTIONS,
};
