const test = require("node:test");
const assert = require("node:assert/strict");
const { getRedisConfig, REDIS_CONFIG } = require("../config/redis");
const {
  getRedisClient,
  getRedisStatus,
  checkRedisHealth,
  disconnectRedis,
  InMemoryRedisFallback,
} = require("../services/redisService");

test("Redis Connection & Lifecycle Suite", async (t) => {
  t.afterEach(async () => {
    await disconnectRedis();
  });

  await t.test("1. getRedisConfig returns valid structure and default constants", () => {
    const config = getRedisConfig();
    assert.ok(typeof config === "object", "Config must be an object");
    assert.strictEqual(config.KEY_PREFIX, "autogenesis");
    assert.strictEqual(config.CONNECT_TIMEOUT_MS, 5000);
    assert.strictEqual(config.COMMAND_TIMEOUT_MS, 3000);
    assert.strictEqual(REDIS_CONFIG.DEFAULT_TTLS.GENERATION, 3600);
    assert.strictEqual(REDIS_CONFIG.DEFAULT_TTLS.PROJECT_LOCK, 120);
    assert.strictEqual(REDIS_CONFIG.DEFAULT_TTLS.RATE_LIMIT_WINDOW, 60);
  });

  await t.test("2. InMemoryRedisFallback basic key-value operations", async () => {
    const store = new InMemoryRedisFallback();
    assert.strictEqual(await store.ping(), "PONG");

    // set and get
    await store.set("test:key", "value123");
    assert.strictEqual(await store.get("test:key"), "value123");

    // del
    const delResult = await store.del("test:key");
    assert.strictEqual(delResult, 1);
    assert.strictEqual(await store.get("test:key"), null);

    // incr
    assert.strictEqual(await store.incr("test:counter"), 1);
    assert.strictEqual(await store.incr("test:counter"), 2);
    assert.strictEqual(await store.get("test:counter"), "2");
  });

  await t.test("3. InMemoryRedisFallback hash operations", async () => {
    const store = new InMemoryRedisFallback();

    await store.hset("test:hash", "field1", "val1");
    await store.hset("test:hash", { field2: "val2", field3: "val3" });

    assert.strictEqual(await store.hget("test:hash", "field1"), "val1");
    assert.strictEqual(await store.hget("test:hash", "field2"), "val2");

    const all = await store.hgetall("test:hash");
    assert.deepStrictEqual(all, { field1: "val1", field2: "val2", field3: "val3" });
  });

  await t.test("4. checkRedisHealth returns expected health schema and latency", async () => {
    const health = await checkRedisHealth();
    assert.ok(health.status === "ok" || health.status === "degraded");
    assert.strictEqual(typeof health.latencyMs, "number");
    assert.ok(health.latencyMs >= 0);
    assert.ok(typeof health.isFallback === "boolean");
    assert.ok(typeof health.timestamp === "string");
  });

  await t.test("5. disconnectRedis terminates connection and cleans up gracefully", async () => {
    const client = getRedisClient();
    assert.ok(client);

    await disconnectRedis();
    const status = getRedisStatus();
    assert.strictEqual(status.status, "closed");
  });
});
