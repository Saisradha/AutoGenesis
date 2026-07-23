const test = require("node:test");
const assert = require("node:assert/strict");
const { validatePrompt, MAX_PROMPT_LENGTH } = require("./generationService");

test("rejects an empty string", () => {
  assert.throws(() => validatePrompt(""), /cannot be empty/);
});

test("rejects a whitespace-only string", () => {
  assert.throws(() => validatePrompt("   "), /cannot be empty/);
});

test("rejects non-string input", () => {
  assert.throws(() => validatePrompt(123), /must be a string/);
  assert.throws(() => validatePrompt(null), /must be a string/);
  assert.throws(() => validatePrompt(undefined), /must be a string/);
});

test("safely truncates a prompt over the max length", () => {
  const tooLong = "x".repeat(MAX_PROMPT_LENGTH + 100);
  assert.equal(validatePrompt(tooLong).length, MAX_PROMPT_LENGTH);
});

test("accepts and trims a valid prompt", () => {
  assert.equal(validatePrompt("  a todo app  "), "a todo app");
});

test("accepts a prompt at exactly the max length", () => {
  const exact = "x".repeat(MAX_PROMPT_LENGTH);
  assert.equal(validatePrompt(exact), exact);
});
