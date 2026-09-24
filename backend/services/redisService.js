/**
 * AutoGenesis Centralized Redis Service
 * Manages singleton Redis client instance, connection state, and transparent in-memory fallback.
 */

const Redis = require("ioredis");
const { getRedisConfig } = require("../config/redis");
const structuredLogger = require("../middleware/structuredLogger");

// In-Memory fallback implementation for degraded mode & environments without Redis
class InMemoryRedisFallback {
  constructor() {
    this.store = new Map();
    this.ttls = new Map();
    this.isFallback = true;
  }

  _isExpired(key) {
    const expiry = this.ttls.get(key);
    if (expiry && expiry <= Date.now()) {
      this.store.delete(key);
      this.ttls.delete(key);
      return true;
    }
    return false;
  }

  async ping() {
    return "PONG";
  }

  async get(key) {
    if (this._isExpired(key)) return null;
    const val = this.store.get(key);
    return val !== undefined ? String(val) : null;
  }

  async set(key, value, ...args) {
    const isNx = args.some((a) => String(a).toUpperCase() === "NX");
    if (isNx && !this._isExpired(key) && this.store.has(key)) {
      return null;
    }
    this.store.set(key, value);
    const exIdx = args.findIndex((a) => String(a).toUpperCase() === "EX");
    if (exIdx !== -1 && exIdx + 1 < args.length) {
      const seconds = parseInt(args[exIdx + 1], 10);
      if (!isNaN(seconds)) {
        this.ttls.set(key, Date.now() + seconds * 1000);
      }
    }
    return "OK";
  }

  async setex(key, seconds, value) {
    this.store.set(key, value);
    this.ttls.set(key, Date.now() + seconds * 1000);
    return "OK";
  }

  async del(key) {
    const existed = this.store.has(key);
    this.store.delete(key);
    this.ttls.delete(key);
    return existed ? 1 : 0;
  }

  async expire(key, seconds) {
    if (!this.store.has(key) || this._isExpired(key)) return 0;
    this.ttls.set(key, Date.now() + seconds * 1000);
    return 1;
  }

  async ttl(key) {
    if (!this.store.has(key) || this._isExpired(key)) return -2;
    const expiry = this.ttls.get(key);
    if (!expiry) return -1;
    const remainingMs = expiry - Date.now();
    return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : -2;
  }

  async incr(key) {
    if (this._isExpired(key)) {
      this.store.delete(key);
      this.ttls.delete(key);
    }
    const curr = parseInt(this.store.get(key) || 0, 10);
    const next = isNaN(curr) ? 1 : curr + 1;
    this.store.set(key, next);
    return next;
  }

  async hset(key, fieldOrObj, maybeValue) {
    if (this._isExpired(key)) this.store.delete(key);
    let hash = this.store.get(key);
    if (!hash || typeof hash !== "object") {
      hash = {};
      this.store.set(key, hash);
    }

    if (typeof fieldOrObj === "object") {
      Object.assign(hash, fieldOrObj);
    } else {
      hash[fieldOrObj] = maybeValue;
    }
    return 1;
  }

  async hget(key, field) {
    if (this._isExpired(key)) return null;
    const hash = this.store.get(key);
    if (!hash || typeof hash !== "object") return null;
    const val = hash[field];
    return val !== undefined ? String(val) : null;
  }

  async hgetall(key) {
    if (this._isExpired(key)) return {};
    const hash = this.store.get(key);
    if (!hash || typeof hash !== "object") return {};
    return { ...hash };
  }

  async quit() {
    this.store.clear();
    this.ttls.clear();
    return "OK";
  }

  async disconnect() {
    return this.quit();
  }
}

let redisClient = null;
let inMemoryFallback = null;
let clientStatus = "uninitialized"; // uninitialized | connecting | ready | error | closed | fallback

/**
 * Initializes and returns the primary Redis client or in-memory fallback.
 */
function initRedisClient() {
  const config = getRedisConfig();

  if (!config.enabled) {
    if (!inMemoryFallback) {
      inMemoryFallback = new InMemoryRedisFallback();
    }
    clientStatus = "fallback";
    return inMemoryFallback;
  }

  if (redisClient) {
    return redisClient;
  }

  try {
    clientStatus = "connecting";
    redisClient = new Redis(config.url, {
      connectTimeout: config.CONNECT_TIMEOUT_MS,
      commandTimeout: config.COMMAND_TIMEOUT_MS,
      maxRetriesPerRequest: 3,
      enableOfflineQueue: true,
      retryStrategy(times) {
        if (times > config.MAX_RECONNECT_RETRIES) {
          structuredLogger.warn("[Redis] Maximum reconnection retries reached. Engaging fallback mode.", {
            retries: times,
          });
          return null; // Stop reconnecting, engage fallback
        }
        const delay = Math.min(
          config.RECONNECT_BASE_DELAY_MS * Math.pow(2, times - 1),
          config.RECONNECT_MAX_DELAY_MS
        );
        return delay;
      },
    });

    redisClient.on("connect", () => {
      clientStatus = "connecting";
      structuredLogger.info("[Redis] Socket connection established");
    });

    redisClient.on("ready", () => {
      clientStatus = "ready";
      structuredLogger.info("[Redis] Client ready to receive commands");
    });

    redisClient.on("error", (err) => {
      clientStatus = "error";
      structuredLogger.warn("[Redis] Client error observed", {
        extra: { error: sanitizeRedisError(err.message) },
      });
    });

    redisClient.on("close", () => {
      clientStatus = "closed";
      structuredLogger.warn("[Redis] Connection closed");
    });

    redisClient.on("reconnecting", (delay) => {
      clientStatus = "reconnecting";
      structuredLogger.info("[Redis] Reconnecting to server", { delay });
    });

    redisClient.on("end", () => {
      clientStatus = "closed";
      structuredLogger.warn("[Redis] Connection ended. Activating in-memory fallback.");
      if (!inMemoryFallback) {
        inMemoryFallback = new InMemoryRedisFallback();
      }
    });

    return redisClient;
  } catch (err) {
    structuredLogger.error("[Redis] Initialization error, falling back to in-memory store", {
      extra: { error: err.message },
    });
    if (!inMemoryFallback) {
      inMemoryFallback = new InMemoryRedisFallback();
    }
    clientStatus = "fallback";
    return inMemoryFallback;
  }
}

/**
 * Explicitly connects to Redis if configured.
 */
async function connectRedis() {
  const client = getRedisClient();
  if (client.isFallback) return client;
  if (clientStatus === "ready") return client;
  try {
    await client.connect?.();
  } catch (_) {}
  return client;
}

/**
 * Gracefully disconnects the Redis client.
 */
async function disconnectRedis() {
  if (redisClient) {
    try {
      await redisClient.quit();
    } catch (_) {
      try {
        redisClient.disconnect();
      } catch (_) {}
    }
    redisClient = null;
    clientStatus = "closed";
  }
  if (inMemoryFallback) {
    await inMemoryFallback.quit();
    inMemoryFallback = null;
    clientStatus = "closed";
  }
}

/**
 * Returns the active Redis client or in-memory fallback.
 */
function getRedisClient() {
  if (!redisClient && !inMemoryFallback) {
    return initRedisClient();
  }
  if (clientStatus === "fallback" || clientStatus === "closed") {
    if (!inMemoryFallback) {
      inMemoryFallback = new InMemoryRedisFallback();
    }
    return inMemoryFallback;
  }
  return redisClient || inMemoryFallback;
}

/**
 * Checks if the service is currently operating in degraded mode.
 */
function isDegradedMode() {
  return Boolean(clientStatus === "fallback" || clientStatus === "closed" || inMemoryFallback !== null);
}

/**
 * Manually forces degraded in-memory mode (e.g. during detected upstream outage).
 */
function forceDegradedMode() {
  clientStatus = "fallback";
  if (!inMemoryFallback) {
    inMemoryFallback = new InMemoryRedisFallback();
  }
  structuredLogger.warn("[Redis] Forced transition to degraded in-memory mode");
  return inMemoryFallback;
}

/**
 * Attempts to restore connection to primary Redis server after degraded mode.
 */
async function resumeRedisMode() {
  const config = getRedisConfig();
  if (!config.enabled) {
    return { reconnected: false, status: "fallback", message: "REDIS_URL not configured" };
  }

  const start = Date.now();
  try {
    if (redisClient) {
      if (typeof redisClient.connect === "function" && (redisClient.status === "wait" || redisClient.status === "close")) {
        await redisClient.connect();
      }
      const pong = await redisClient.ping();
      if (pong === "PONG") {
        clientStatus = "ready";
        structuredLogger.info("[Redis] Reconnected successfully to primary Redis cluster", {
          latencyMs: Date.now() - start,
        });
        return { reconnected: true, status: "ready", latencyMs: Date.now() - start };
      }
    } else {
      initRedisClient();
      return { reconnected: true, status: clientStatus, latencyMs: Date.now() - start };
    }
  } catch (err) {
    structuredLogger.warn("[Redis] Failed to resume primary Redis mode, maintaining degraded state", {
      extra: { error: err.message },
    });
    return { reconnected: false, status: clientStatus, error: err.message };
  }
}

/**
 * Returns current status of Redis connection.
 */
function getRedisStatus() {
  return {
    status: clientStatus,
    isFallback: Boolean(!redisClient || clientStatus === "fallback"),
    isReady: clientStatus === "ready" || clientStatus === "fallback",
  };
}

/**
 * Verifies Redis health via active PING and measures roundtrip latency.
 */
async function checkRedisHealth() {
  const start = Date.now();
  try {
    const client = getRedisClient();
    const pong = await client.ping();
    const latencyMs = Date.now() - start;
    const isFallback = Boolean(client.isFallback || clientStatus === "fallback");
    return {
      status: pong === "PONG" ? "ok" : "degraded",
      connected: !isFallback && clientStatus === "ready",
      isFallback,
      latencyMs,
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    return {
      status: "down",
      connected: false,
      isFallback: true,
      error: sanitizeRedisError(err.message),
      latencyMs: Date.now() - start,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Redacts passwords and sensitive tokens from Redis connection and command errors.
 */
function sanitizeRedisError(errOrMessage) {
  if (!errOrMessage) return "";
  const str = typeof errOrMessage === "object" ? errOrMessage.message || "" : String(errOrMessage);
  return str
    .replace(/(redis[s]?:\/\/[^:]*:)([^@]+)(@)/gi, "$1[REDACTED]$3")
    .replace(/AUTH\s+[^\s]+/gi, "AUTH [REDACTED]");
}

/**
 * Creates dedicated Pub and Sub clients for Socket.IO Redis adapter.
 */
function createPubSubClients() {
  const config = getRedisConfig();
  if (!config.enabled) {
    return null;
  }
  const pubClient = new Redis(config.url, {
    connectTimeout: config.CONNECT_TIMEOUT_MS,
    commandTimeout: config.COMMAND_TIMEOUT_MS,
    maxRetriesPerRequest: 3,
    lazyConnect: true,
  });
  const subClient = pubClient.duplicate();
  return { pubClient, subClient };
}

module.exports = {
  initRedisClient,
  getRedisClient,
  getRedisStatus,
  connectRedis,
  disconnectRedis,
  checkRedisHealth,
  createPubSubClients,
  isDegradedMode,
  forceDegradedMode,
  resumeRedisMode,
  sanitizeRedisError,
  InMemoryRedisFallback,
};
