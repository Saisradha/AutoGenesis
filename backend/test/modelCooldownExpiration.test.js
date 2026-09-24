const test = require("node:test");
const assert = require("node:assert/strict");
const { ModelHealthRepository } = require("../services/modelHealthRepository");
const { InMemoryRedisFallback } = require("../services/redisService");

test("ModelHealthRepository - Cooldown Expiration & Automatic Recovery", async (t) => {
  await t.test("model automatically transitions back to available after cooldown expires", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const repo = new ModelHealthRepository({ redisClient: memoryRedis });
    const model = "openrouter/quick-cooldown";

    // 1 second cooldown
    await repo.recordFailure(model, { code: "AI_TIMEOUT", cooldownMs: 1000 });

    const activeHealth = await repo.getModelHealth(model);
    assert.equal(activeHealth.isHealthy, false);
    assert.equal(await repo.isModelAvailable(model), false);

    // Wait 1.1s for TTL expiry
    await new Promise((r) => setTimeout(r, 1100));

    const expiredHealth = await repo.getModelHealth(model);
    assert.equal(expiredHealth.isHealthy, true);
    assert.equal(await repo.isModelAvailable(model), true);
  });

  await t.test("Redis TTL key is safely removed upon expiration", async () => {
    const memoryRedis = new InMemoryRedisFallback();
    const repo = new ModelHealthRepository({ redisClient: memoryRedis });
    const model = "openrouter/ttl-clean-test";

    await repo.recordFailure(model, { code: "AI_RATE_LIMITED", cooldownMs: 1000 });
    const rawBefore = await memoryRedis.get(`autogenesis:model-health:${model}`);
    assert.ok(rawBefore);

    await new Promise((r) => setTimeout(r, 1100));
    const rawAfter = await memoryRedis.get(`autogenesis:model-health:${model}`);
    assert.equal(rawAfter, null);
  });
});
