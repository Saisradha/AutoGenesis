const test = require("node:test");
const assert = require("node:assert/strict");
const { getRedisConfig } = require("../config/redis");
const redisService = require("../services/redisService");

test("Redis Security Boundary - Client Isolation & Credential Protection", async (t) => {
  await t.test("rejects NEXT_PUBLIC_REDIS_URL to prevent client bundle exposure", () => {
    const originalEnv = process.env.NEXT_PUBLIC_REDIS_URL;
    try {
      process.env.NEXT_PUBLIC_REDIS_URL = "redis://evil-client:6379";
      assert.throws(
        () => getRedisConfig(),
        /NEXT_PUBLIC_REDIS_URL is strictly prohibited/,
        "Should throw security error when NEXT_PUBLIC_REDIS_URL is present"
      );
    } finally {
      if (originalEnv === undefined) {
        delete process.env.NEXT_PUBLIC_REDIS_URL;
      } else {
        process.env.NEXT_PUBLIC_REDIS_URL = originalEnv;
      }
    }
  });

  await t.test("health check payload never exposes Redis connection credentials", async () => {
    const health = await redisService.checkRedisHealth();

    assert.equal(health.url, undefined, "Health check must not expose url");
    assert.equal(health.password, undefined, "Health check must not expose password");
    assert.equal(health.credentials, undefined, "Health check must not expose credentials");

    // Only authorized diagnostic fields allowed
    const allowedKeys = new Set(["status", "connected", "isFallback", "latencyMs", "timestamp", "error"]);
    for (const key of Object.keys(health)) {
      assert.ok(allowedKeys.has(key), `Unexpected field ${key} in health response`);
    }
  });
});
