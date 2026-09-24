/**
 * AutoGenesis Distributed Project Lock Service
 * Coordinates mutual exclusion across distributed instances for project file mutations.
 */

const crypto = require("crypto");
const { getRedisClient } = require("./redisService");
const { RedisKeys } = require("./redisKeys");
const { TTLS } = require("./redisTtl");
const structuredLogger = require("../middleware/structuredLogger");

function generateOwnerToken() {
  return `${Date.now()}_${crypto.randomUUID()}`;
}

function serializeLockValue(ownerToken, metadata = {}) {
  return JSON.stringify({
    ownerToken,
    acquiredAt: Date.now(),
    ...metadata,
  });
}

function parseLockValue(rawVal) {
  if (!rawVal) return null;
  try {
    const parsed = JSON.parse(rawVal);
    if (parsed && typeof parsed === "object" && parsed.ownerToken) {
      return parsed;
    }
  } catch (_) {}
  // Backward compatibility with raw token strings
  return { ownerToken: String(rawVal), acquiredAt: Date.now() };
}

class ProjectLockService {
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
   * Retrieves inspection info about a project lock if currently held.
   */
  async getLockInfo(projectId) {
    if (!projectId) return { isLocked: false };
    const client = this.getClient();
    const lockKey = RedisKeys.projectLock(projectId);
    try {
      const raw = await client.get(lockKey);
      if (!raw) return { isLocked: false };
      const parsed = parseLockValue(raw);
      const ttlRemainingSeconds = await client.ttl(lockKey);
      return {
        isLocked: true,
        projectId,
        ownerToken: parsed?.ownerToken,
        ttlRemainingSeconds: ttlRemainingSeconds > 0 ? ttlRemainingSeconds : 0,
        ...(parsed || {}),
      };
    } catch (err) {
      return { isLocked: false, error: err.message };
    }
  }

  /**
   * Acquires an exclusive distributed lock on a project with atomic NX EX expiration.
   */
  async acquireLock(projectId, options = {}) {
    if (!projectId) {
      throw new Error("projectId is required to acquire lock");
    }
    const client = this.getClient();
    const lockKey = RedisKeys.projectLock(projectId);
    const ttlSeconds = options.ttlSeconds || TTLS.PROJECT_LOCK || 120;
    const ownerToken = options.ownerToken || generateOwnerToken();
    const lockValue = serializeLockValue(ownerToken, options.metadata || {});
    const retryCount = options.retryCount || 0;
    const retryDelayMs = options.retryDelayMs || 150;

    for (let attempt = 0; attempt <= retryCount; attempt++) {
      try {
        const result = await client.set(lockKey, lockValue, "EX", ttlSeconds, "NX");
        if (result === "OK") {
          structuredLogger.info("[ProjectLock] Acquired exclusive project lock", {
            projectId,
            extra: { ownerToken, ttlSeconds, attempt },
          });
          return {
            acquired: true,
            projectId,
            token: ownerToken,
            lockKey,
            ttlSeconds,
            expiresAt: Date.now() + ttlSeconds * 1000,
          };
        }
      } catch (err) {
        structuredLogger.warn("[ProjectLock] Error during lock acquisition attempt", {
          extra: { projectId, attempt, error: err.message },
        });
      }

      if (attempt < retryCount) {
        await new Promise((r) => setTimeout(r, retryDelayMs + Math.random() * 50));
      }
    }

    return {
      acquired: false,
      projectId,
      token: null,
      lockKey,
      ttlSeconds,
      expiresAt: 0,
    };
  }

  /**
   * Extends the TTL of a held lock if token ownership matches.
   */
  async extendLock(projectId, ownerToken, additionalSeconds = TTLS.PROJECT_LOCK) {
    if (!projectId || !ownerToken) return false;
    const client = this.getClient();
    const lockKey = RedisKeys.projectLock(projectId);

    try {
      const currentRaw = await client.get(lockKey);
      const parsed = parseLockValue(currentRaw);
      if (!parsed || parsed.ownerToken !== ownerToken) {
        return false;
      }
      const expRes = await client.expire(lockKey, additionalSeconds);
      return expRes === 1 || expRes === true;
    } catch (err) {
      structuredLogger.warn("[ProjectLock] Error extending lock TTL", {
        extra: { projectId, error: err.message },
      });
      return false;
    }
  }

  /**
   * Checks if a project currently has an active lock.
   */
  async isLocked(projectId) {
    if (!projectId) return false;
    const client = this.getClient();
    const lockKey = RedisKeys.projectLock(projectId);
    try {
      const owner = await client.get(lockKey);
      return Boolean(owner);
    } catch (err) {
      structuredLogger.warn("[ProjectLock] Error checking lock status", {
        extra: { projectId, error: err.message },
      });
      return false;
    }
  }

  /**
   * Safely releases the project lock ONLY if the held lock ownerToken matches.
   */
  async releaseLock(projectId, ownerToken) {
    if (!projectId || !ownerToken) return { released: false };
    const client = this.getClient();
    const lockKey = RedisKeys.projectLock(projectId);

    try {
      const currentRaw = await client.get(lockKey);
      if (!currentRaw) {
        return { released: false, reason: "lock_not_held" };
      }
      const parsed = parseLockValue(currentRaw);
      if (!parsed || parsed.ownerToken !== ownerToken) {
        structuredLogger.warn("[ProjectLock] Unauthorized lock release attempt ignored", {
          projectId,
          extra: { expectedToken: parsed?.ownerToken, attemptedToken: ownerToken },
        });
        return { released: false, reason: "ownership_mismatch" };
      }

      await client.del(lockKey);
      structuredLogger.info("[ProjectLock] Lock released safely", {
        projectId,
        extra: { ownerToken },
      });
      return { released: true };
    } catch (err) {
      structuredLogger.error("[ProjectLock] Error releasing lock", {
        extra: { projectId, error: err.message },
      });
      return { released: false, error: err.message };
    }
  }

  /**
   * Executes an async operation with automatic lock acquisition, safe release, and error handling.
   */
  async withProjectLock(projectId, fn, options = {}) {
    const lock = await this.acquireLock(projectId, options);
    if (!lock.acquired) {
      const err = new Error(`Failed to acquire exclusive lock for project ${projectId}. Another operation is currently in progress.`);
      err.code = "LOCK_CONTENTION";
      throw err;
    }

    try {
      return await fn(lock);
    } finally {
      await this.releaseLock(projectId, lock.token);
    }
  }
}

const defaultProjectLockService = new ProjectLockService();

module.exports = {
  ProjectLockService,
  projectLockService: defaultProjectLockService,
  generateOwnerToken,
  serializeLockValue,
  parseLockValue,
};
