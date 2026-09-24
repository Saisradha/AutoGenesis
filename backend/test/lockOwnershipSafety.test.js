const test = require("node:test");
const assert = require("node:assert/strict");
const { ProjectLockService } = require("../services/projectLockService");
const { InMemoryRedisFallback } = require("../services/redisService");

test("ProjectLockService - Ownership Safety", async (t) => {
  await t.test("unauthorized release attempt does not delete someone else's lock", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const service = new ProjectLockService({ redisClient: memoryRedis });
    const projectId = "proj_safety_1";

    const lockA = await service.acquireLock(projectId, { ttlSeconds: 60 });
    assert.equal(lockA.acquired, true);

    // Rogue client attempts release with forged token
    const releaseAttempt = await service.releaseLock(projectId, "forged_token_xyz");
    assert.equal(releaseAttempt.released, false);
    assert.equal(releaseAttempt.reason, "ownership_mismatch");

    // Lock must still exist in redis and be owned by lockA
    const lockInfo = await service.getLockInfo(projectId);
    assert.equal(lockInfo.isLocked, true);
    assert.equal(lockInfo.ownerToken, lockA.token);

    // Legitimate owner can release
    const validRelease = await service.releaseLock(projectId, lockA.token);
    assert.equal(validRelease.released, true);

    const postReleaseInfo = await service.getLockInfo(projectId);
    assert.equal(postReleaseInfo.isLocked, false);
  });

  await t.test("release on unheld lock returns lock_not_held gracefully", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const service = new ProjectLockService({ redisClient: memoryRedis });

    const result = await service.releaseLock("proj_never_locked", "random_token");
    assert.equal(result.released, false);
    assert.equal(result.reason, "lock_not_held");
  });

  await t.test("stale token release does not revoke new owner's lock", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const service = new ProjectLockService({ redisClient: memoryRedis });
    const projectId = "proj_safety_reacquire";

    // Owner 1 acquires
    const lock1 = await service.acquireLock(projectId, { ttlSeconds: 1 });
    assert.equal(lock1.acquired, true);

    // Wait for TTL expiry
    await new Promise((r) => setTimeout(r, 1100));

    // Owner 2 acquires same project
    const lock2 = await service.acquireLock(projectId, { ttlSeconds: 60 });
    assert.equal(lock2.acquired, true);
    assert.notEqual(lock2.token, lock1.token);

    // Stale Owner 1 tries to release lock with its old token
    const staleRelease = await service.releaseLock(projectId, lock1.token);
    assert.equal(staleRelease.released, false);
    assert.equal(staleRelease.reason, "ownership_mismatch");

    // Owner 2's lock must remain unharmed
    const currentLock = await service.getLockInfo(projectId);
    assert.equal(currentLock.isLocked, true);
    assert.equal(currentLock.ownerToken, lock2.token);
  });
});
