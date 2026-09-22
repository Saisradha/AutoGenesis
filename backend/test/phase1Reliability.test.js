const test = require("node:test");
const assert = require("node:assert/strict");
const aiModels = require("../config/aiModels");
const terminalService = require("../services/terminal");
const structuredLogger = require("../middleware/structuredLogger");

test("Phase 1 Reliability: Timeout Architecture & Time Constants", () => {
  assert.strictEqual(aiModels.MODEL_CONNECT_TIMEOUT_MS, 5000, "Connection timeout must be 5s");
  assert.strictEqual(aiModels.MODEL_RESPONSE_TIMEOUT_MS, 25000, "Model response timeout must be 25s");
  assert.strictEqual(aiModels.MODEL_CANDIDATE_DEADLINE_MS, 60000, "Per-candidate deadline must be 60s");
  assert.strictEqual(aiModels.ORCHESTRATION_DEADLINE_MS, 180000, "Overall orchestration deadline must be 180s");
});

test("Phase 1 Reliability: Error Classification Enum & Mapping", () => {
  const { ErrorCodes, classifyAiError } = aiModels;

  // 1. Authentication errors (401, 403)
  const authErr = classifyAiError(new Error("Unauthorized key"), 401);
  assert.strictEqual(authErr.code, ErrorCodes.AI_AUTH_FAILURE);
  assert.strictEqual(authErr.retryable, false);

  const forbiddenErr = classifyAiError(new Error("Access forbidden"), 403);
  assert.strictEqual(forbiddenErr.code, ErrorCodes.AI_AUTH_FAILURE);
  assert.strictEqual(forbiddenErr.retryable, false);

  // 2. Rate limiting (429)
  const rateLimitErr = classifyAiError(new Error("Rate limit exceeded"), 429);
  assert.strictEqual(rateLimitErr.code, ErrorCodes.AI_RATE_LIMITED);
  assert.strictEqual(rateLimitErr.retryable, true);

  // 3. Model de-listed / not found (404)
  const notFoundErr = classifyAiError(new Error("Endpoint not found"), 404);
  assert.strictEqual(notFoundErr.code, ErrorCodes.AI_MODEL_UNAVAILABLE);
  assert.strictEqual(notFoundErr.retryable, true);

  // 4. Provider 5xx errors (500, 502, 503)
  const serverErr = classifyAiError(new Error("Bad Gateway"), 502);
  assert.strictEqual(serverErr.code, ErrorCodes.AI_PROVIDER_ERROR);
  assert.strictEqual(serverErr.retryable, true);

  // 5. Network timeouts (ETIMEDOUT, TimeoutError)
  const timeoutErr = classifyAiError(new Error("Connection timed out (ETIMEDOUT)"));
  assert.strictEqual(timeoutErr.code, ErrorCodes.AI_TIMEOUT);
  assert.strictEqual(timeoutErr.retryable, true);

  // 6. Network connection failures (ECONNRESET, ECONNREFUSED)
  const netErr = classifyAiError(new Error("connect ECONNREFUSED 127.0.0.1:443"));
  assert.strictEqual(netErr.code, ErrorCodes.NETWORK_ERROR);
  assert.strictEqual(netErr.retryable, true);

  // 7. Malformed responses
  const parseErr = classifyAiError(new SyntaxError("Unexpected token in JSON"));
  assert.strictEqual(parseErr.code, ErrorCodes.AI_INVALID_RESPONSE);
  assert.strictEqual(parseErr.retryable, true);
});

test("Phase 1 Reliability: Circuit Breaker Behavior & Candidate Skipping", () => {
  const testModel = "test/circuit-breaker-candidate-" + Date.now();

  // Initially available
  assert.strictEqual(aiModels.isModelAvailable(testModel), true);

  // First failure (429): should increment failure count and trigger cooldown
  aiModels.recordModelFailure(testModel, 429);
  assert.strictEqual(
    aiModels.isModelAvailable(testModel),
    false,
    "Model must be temporarily unavailable during cooldown"
  );

  // Recovery upon success: recordModelSuccess resets failure count and clears cooldown
  aiModels.recordModelSuccess(testModel);
  assert.strictEqual(
    aiModels.isModelAvailable(testModel),
    true,
    "Model must be immediately available after successful response"
  );

  // 404 de-listing triggers longer cooldown
  aiModels.recordModelFailure(testModel, 404);
  assert.strictEqual(
    aiModels.isModelAvailable(testModel),
    false,
    "Model returning 404 must be placed in cooldown"
  );

  // Cleanup for other tests
  aiModels.recordModelSuccess(testModel);
});

test("Phase 1 Reliability: Terminal Child-Process Bounds & Timeout Safety", async () => {
  const testProjId = `test-term-${Date.now()}`;

  // 1. Verify bounded timeout triggers clean exit
  await new Promise((resolve) => {
    // Run a sleep command that exceeds a 500ms timeout
    const sleepCmd = process.platform === "win32" ? "Start-Sleep -Seconds 5" : "sleep 5";
    terminalService.runCommand(
      testProjId,
      sleepCmd,
      () => {},
      (result) => {
        assert.strictEqual(result.timedOut, true, "Process must be marked timedOut");
        assert.ok(result.output.includes("timed out"), "Output must document timeout");
        resolve();
      },
      500 // 500ms test timeout
    );
  });

  // 2. Verify buffer output truncation
  assert.strictEqual(terminalService.MAX_OUTPUT_BYTES, 512 * 1024, "Output buffer must cap at 512KB");
});

test("Phase 1 Reliability: Structured Logger Sanitization & Credential Protection", () => {
  const capturedLogs = [];
  const originalLog = console.log;
  console.log = (str) => capturedLogs.push(str);

  try {
    structuredLogger.info("Testing credential sanitization", {
      correlationId: "test-corr-123",
      extra: {
        apiKey: "sk-or-v1-secret-token-value-here",
        githubToken: "ghp_1234567890abcdef",
        userPassword: "SuperSecretPassword123!",
        safeMetadata: "project-config",
      },
    });

    assert.ok(capturedLogs.length > 0, "Log entry must be emitted");
    const loggedPayload = JSON.parse(capturedLogs[capturedLogs.length - 1]);

    assert.strictEqual(loggedPayload.correlationId, "test-corr-123");
    assert.strictEqual(loggedPayload.apiKey, "[REDACTED]");
    assert.strictEqual(loggedPayload.githubToken, "[REDACTED]");
    assert.strictEqual(loggedPayload.userPassword, "[REDACTED]");
    assert.strictEqual(loggedPayload.safeMetadata, "project-config");
  } finally {
    console.log = originalLog;
  }
});
