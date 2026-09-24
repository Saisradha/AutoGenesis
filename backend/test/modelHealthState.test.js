const test = require("node:test");
const assert = require("node:assert/strict");
const { ModelHealthRepository } = require("../services/modelHealthRepository");
const { InMemoryRedisFallback } = require("../services/redisService");

test("ModelHealthRepository - Health State & Multiplier", async (t) => {
  await t.test("defaults to healthy for unknown models", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const repo = new ModelHealthRepository({ redisClient: memoryRedis });

    const health = await repo.getModelHealth("model/unseen-candidate");
    assert.equal(health.isHealthy, true);
    assert.equal(health.failureCount, 0);

    const isAvailable = await repo.isModelAvailable("model/unseen-candidate");
    assert.equal(isAvailable, true);
  });

  await t.test("records 429 rate limit failure and marks model unavailable", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const repo = new ModelHealthRepository({ redisClient: memoryRedis });
    const model = "openrouter/free-rate-limited";

    const failureRes = await repo.recordFailure(model, {
      code: "AI_RATE_LIMITED",
      cooldownMs: 60000,
    }, "Rate limit exceeded (429)");

    assert.equal(failureRes.code, "AI_RATE_LIMITED");
    assert.equal(failureRes.cooldownMs, 60000);
    assert.equal(failureRes.failureCount, 1);

    const health = await repo.getModelHealth(model);
    assert.equal(health.isHealthy, false);
    assert.equal(health.failureCount, 1);
    assert.equal(health.lastCode, "AI_RATE_LIMITED");
    assert.ok(health.unhealthyUntil > Date.now());

    const isAvailable = await repo.isModelAvailable(model);
    assert.equal(isAvailable, false);
  });

  await t.test("escalates cooldown multiplier on repeat consecutive failures", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const repo = new ModelHealthRepository({ redisClient: memoryRedis });
    const model = "openrouter/repeat-failing";

    // Failure 1 (1x = 10s)
    const f1 = await repo.recordFailure(model, { code: "AI_TIMEOUT", cooldownMs: 10000 });
    assert.equal(f1.failureCount, 1);
    assert.equal(f1.cooldownMs, 10000);

    // Failure 2 (2x = 20s)
    const f2 = await repo.recordFailure(model, { code: "AI_TIMEOUT", cooldownMs: 10000 });
    assert.equal(f2.failureCount, 2);
    assert.equal(f2.cooldownMs, 20000);

    // Failure 3 (3x = 30s)
    const f3 = await repo.recordFailure(model, { code: "AI_TIMEOUT", cooldownMs: 10000 });
    assert.equal(f3.failureCount, 3);
    assert.equal(f3.cooldownMs, 30000);

    // Failure 4 (capped at 3x = 30s)
    const f4 = await repo.recordFailure(model, { code: "AI_TIMEOUT", cooldownMs: 10000 });
    assert.equal(f4.failureCount, 4);
    assert.equal(f4.cooldownMs, 30000);
  });

  await t.test("resetModelHealth clears circuit breaker state immediately", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const repo = new ModelHealthRepository({ redisClient: memoryRedis });
    const model = "model/to-recover";

    await repo.recordFailure(model, { code: "AI_PROVIDER_ERROR", cooldownMs: 45000 });
    assert.equal(await repo.isModelAvailable(model), false);

    await repo.resetModelHealth(model);
    assert.equal(await repo.isModelAvailable(model), true);

    const postReset = await repo.getModelHealth(model);
    assert.equal(postReset.isHealthy, true);
    assert.equal(postReset.failureCount, 0);
  });
});
