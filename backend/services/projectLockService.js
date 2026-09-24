/**
 * AutoGenesis Distributed Project Lock Service
 * Coordinates mutual exclusion across distributed instances for project file mutations.
 */

const { getRedisClient } = require("./redisService");
const { RedisKeys } = require("./redisKeys");
const { TTLS } = require("./redisTtl");
const structuredLogger = require("../middleware/structuredLogger");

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
};
