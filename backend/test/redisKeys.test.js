const test = require("node:test");
const assert = require("node:assert/strict");
const { RedisKeys, sanitizeKeyComponent, PREFIX } = require("../services/redisKeys");

test("Redis Key Namespacing & Sanitization Suite", async (t) => {
  await t.test("1. Verify root namespace prefix", () => {
    assert.strictEqual(PREFIX, "autogenesis");
  });

  await t.test("2. Sanitize key components handles invalid characters", () => {
    assert.strictEqual(sanitizeKeyComponent("hello:world"), "hello_world");
    assert.strictEqual(sanitizeKeyComponent("proj with spaces"), "proj_with_spaces");
    assert.strictEqual(sanitizeKeyComponent("line\nbreak"), "line_break");
    assert.strictEqual(sanitizeKeyComponent(null), "anonymous");
    assert.strictEqual(sanitizeKeyComponent(undefined), "anonymous");
  });

  await t.test("3. Generation key generators create standard paths", () => {
    assert.strictEqual(
      RedisKeys.generation("orch_12345"),
      "autogenesis:generation:orch_12345"
    );
    assert.strictEqual(
      RedisKeys.activeGeneration("project-abc"),
      "autogenesis:generation:active:project-abc"
    );
  });

  await t.test("4. Distributed project lock key generator", () => {
    assert.strictEqual(
      RedisKeys.projectLock("proj-789"),
      "autogenesis:lock:project:proj-789"
    );
  });

  await t.test("5. Rate limiter key generator with window parameter", () => {
    assert.strictEqual(
      RedisKeys.rateLimit("user_ip_127.0.0.1", 60),
      "autogenesis:ratelimit:60:user_ip_127.0.0.1"
    );
    assert.strictEqual(
      RedisKeys.rateLimit("api_client", 15),
      "autogenesis:ratelimit:15:api_client"
    );
  });

  await t.test("6. AI model health key generator", () => {
    assert.strictEqual(
      RedisKeys.modelHealth("meta-llama/llama-3.3-70b-instruct"),
      "autogenesis:model-health:meta-llama/llama-3.3-70b-instruct"
    );
    assert.strictEqual(
      RedisKeys.modelHealth("openrouter:free"),
      "autogenesis:model-health:openrouter_free"
    );
  });

  await t.test("7. Socket room key generator", () => {
    assert.strictEqual(
      RedisKeys.socketRoom("project:alpha"),
      "autogenesis:socket:room:project_alpha"
    );
  });
});
