const test = require("node:test");
const assert = require("node:assert/strict");
const { addJitter, safeExpire, extendTtl, TTLS } = require("../services/redisTtl");
const { InMemoryRedisFallback } = require("../services/redisService");

test("Redis TTL & Expiration Behavior Suite", async (t) => {
  await t.test("1. addJitter produces bounded variations around base value", () => {
    const base = 100;
    for (let i = 0; i < 20; i++) {
      const jittered = addJitter(base, 0.1);
      assert.ok(jittered >= 90 && jittered <= 110, `Jittered value ${jittered} must be in [90, 110]`);
    }
  });

  await t.test("2. safeExpire applies TTL on existing key", async () => {
    const client = new InMemoryRedisFallback();
    await client.set("test:expiring", "value");

    const applied = await safeExpire(client, "test:expiring", 60);
    assert.strictEqual(applied, true);

    const ttl = await client.ttl("test:expiring");
    assert.ok(ttl > 0 && ttl <= 60);
  });

  await t.test("3. safeExpire handles nonexistent or invalid keys cleanly", async () => {
    const client = new InMemoryRedisFallback();
    const result1 = await safeExpire(client, "nonexistent", 60);
    assert.strictEqual(result1, false);

    const result2 = await safeExpire(client, "key", -10);
    assert.strictEqual(result2, false);
  });

  await t.test("4. extendTtl extends remaining duration without truncating", async () => {
    const client = new InMemoryRedisFallback();
    await client.set("test:heartbeat", "active");
    await safeExpire(client, "test:heartbeat", 30);

    const extended = await extendTtl(client, "test:heartbeat", 120);
    assert.strictEqual(extended, true);

    const ttl = await client.ttl("test:heartbeat");
    assert.ok(ttl >= 30, `TTL ${ttl} should be extended`);
  });

  await t.test("5. Key expires and returns null after TTL interval", async () => {
    const client = new InMemoryRedisFallback();
    // Set key with 1 second TTL
    await client.set("test:quick_expire", "temp", "EX", 1);
    assert.strictEqual(await client.get("test:quick_expire"), "temp");

    // Wait 1.1s for expiration
    await new Promise((r) => setTimeout(r, 1100));
    assert.strictEqual(await client.get("test:quick_expire"), null);
  });
});
