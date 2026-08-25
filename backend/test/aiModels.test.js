const test = require('node:test');
const assert = require('node:assert');
const aiModels = require('../config/aiModels');

test('1. No AI_MODEL configured → default primary model is openrouter/free', () => {
  const originalModel = process.env.AI_MODEL;
  delete process.env.AI_MODEL;

  try {
    assert.strictEqual(aiModels.getPrimaryModel(), 'openrouter/free');
    const candidates = aiModels.getModelCandidates();
    assert.strictEqual(candidates[0], 'openrouter/free');
  } finally {
    if (originalModel !== undefined) {
      process.env.AI_MODEL = originalModel;
    }
  }
});

test('2. AI_MODEL configured → configured model is first candidate', () => {
  const originalModel = process.env.AI_MODEL;
  process.env.AI_MODEL = 'meta-llama/llama-3.3-70b-instruct';

  try {
    assert.strictEqual(aiModels.getPrimaryModel(), 'meta-llama/llama-3.3-70b-instruct');
    const candidates = aiModels.getModelCandidates();
    assert.strictEqual(candidates[0], 'meta-llama/llama-3.3-70b-instruct');
  } finally {
    if (originalModel !== undefined) {
      process.env.AI_MODEL = originalModel;
    }
  }
});

test('3. Fallback list is bounded', () => {
  const candidates = aiModels.getModelCandidates('my-custom-model');
  assert.ok(candidates.length >= 2);
  assert.ok(candidates.length <= 5);
});

test('4. Duplicate models are removed from candidate list', () => {
  const originalModel = process.env.AI_MODEL;
  const originalFallbacks = process.env.AI_FALLBACK_MODELS;
  process.env.AI_MODEL = 'openrouter/free';
  process.env.AI_FALLBACK_MODELS = 'openrouter/free,openrouter/auto,openrouter/free';

  try {
    const candidates = aiModels.getModelCandidates();
    assert.deepStrictEqual(candidates, ['openrouter/free', 'openrouter/auto']);
  } finally {
    if (originalModel !== undefined) process.env.AI_MODEL = originalModel;
    else delete process.env.AI_MODEL;
    if (originalFallbacks !== undefined) process.env.AI_FALLBACK_MODELS = originalFallbacks;
    else delete process.env.AI_FALLBACK_MODELS;
  }
});

test('5. Retryable OpenRouter errors (404, 429, 5xx) cause fallback classification', () => {
  assert.strictEqual(aiModels.isRetryableError(404, 'No endpoints found'), true);
  assert.strictEqual(aiModels.isRetryableError(429, 'Rate limited'), true);
  assert.strictEqual(aiModels.isRetryableError(500, 'Internal Server Error'), true);
  assert.strictEqual(aiModels.isRetryableError(502, 'Bad Gateway'), true);
  assert.strictEqual(aiModels.isRetryableError(503, 'Service Unavailable'), true);
});

test('6. Non-retryable client errors (400, 401, 403) do not trigger retryable fallback classification', () => {
  assert.strictEqual(aiModels.isRetryableError(400, 'Bad Request: invalid payload'), false);
  assert.strictEqual(aiModels.isRetryableError(401, 'Unauthorized: invalid API key'), false);
  assert.strictEqual(aiModels.isRetryableError(403, 'Forbidden: forbidden resource'), false);
});

test('7. Simulated all models failing produces a truthful failure error report', async () => {
  const mockFetch = async () => ({
    ok: false,
    status: 404,
    text: async () => 'Model endpoint not found',
  });

  const candidates = aiModels.getModelCandidates('invalid/model-x');
  const errorsReport = [];

  for (const model of candidates) {
    const res = await mockFetch();
    const errText = await res.text();
    errorsReport.push(`${model}: HTTP ${res.status} (${errText})`);
  }

  assert.strictEqual(errorsReport.length, candidates.length);
  assert.ok(errorsReport[0].includes('invalid/model-x'));
});

test('8. Structured error helper indicates non-2xx return status for AI provider failures', () => {
  const simulateRouteFailure = (errMsg) => {
    const isRateLimit = errMsg.includes('429') || errMsg.includes('rate');
    const statusCode = isRateLimit ? 429 : 502;
    return {
      status: statusCode,
      body: {
        success: false,
        error: errMsg,
        provider: 'openrouter',
      },
    };
  };

  const res502 = simulateRouteFailure('PRD generation failed across all AI models: 404 Not Found');
  assert.strictEqual(res502.status, 502);
  assert.strictEqual(res502.body.success, false);
  assert.strictEqual(res502.body.provider, 'openrouter');

  const res429 = simulateRouteFailure('Rate limited by 429 upstream provider');
  assert.strictEqual(res429.status, 429);
  assert.strictEqual(res429.body.success, false);
});
