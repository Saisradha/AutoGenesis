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
  constructor(clientProvider = getRedisClient) {
    this.getClient = clientProvider;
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
}

const defaultProjectLockService = new ProjectLockService();

module.exports = {
  ProjectLockService,
  projectLockService: defaultProjectLockService,
  generateOwnerToken,
  serializeLockValue,
  parseLockValue,
};
