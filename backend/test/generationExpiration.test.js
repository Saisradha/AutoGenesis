const test = require("node:test");
const assert = require("node:assert/strict");
const { GenerationStateRepository } = require("../services/generationStateRepository");
const { InMemoryRedisFallback } = require("../services/redisService");

test("Redis Generation Expiration & TTL Extension Suite", async (t) => {
  let mockClient;
  let repo;

  t.beforeEach(() => {
    mockClient = new InMemoryRedisFallback();
    repo = new GenerationStateRepository(() => mockClient);
  });

  await t.test("1. Active pointer expires when TTL elapses", async () => {
    await repo.createGeneration({
      executionId: "exec_expire_01",
      projectId: "proj_expire_01",
      prompt: "Quick task",
    });

    // Manually set quick 1-second TTL on keys
    await mockClient.expire("autogenesis:generation:exec_expire_01", 1);
    await mockClient.expire("autogenesis:generation:active:proj_expire_01", 1);

    const activeBefore = await repo.getActiveGenerationForProject("proj_expire_01");
    assert.ok(activeBefore, "Record must be active before TTL expires");

    // Wait 1.1s for expiration
    await new Promise((r) => setTimeout(r, 1100));

    const activeAfter = await repo.getActiveGenerationForProject("proj_expire_01");
    assert.strictEqual(activeAfter, null, "Record must expire after TTL interval");
  });

  await t.test("2. refreshGenerationTtl extends both state and active pointer keys", async () => {
    await repo.createGeneration({
      executionId: "exec_refresh_01",
      projectId: "proj_refresh_01",
      prompt: "Long running task",
    });

    // Set 10s TTL
    await mockClient.expire("autogenesis:generation:exec_refresh_01", 10);
    await mockClient.expire("autogenesis:generation:active:proj_refresh_01", 10);

    // Extend to 600s
    const refreshed = await repo.refreshGenerationTtl("exec_refresh_01", 600);
    assert.strictEqual(refreshed, true);

    const stateTtl = await mockClient.ttl("autogenesis:generation:exec_refresh_01");
    assert.ok(stateTtl >= 500, `State TTL ${stateTtl} must be extended`);

    const pointerTtl = await mockClient.ttl("autogenesis:generation:active:proj_refresh_01");
    assert.ok(pointerTtl >= 500, `Pointer TTL ${pointerTtl} must be extended`);
  });
});
