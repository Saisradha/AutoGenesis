const test = require("node:test");
const assert = require("node:assert/strict");
const { RateLimitRepository } = require("../services/rateLimitRepository");
const { InMemoryRedisFallback } = require("../services/redisService");

test("RateLimitRepository - Window Expiration & Quota Renewal", async (t) => {
  await t.test("rate limit window resets counter upon TTL expiry", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const repo = new RateLimitRepository({ redisClient: memoryRedis });
    const clientId = "client_exp_1";

    // 1-second window, max 2 requests
    const res1 = await repo.consume(clientId, { windowMs: 1000, max: 2 });
    assert.equal(res1.allowed, true);
    assert.equal(res1.count, 1);

    const res2 = await repo.consume(clientId, { windowMs: 1000, max: 2 });
    assert.equal(res2.allowed, true);
    assert.equal(res2.count, 2);

    // Blocked on 3rd request
    const res3 = await repo.consume(clientId, { windowMs: 1000, max: 2 });
    assert.equal(res3.allowed, false);

    // Wait 1.1s for window to expire
    await new Promise((r) => setTimeout(r, 1100));

    // Next request in new window must be allowed and counter must reset to 1
    const resRenewed = await repo.consume(clientId, { windowMs: 1000, max: 2 });
    assert.equal(resRenewed.allowed, true);
    assert.equal(resRenewed.count, 1);
    assert.equal(resRenewed.remaining, 1);
  });

  await t.test("TTL decreases linearly as window progresses", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const repo = new RateLimitRepository({ redisClient: memoryRedis });
    const clientId = "client_ttl_decrease";

    await repo.consume(clientId, { windowMs: 3000, max: 5 });
    const statusInitial = await repo.getStatus(clientId);
    assert.ok(statusInitial.ttlRemainingSeconds >= 2);

    await new Promise((r) => setTimeout(r, 1100));
    const statusLater = await repo.getStatus(clientId);
    assert.ok(statusLater.ttlRemainingSeconds < statusInitial.ttlRemainingSeconds);
  });
});
