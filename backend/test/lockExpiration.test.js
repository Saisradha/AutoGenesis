const test = require("node:test");
const assert = require("node:assert/strict");
const { ProjectLockService } = require("../services/projectLockService");
const { InMemoryRedisFallback } = require("../services/redisService");

test("ProjectLockService - Lock Expiration", async (t) => {
  await t.test("lock key expires and unlocks automatically after TTL elapsed", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const service = new ProjectLockService({ redisClient: memoryRedis });
    const projectId = "proj_exp_1";

    const lock = await service.acquireLock(projectId, { ttlSeconds: 1 });
    assert.equal(lock.acquired, true);

    const initialInfo = await service.getLockInfo(projectId);
    assert.equal(initialInfo.isLocked, true);

    // Wait 1.1s for expiration
    await new Promise((r) => setTimeout(r, 1100));

    const expiredInfo = await service.getLockInfo(projectId);
    assert.equal(expiredInfo.isLocked, false);

    // New client can acquire without contention
    const newLock = await service.acquireLock(projectId, { ttlSeconds: 10 });
    assert.equal(newLock.acquired, true);
    assert.notEqual(newLock.token, lock.token);
  });

  await t.test("extendLock extends TTL before expiration occurs", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const service = new ProjectLockService({ redisClient: memoryRedis });
    const projectId = "proj_exp_extend";

    const lock = await service.acquireLock(projectId, { ttlSeconds: 1 });
    assert.equal(lock.acquired, true);

    // After 500ms, extend lock by 3 seconds
    await new Promise((r) => setTimeout(r, 500));
    const extended = await service.extendLock(projectId, lock.token, 3);
    assert.equal(extended, true);

    // After another 800ms (total 1300ms since start, original 1s expired), lock should still be active
    await new Promise((r) => setTimeout(r, 800));
    const stillActiveInfo = await service.getLockInfo(projectId);
    assert.equal(stillActiveInfo.isLocked, true);
    assert.ok(stillActiveInfo.ttlRemainingSeconds > 0);
  });

  await t.test("extendLock fails if wrong ownerToken is provided", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const service = new ProjectLockService({ redisClient: memoryRedis });
    const projectId = "proj_exp_wrong_token";

    await service.acquireLock(projectId, { ttlSeconds: 30 });
    const extended = await service.extendLock(projectId, "wrong-token-1234", 60);
    assert.equal(extended, false);
  });
});
