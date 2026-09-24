const test = require("node:test");
const assert = require("node:assert/strict");
const redisService = require("../services/redisService");

test("Redis Resiliency - Recovery & Fallback Lifecycle", async (t) => {
  await t.test("resumeRedisMode handles unconfigured Redis gracefully", async () => {
    const recoveryResult = await redisService.resumeRedisMode();
    assert.ok(recoveryResult);
    assert.equal(typeof recoveryResult.status, "string");
  });

  await t.test("InMemoryRedisFallback supports full Redis command lifecycle during recovery", async () => {
    const memory = new redisService.InMemoryRedisFallback();

    // 1. Strings & TTL
    await memory.set("test:recovery:str", "hello", "EX", 10);
    const str = await memory.get("test:recovery:str");
    assert.equal(str, "hello");
    const ttl = await memory.ttl("test:recovery:str");
    assert.ok(ttl > 0);

    // 2. Hashes
    await memory.hset("test:recovery:hash", "user", "admin");
    const user = await memory.hget("test:recovery:hash", "user");
    assert.equal(user, "admin");

    // 3. Deletion
    const deleted = await memory.del("test:recovery:str");
    assert.equal(deleted, 1);
    assert.equal(await memory.get("test:recovery:str"), null);

    // 4. Quit
    const quitRes = await memory.quit();
    assert.equal(quitRes, "OK");
  });
});
