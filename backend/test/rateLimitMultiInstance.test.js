const test = require("node:test");
const assert = require("node:assert/strict");
const { createRateLimiter } = require("../middleware/rateLimiter");
const { RateLimitRepository } = require("../services/rateLimitRepository");
const { InMemoryRedisFallback } = require("../services/redisService");

test("Distributed Rate Limiting - Multi-Instance Coordination", async (t) => {
  await t.test("enforces shared limits across distinct server instances", async () => {
    // Shared Redis store simulating central distributed cache
    const sharedRedis = new InMemoryRedisFallback();

    // Server Instance A
    const repoA = new RateLimitRepository({ redisClient: sharedRedis });
    const limiterA = createRateLimiter({
      windowMs: 60000,
      max: 2,
      scope: "multi_test",
      repository: repoA,
    });

    // Server Instance B
    const repoB = new RateLimitRepository({ redisClient: sharedRedis });
    const limiterB = createRateLimiter({
      windowMs: 60000,
      max: 2,
      scope: "multi_test",
      repository: repoB,
    });

    const mockReq = { ip: "198.51.100.42", headers: {} };
    let statusA = 200;
    let statusB = 200;
    const resA = {
      setHeader: () => {},
      status: (code) => { statusA = code; return resA; },
      json: () => resA,
    };
    const resB = {
      setHeader: () => {},
      status: (code) => { statusB = code; return resB; },
      json: () => resB,
    };

    // Request 1 routed to Instance A
    let nextA1 = false;
    await limiterA(mockReq, resA, () => { nextA1 = true; });
    assert.equal(nextA1, true);
    assert.equal(statusA, 200);

    // Request 2 routed to Instance B
    let nextB1 = false;
    await limiterB(mockReq, resB, () => { nextB1 = true; });
    assert.equal(nextB1, true);
    assert.equal(statusB, 200);

    // Request 3 routed to Instance A -> must be rejected across the cluster!
    let nextA2 = false;
    await limiterA(mockReq, resA, () => { nextA2 = true; });
    assert.equal(nextA2, false);
    assert.equal(statusA, 429);

    // Request 4 routed to Instance B -> must also be rejected
    let nextB2 = false;
    await limiterB(mockReq, resB, () => { nextB2 = true; });
    assert.equal(nextB2, false);
    assert.equal(statusB, 429);
  });

  await t.test("isolates rate limiting between different client identifiers across instances", async () => {
    const sharedRedis = new InMemoryRedisFallback();
    const repo = new RateLimitRepository({ redisClient: sharedRedis });
    const limiter = createRateLimiter({
      windowMs: 60000,
      max: 1,
      scope: "isolation_test",
      repository: repo,
    });

    const client1 = { ip: "10.0.0.1", headers: {} };
    const client2 = { ip: "10.0.0.2", headers: {} };

    let code1 = 200;
    let code2 = 200;
    const res1 = { setHeader: () => {}, status: (c) => { code1 = c; return res1; }, json: () => res1 };
    const res2 = { setHeader: () => {}, status: (c) => { code2 = c; return res2; }, json: () => res2 };

    let n1 = false;
    await limiter(client1, res1, () => { n1 = true; });
    assert.equal(n1, true);

    // Client 1 is now at quota. Client 2 must still succeed.
    let n2 = false;
    await limiter(client2, res2, () => { n2 = true; });
    assert.equal(n2, true);

    // Client 1 is blocked
    n1 = false;
    await limiter(client1, res1, () => { n1 = true; });
    assert.equal(n1, false);
    assert.equal(code1, 429);
  });
});
