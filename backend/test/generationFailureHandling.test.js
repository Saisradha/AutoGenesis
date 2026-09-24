const test = require("node:test");
const assert = require("node:assert/strict");
const { GenerationStateRepository } = require("../services/generationStateRepository");
const { InMemoryRedisFallback } = require("../services/redisService");

test("Redis Generation Failure Handling & Fault Tolerance Suite", async (t) => {
  let mockClient;
  let repo;

  t.beforeEach(() => {
    mockClient = new InMemoryRedisFallback();
    repo = new GenerationStateRepository(() => mockClient);
  });

  await t.test("1. failGeneration with timeout records timeout status and duration", async () => {
    await repo.createGeneration({
      executionId: "exec_fail_01",
      projectId: "proj_fail_01",
      prompt: "Slow AI call",
    });

    const failed = await repo.failGeneration(
      "exec_fail_01",
      new Error("Operation exceeded 180s deadline"),
      "ORCHESTRATION_TIMEOUT"
    );

    assert.strictEqual(failed.status, "timeout");
    assert.strictEqual(failed.errorCode, "ORCHESTRATION_TIMEOUT");
    assert.ok(failed.error.includes("deadline"));
    assert.ok(failed.durationMs >= 0);

    // Active project pointer must be cleaned up
    const active = await repo.getActiveGenerationForProject("proj_fail_01");
    assert.strictEqual(active, null, "Active pointer must be cleared after timeout");
  });

  await t.test("2. failGeneration with standard error records error status", async () => {
    await repo.createGeneration({
      executionId: "exec_fail_02",
      projectId: "proj_fail_02",
      prompt: "Faulty prompt",
    });

    const failed = await repo.failGeneration(
      "exec_fail_02",
      new Error("Model syntax error in JSON response"),
      "AI_INVALID_RESPONSE"
    );

    assert.strictEqual(failed.status, "error");
    assert.strictEqual(failed.errorCode, "AI_INVALID_RESPONSE");
  });

  await t.test("3. Fault injection: client throwing does not crash repository", async () => {
    // Inject faulty client that rejects all operations
    const faultyClient = {
      async hset() { throw new Error("ECONNREFUSED"); },
      async hgetall() { throw new Error("ECONNRESET"); },
      async get() { throw new Error("ETIMEDOUT"); },
      async set() { throw new Error("ENOTFOUND"); },
      async del() { throw new Error("EPIPE"); },
      async expire() { throw new Error("ECONNREFUSED"); },
      async ttl() { throw new Error("ECONNREFUSED"); },
    };

    const resilientRepo = new GenerationStateRepository(() => faultyClient);

    // getGeneration should catch and return null
    const getRes = await resilientRepo.getGeneration("any_id");
    assert.strictEqual(getRes, null);

    // getActiveGenerationForProject should catch and return null
    const activeRes = await resilientRepo.getActiveGenerationForProject("any_proj");
    assert.strictEqual(activeRes, null);

    // createGeneration should catch and return fallback record
    const createRes = await resilientRepo.createGeneration({
      executionId: "resilient_id",
      projectId: "resilient_proj",
    });
    assert.ok(createRes);
    assert.strictEqual(createRes.executionId, "resilient_id");
  });
});
