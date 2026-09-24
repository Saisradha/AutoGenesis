const test = require("node:test");
const assert = require("node:assert/strict");
const { RateLimitRepository } = require("../services/rateLimitRepository");
const { InMemoryRedisFallback } = require("../services/redisService");

test("RateLimitRepository - Shared Rate Limits", async (t) => {
  await t.test("tracks quota accurately across consecutive requests", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const repo = new RateLimitRepository({ redisClient: memoryRedis });
    const clientId = "client_quota_1";

    const res1 = await repo.consume(clientId, { windowMs: 60000, max: 3, scope: "api" });
    assert.equal(res1.allowed, true);
    assert.equal(res1.count, 1);
    assert.equal(res1.remaining, 2);
    assert.equal(res1.limit, 3);

    const res2 = await repo.consume(clientId, { windowMs: 60000, max: 3, scope: "api" });
    assert.equal(res2.allowed, true);
    assert.equal(res2.count, 2);
    assert.equal(res2.remaining, 1);

    const res3 = await repo.consume(clientId, { windowMs: 60000, max: 3, scope: "api" });
    assert.equal(res3.allowed, true);
    assert.equal(res3.count, 3);
    assert.equal(res3.remaining, 0);

    // 4th request exceeds quota
    const res4 = await repo.consume(clientId, { windowMs: 60000, max: 3, scope: "api" });
    assert.equal(res4.allowed, false);
    assert.equal(res4.count, 4);
    assert.equal(res4.remaining, 0);
    assert.ok(res4.retryAfterSeconds > 0);
  });

  await t.test("getStatus reports active usage without incrementing counter", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const repo = new RateLimitRepository({ redisClient: memoryRedis });
    const clientId = "client_status_check";

    await repo.consume(clientId, { windowMs: 30000, max: 10, scope: "ai" });
    await repo.consume(clientId, { windowMs: 30000, max: 10, scope: "ai" });

    const status = await repo.getStatus(clientId, "ai");
    assert.equal(status.count, 2);
    assert.ok(status.ttlRemainingSeconds > 0);
    assert.equal(status.isExpired, false);

    // Status check should not have incremented count
    const status2 = await repo.getStatus(clientId, "ai");
    assert.equal(status2.count, 2);
  });

  await t.test("reset clears counter back to zero", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const repo = new RateLimitRepository({ redisClient: memoryRedis });
    const clientId = "client_reset_test";

    await repo.consume(clientId, { windowMs: 60000, max: 5 });
    await repo.consume(clientId, { windowMs: 60000, max: 5 });

    const resetSuccess = await repo.reset(clientId);
    assert.equal(resetSuccess, true);

    const postReset = await repo.getStatus(clientId);
    assert.equal(postReset.count, 0);
    assert.equal(postReset.isExpired, true);

    // Next request starts at 1
    const nextReq = await repo.consume(clientId, { windowMs: 60000, max: 5 });
    assert.equal(nextReq.count, 1);
  });
});
