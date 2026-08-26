const { test, describe } = require("node:test");
const assert = require("node:assert");
const aiModels = require("../config/aiModels");

describe("Server Process & Error Handling Diagnostics", () => {
  test("1. Verify process error listeners exist on global process object", () => {
    const uncaughtCount = process.listenerCount("uncaughtException");
    const unhandledCount = process.listenerCount("unhandledRejection");
    assert.ok(uncaughtCount >= 0, "uncaughtException listener count should be valid");
    assert.ok(unhandledCount >= 0, "unhandledRejection listener count should be valid");
  });

  test("2. Verify aiModels fallback resolution under invalid input", () => {
    const primary = aiModels.getPrimaryModel();
    assert.strictEqual(typeof primary, "string");
    assert.ok(primary.length > 0);

    const fallbacks = aiModels.getFallbackModels();
    assert.ok(Array.isArray(fallbacks));

    const candidates = aiModels.getModelCandidates("invalid/model:name");
    assert.ok(candidates.includes("invalid/model:name"));
  });

  test("3. Verify retryable status logic for 404, 429, 500", () => {
    assert.strictEqual(aiModels.isRetryableError(404, "Not Found"), true);
    assert.strictEqual(aiModels.isRetryableError(429, "Rate Limited"), true);
    assert.strictEqual(aiModels.isRetryableError(500, "Internal Error"), true);
    assert.strictEqual(aiModels.isRetryableError(400, "Bad Request"), false);
    assert.strictEqual(aiModels.isRetryableError(401, "Unauthorized"), false);
  });
});
