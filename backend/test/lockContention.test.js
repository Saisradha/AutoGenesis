const test = require("node:test");
const assert = require("node:assert/strict");
const { ProjectLockService } = require("../services/projectLockService");
const { InMemoryRedisFallback } = require("../services/redisService");

test("ProjectLockService - Lock Contention", async (t) => {
  await t.test("rejects second acquisition on the same project", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const service1 = new ProjectLockService({ redisClient: memoryRedis });
    const service2 = new ProjectLockService({ redisClient: memoryRedis });
    const projectId = "proj_contention_1";

    const lock1 = await service1.acquireLock(projectId, { ttlSeconds: 60 });
    assert.equal(lock1.acquired, true);

    const lock2 = await service2.acquireLock(projectId, { ttlSeconds: 60, retryCount: 0 });
    assert.equal(lock2.acquired, false);
    assert.equal(lock2.token, null);
    assert.equal(lock2.projectId, projectId);
  });

  await t.test("permits concurrent acquisitions across different projects", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const service = new ProjectLockService({ redisClient: memoryRedis });

    const lockA = await service.acquireLock("proj_A", { ttlSeconds: 60 });
    const lockB = await service.acquireLock("proj_B", { ttlSeconds: 60 });

    assert.equal(lockA.acquired, true);
    assert.equal(lockB.acquired, true);
    assert.notEqual(lockA.token, lockB.token);
  });

  await t.test("succeeds after lock release during retry window", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const service1 = new ProjectLockService({ redisClient: memoryRedis });
    const service2 = new ProjectLockService({ redisClient: memoryRedis });
    const projectId = "proj_contention_retry";

    const lock1 = await service1.acquireLock(projectId, { ttlSeconds: 60 });
    assert.equal(lock1.acquired, true);

    // Release lock1 after 50ms while service2 retries with 150ms delay
    setTimeout(async () => {
      await service1.releaseLock(projectId, lock1.token);
    }, 50);

    const lock2 = await service2.acquireLock(projectId, {
      ttlSeconds: 60,
      retryCount: 3,
      retryDelayMs: 60,
    });

    assert.equal(lock2.acquired, true);
    assert.ok(lock2.token);
    assert.notEqual(lock2.token, lock1.token);
  });

  await t.test("withProjectLock throws LOCK_CONTENTION when project is locked", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const service = new ProjectLockService({ redisClient: memoryRedis });
    const projectId = "proj_contention_wrapper";

    const initialLock = await service.acquireLock(projectId, { ttlSeconds: 60 });
    assert.equal(initialLock.acquired, true);

    let caughtError = null;
    try {
      await service.withProjectLock(projectId, async () => {
        return "should-not-run";
      });
    } catch (err) {
      caughtError = err;
    }

    assert.ok(caughtError);
    assert.equal(caughtError.code, "LOCK_CONTENTION");

    // Clean up
    await service.releaseLock(projectId, initialLock.token);
  });
});
