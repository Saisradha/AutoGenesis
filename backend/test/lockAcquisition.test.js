const test = require("node:test");
const assert = require("node:assert/strict");
const { ProjectLockService } = require("../services/projectLockService");
const { InMemoryRedisFallback } = require("../services/redisService");

test("ProjectLockService - Lock Acquisition", async (t) => {
  await t.test("successfully acquires lock when free", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const lockService = new ProjectLockService({ redisClient: memoryRedis });
    const projectId = "proj_acquire_test_1";

    const result = await lockService.acquireLock(projectId, {
      ttlSeconds: 30,
      metadata: { initiatedBy: "test-runner" },
    });

    assert.equal(result.acquired, true);
    assert.ok(result.token, "Should return an ownership token");
    assert.equal(result.ttlSeconds, 30);
    assert.equal(result.projectId, projectId);

    // Verify key in redis
    const rawVal = await memoryRedis.get(`autogenesis:lock:project:${projectId}`);
    assert.ok(rawVal, "Key should exist in redis");
    const parsed = JSON.parse(rawVal);
    assert.equal(parsed.ownerToken, result.token);
    assert.equal(parsed.initiatedBy, "test-runner");
    assert.ok(parsed.acquiredAt);
  });

  await t.test("getLockInfo returns metadata of acquired lock", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const lockService = new ProjectLockService({ redisClient: memoryRedis });
    const projectId = "proj_acquire_test_2";

    await lockService.acquireLock(projectId, {
      ttlSeconds: 45,
      metadata: { operation: "disk_write" },
    });

    const info = await lockService.getLockInfo(projectId);
    assert.equal(info.isLocked, true);
    assert.ok(info.ownerToken);
    assert.equal(info.operation, "disk_write");
    assert.ok(info.ttlRemainingSeconds > 0);
  });

  await t.test("returns false isLocked when no lock exists", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const lockService = new ProjectLockService({ redisClient: memoryRedis });

    const info = await lockService.getLockInfo("proj_non_existent");
    assert.equal(info.isLocked, false);
  });
});
