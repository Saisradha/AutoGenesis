/**
 * AutoGenesis Phase 2 — Redis Integration Tests
 * Exercises cross-service interactions: lock + state + rate-limit + health working together.
 * All tests operate against the InMemoryRedisFallback so no live Redis is required.
 */

const test = require("node:test");
const assert = require("node:assert/strict");

const { InMemoryRedisFallback } = require("../services/redisService");
const { RedisKeys } = require("../services/redisKeys");
const { GenerationStateRepository } = require("../services/generationStateRepository");
const { ProjectLockService } = require("../services/projectLockService");
const { RateLimitRepository } = require("../services/rateLimitRepository");
const { ModelHealthRepository } = require("../services/modelHealthRepository");

/**
 * Build a fresh isolated store with all services sharing it.
 */
function makeStore() {
  const store = new InMemoryRedisFallback();
  const provider = () => store;
  return {
    store,
    stateRepo: new GenerationStateRepository(provider),
    lockService: new ProjectLockService(provider),
    rateLimitRepo: new RateLimitRepository(provider),
    modelHealthRepo: new ModelHealthRepository(provider),
  };
}

test("Redis Integration Suite — cross-service coordination", async (t) => {
  // ─── 1. Lock + State co-existence ───────────────────────────────────────────
  await t.test("1. acquiring a project lock does not clobber existing generation state", async () => {
    const { stateRepo, lockService } = makeStore();
    const projectId = "proj-lock-state";
    const executionId = "exec-001";

    await stateRepo.createGeneration({
      executionId,
      projectId,
      prompt: "hello world",
    });

    const lock = await lockService.acquireLock(projectId);
    assert.ok(lock.acquired, "Lock should be acquired");

    const state = await stateRepo.getGeneration(executionId);
    assert.ok(state, "State must survive lock acquisition");
    assert.strictEqual(state.status, "running");

    await lockService.releaseLock(projectId, lock.token);
  });

  // ─── 2. Lock prevents double-acquisition ────────────────────────────────────
  await t.test("2. second lock acquisition is rejected while first is held", async () => {
    const { lockService } = makeStore();
    const projectId = "proj-double-lock";

    const first = await lockService.acquireLock(projectId);
    assert.ok(first.acquired, "First acquire must succeed");

    const second = await lockService.acquireLock(projectId);
    assert.strictEqual(second.acquired, false, "Second acquire must fail");

    await lockService.releaseLock(projectId, first.token);

    // After release the lock should be acquirable again
    const third = await lockService.acquireLock(projectId);
    assert.ok(third.acquired, "Third acquire must succeed after release");
    await lockService.releaseLock(projectId, third.token);
  });

  // ─── 3. Generation lifecycle: create → updateProgress → complete ─────────────
  await t.test("3. full generation state lifecycle transitions are persisted correctly", async () => {
    const { stateRepo } = makeStore();
    const executionId = "exec-lifecycle";

    await stateRepo.createGeneration({
      executionId,
      projectId: "proj-abc",
      prompt: "build a REST API",
    });

    let state = await stateRepo.getGeneration(executionId);
    assert.ok(state, "State must exist after create");
    assert.strictEqual(state.status, "running");

    await stateRepo.updateProgress(executionId, { step: "planning", message: "Generating plan" });
    state = await stateRepo.getGeneration(executionId);
    // updateProgress does not change status — verify the log was appended
    assert.ok(Array.isArray(state.logs) && state.logs.length > 0, "Log entry must be appended by updateProgress");
    assert.strictEqual(state.logs[0].step, "planning");

    await stateRepo.completeGeneration(executionId, { files: ["index.js"], summary: "done" });
    state = await stateRepo.getGeneration(executionId);
    assert.strictEqual(state.status, "completed");
    assert.ok(state.completedAt, "completedAt must be set on completion");
  });

  // ─── 4. Rate limit consume accumulates across logical instances ───────────────
  await t.test("4. rate limit consumptions accumulate in shared store across instances", async () => {
    const store = new InMemoryRedisFallback();
    const provider = () => store;
    const repo1 = new RateLimitRepository(provider);
    const repo2 = new RateLimitRepository(provider);

    await repo1.consume("127.0.0.1", { scope: "global", max: 100, windowMs: 60000 });
    await repo1.consume("127.0.0.1", { scope: "global", max: 100, windowMs: 60000 });

    const status = await repo2.getStatus("127.0.0.1", "global");
    assert.ok(status.count >= 2, `Both increments must be visible via second repo (got ${status.count})`);
  });

  // ─── 5. Rate limit resets when counter key is deleted ──────────────────────
  await t.test("5. reset() clears the rate limit counter", async () => {
    const store = new InMemoryRedisFallback();
    const provider = () => store;
    const repo = new RateLimitRepository(provider);

    await repo.consume("10.0.0.1", { scope: "global", max: 100, windowMs: 60000 });
    let status = await repo.getStatus("10.0.0.1", "global");
    assert.ok(status.count >= 1, "Must have at least one consumption");

    await repo.reset("10.0.0.1", "global");
    status = await repo.getStatus("10.0.0.1", "global");
    assert.strictEqual(status.count, 0, "Cleared counter must return count 0");
    assert.ok(status.isExpired, "After reset, isExpired must be true");
  });

  // ─── 6. Model health recordFailure shared across repo instances ──────────────
  await t.test("6. model failure recorded by one repo instance is visible to another", async () => {
    const store = new InMemoryRedisFallback();
    const provider = () => store;
    const repo1 = new ModelHealthRepository(provider);
    const repo2 = new ModelHealthRepository(provider);

    for (let i = 0; i < 5; i++) {
      await repo1.recordFailure("gpt-4o", 429);
    }

    const health = await repo2.getModelHealth("gpt-4o");
    assert.ok(health, "Health must be retrievable from repo2");
    assert.ok(health.failureCount >= 5, "Failure count must be visible across instances");
  });

  // ─── 7. Model health resetModelHealth clears the record ────────────────────
  await t.test("7. resetModelHealth clears health state for a model", async () => {
    const { modelHealthRepo } = makeStore();

    await modelHealthRepo.recordFailure("mistral-7b", 500);
    let health = await modelHealthRepo.getModelHealth("mistral-7b");
    assert.ok(health && health.failureCount > 0, "Failure must be recorded");

    await modelHealthRepo.resetModelHealth("mistral-7b");
    health = await modelHealthRepo.getModelHealth("mistral-7b");
    assert.ok(!health || health.failureCount === 0, "Health must be cleared after reset");
  });

  // ─── 8. State + lock + health coexist on same store ─────────────────────────
  await t.test("8. state, lock, and health records coexist on shared store without key collision", async () => {
    const { stateRepo, lockService, modelHealthRepo } = makeStore();
    const projectId = "proj-coexist";
    const executionId = "exec-coexist";

    await stateRepo.createGeneration({ executionId, projectId, prompt: "coexist test" });
    const lock = await lockService.acquireLock(projectId);
    await modelHealthRepo.recordFailure("cohere-command", 429);

    assert.ok(lock.acquired, "Lock must be acquired");
    assert.ok(await stateRepo.getGeneration(executionId), "State must exist");

    const health = await modelHealthRepo.getModelHealth("cohere-command");
    assert.ok(health && health.failureCount > 0, "Health record must exist");

    // Verify keys don't overwrite each other
    const stateKey = RedisKeys.generation(executionId);
    const lockKey = RedisKeys.projectLock(projectId);
    assert.notStrictEqual(stateKey, lockKey, "State and lock keys must be distinct");

    await lockService.releaseLock(projectId, lock.token);
  });

  // ─── 9. Generation failure transition ───────────────────────────────────────
  await t.test("9. failGeneration records status and error message", async () => {
    const { stateRepo } = makeStore();
    const executionId = "exec-fail-test";

    await stateRepo.createGeneration({
      executionId,
      projectId: "proj-fail",
      prompt: "will fail",
    });

    await stateRepo.failGeneration(executionId, new Error("AI timeout after 180s"));
    const state = await stateRepo.getGeneration(executionId);

    // failGeneration sets status to 'error' for non-timeout errors
    assert.ok(["error", "failed", "timeout"].includes(state.status), `Status must be an error variant, got: ${state.status}`);
    assert.ok(state.error, "Error message must be stored");
    assert.ok(state.failedAt, "failedAt timestamp must be set");
  });

  // ─── 10. getLockInfo reports correct ownership info ──────────────────────────
  await t.test("10. getLockInfo returns ownership details for held lock", async () => {
    const { lockService } = makeStore();
    const projectId = "proj-info-check";

    const notHeld = await lockService.getLockInfo(projectId);
    assert.strictEqual(notHeld.isLocked, false, "No lock held yet");

    const lock = await lockService.acquireLock(projectId);
    assert.ok(lock.acquired);

    const info = await lockService.getLockInfo(projectId);
    assert.ok(info.isLocked, "Lock must be reported as held");
    // ownerToken comes from parseLockValue JSON — matches the token used internally
    assert.ok(info.ownerToken, "ownerToken must be present in lock info");
    assert.ok(typeof info.acquiredAt === "number", "acquiredAt must be a number");

    await lockService.releaseLock(projectId, lock.token);

    const afterRelease = await lockService.getLockInfo(projectId);
    assert.strictEqual(afterRelease.isLocked, false, "Lock must not be held after release");
  });
});
