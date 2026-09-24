const test = require("node:test");
const assert = require("node:assert/strict");
const { ProjectLockService } = require("../services/projectLockService");

test("ProjectLockService - Failure Handling", async (t) => {
  await t.test("acquireLock returns acquired: false when redis throws", async () => {
    const brokenRedis = {
      set: async () => {
        throw new Error("ECONNREFUSED: Redis cluster unreachable");
      },
      get: async () => {
        throw new Error("ECONNREFUSED: Redis cluster unreachable");
      },
    };

    const service = new ProjectLockService({ redisClient: brokenRedis });
    const result = await service.acquireLock("proj_broken_redis", { retryCount: 1, retryDelayMs: 10 });

    assert.equal(result.acquired, false);
    assert.equal(result.token, null);
    assert.equal(result.projectId, "proj_broken_redis");
  });

  await t.test("releaseLock returns released: false when redis del fails", async () => {
    const brokenRedis = {
      get: async () => JSON.stringify({ ownerToken: "valid_tok_123", acquiredAt: Date.now() }),
      del: async () => {
        throw new Error("ETIMEDOUT: Redis socket timeout");
      },
    };

    const service = new ProjectLockService({ redisClient: brokenRedis });
    const result = await service.releaseLock("proj_broken_del", "valid_tok_123");

    assert.equal(result.released, false);
    assert.ok(result.error);
    assert.match(result.error, /ETIMEDOUT/);
  });

  await t.test("isLocked returns false on redis connection error", async () => {
    const brokenRedis = {
      get: async () => {
        throw new Error("ClusterDown");
      },
    };

    const service = new ProjectLockService({ redisClient: brokenRedis });
    const locked = await service.isLocked("proj_broken_status");
    assert.equal(locked, false);
  });
});
