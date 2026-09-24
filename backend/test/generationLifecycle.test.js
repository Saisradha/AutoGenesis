const test = require("node:test");
const assert = require("node:assert/strict");
const { GenerationStateRepository } = require("../services/generationStateRepository");
const { InMemoryRedisFallback } = require("../services/redisService");

test("Redis Generation State Lifecycle Suite", async (t) => {
  let mockClient;
  let repo;

  t.beforeEach(() => {
    mockClient = new InMemoryRedisFallback();
    repo = new GenerationStateRepository(() => mockClient);
  });

  await t.test("1. createGeneration initializes state and active project pointer", async () => {
    const record = await repo.createGeneration({
      executionId: "exec_test_01",
      projectId: "proj_lifecycle_01",
      prompt: "Build an analytics dashboard",
      correlationId: "corr_01",
    });

    assert.strictEqual(record.executionId, "exec_test_01");
    assert.strictEqual(record.status, "running");
    assert.strictEqual(record.prompt, "Build an analytics dashboard");
    assert.strictEqual(record.correlationId, "corr_01");

    // Check active project lookup
    const active = await repo.getActiveGenerationForProject("proj_lifecycle_01");
    assert.ok(active, "Active generation must be discoverable by projectId");
    assert.strictEqual(active.executionId, "exec_test_01");
  });

  await t.test("2. updateProgress appends logs and updates current message", async () => {
    await repo.createGeneration({
      executionId: "exec_test_02",
      projectId: "proj_lifecycle_02",
      prompt: "Test progress",
    });

    const step1 = await repo.updateProgress("exec_test_02", {
      step: "analyzing",
      message: "Analyzing workspace files...",
    });
    assert.strictEqual(step1.currentStep, "analyzing");
    assert.strictEqual(step1.logs.length, 1);

    const step2 = await repo.updateProgress("exec_test_02", {
      step: "executing",
      message: "Writing components...",
    });
    assert.strictEqual(step2.currentStep, "executing");
    assert.strictEqual(step2.logs.length, 2);
  });

  await t.test("3. completeGeneration sets completed status and clears active pointer", async () => {
    await repo.createGeneration({
      executionId: "exec_test_03",
      projectId: "proj_lifecycle_03",
      prompt: "Test completion",
    });

    const completed = await repo.completeGeneration("exec_test_03", {
      mode: "create",
      files: [{ path: "app.js" }],
    });
    assert.strictEqual(completed.status, "completed");
    assert.ok(completed.durationMs >= 0);
    assert.ok(completed.result.files.length === 1);

    // Active project pointer must be cleaned up
    const activeAfter = await repo.getActiveGenerationForProject("proj_lifecycle_03");
    assert.strictEqual(activeAfter, null, "Active pointer must be null after completion");

    // Completed record remains retrievable
    const retrievable = await repo.getGeneration("exec_test_03");
    assert.strictEqual(retrievable.status, "completed");
  });
});
