const test = require("node:test");
const assert = require("node:assert/strict");
const redisService = require("../services/redisService");

test("Redis Resiliency - Temporary Outage & Degraded Mode", async (t) => {
  await t.test("transition into degraded mode provides functional in-memory store", async () => {
    const fallbackClient = redisService.forceDegradedMode();
    assert.ok(fallbackClient, "Fallback client must be returned");
    assert.equal(redisService.isDegradedMode(), true);

    const activeClient = redisService.getRedisClient();
    assert.ok(activeClient);

    // Write and read must work in degraded mode
    await activeClient.set("autogenesis:test:outage_key", "outage_val_123");
    const val = await activeClient.get("autogenesis:test:outage_key");
    assert.equal(val, "outage_val_123");

    // Atomic increment must work in degraded mode
    const count = await activeClient.incr("autogenesis:test:outage_counter");
    assert.equal(count, 1);
  });

  await t.test("health check reflects degraded status gracefully", async () => {
    redisService.forceDegradedMode();
    const health = await redisService.checkRedisHealth();

    assert.ok(health);
    assert.equal(health.isFallback, true);
    assert.equal(health.status, "ok"); // In-memory fallback answers PONG
    assert.ok(health.latencyMs >= 0);
  });
});
