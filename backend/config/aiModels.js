/**
 * AutoGenesis Centralized AI Model Resolver & Resilience Strategy
 *
 * Phase 1 Reliability & Fast Failover:
 * - Separates connection timeouts, response timeouts, candidate deadlines, and orchestration deadlines.
 * - Categorizes failure codes (AI_TIMEOUT, AI_RATE_LIMITED, AI_AUTH_FAILURE, etc.).
 * - Provides process-local circuit breaker tracking cooldowns per model candidate (structured for future Redis migration).
 */

const { modelHealthRepository } = require("../services/modelHealthRepository");

const DEFAULT_PRIMARY_MODEL = "openrouter/free";
const DEFAULT_FALLBACK_MODELS = [
  "stealth/tinsel-alpha",
  "liquid/lfm-3-1.7b:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
];

// Timeout architecture (in milliseconds)
const MODEL_CONNECT_TIMEOUT_MS = parseInt(process.env.MODEL_CONNECT_TIMEOUT_MS, 10) || 5000;
const MODEL_RESPONSE_TIMEOUT_MS = parseInt(process.env.MODEL_RESPONSE_TIMEOUT_MS, 10) || 25000;
const MODEL_CANDIDATE_DEADLINE_MS = parseInt(process.env.MODEL_CANDIDATE_DEADLINE_MS, 10) || 60000;
const ORCHESTRATION_DEADLINE_MS = parseInt(process.env.ORCHESTRATION_DEADLINE_MS, 10) || 180000;
const DEFAULT_MODEL_TIMEOUT_MS = MODEL_RESPONSE_TIMEOUT_MS;

// Standard Error Codes
const ErrorCodes = Object.freeze({
  AI_TIMEOUT: "AI_TIMEOUT",
  AI_RATE_LIMITED: "AI_RATE_LIMITED",
  AI_MODEL_UNAVAILABLE: "AI_MODEL_UNAVAILABLE",
  AI_AUTH_FAILURE: "AI_AUTH_FAILURE",
  AI_PROVIDER_ERROR: "AI_PROVIDER_ERROR",
  AI_INVALID_RESPONSE: "AI_INVALID_RESPONSE",
  ORCHESTRATION_TIMEOUT: "ORCHESTRATION_TIMEOUT",
  BUILD_VALIDATION_FAILED: "BUILD_VALIDATION_FAILED",
  WORKSPACE_ERROR: "WORKSPACE_ERROR",
  DATABASE_ERROR: "DATABASE_ERROR",
  NETWORK_ERROR: "NETWORK_ERROR",
  UNKNOWN_ERROR: "UNKNOWN_ERROR",
});

// Circuit breaker store (modelId -> { failureCount, unhealthyUntil, lastCode, lastError })
const modelCircuitStore = new Map();

/**
 * Returns the primary configured model.
 * Defaults to "openrouter/free" if process.env.AI_MODEL is empty or unset.
 */
function getPrimaryModel() {
  const envModel = process.env.AI_MODEL ? process.env.AI_MODEL.trim() : "";
  return envModel || DEFAULT_PRIMARY_MODEL;
}

/**
 * Returns configured or default fallback model IDs.
 */
function getFallbackModels() {
  if (process.env.AI_FALLBACK_MODELS && process.env.AI_FALLBACK_MODELS.trim()) {
    return process.env.AI_FALLBACK_MODELS
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);
  }
  return [...DEFAULT_FALLBACK_MODELS];
}

/**
 * Returns a deduplicated, ordered array of candidate models to try for AI requests.
 * When filterUnhealthy is true, models currently undergoing circuit breaker cooldown are deprioritized.
 * @param {string} [overrideModel] - Optional specific model requested by user or feature.
 * @param {boolean} [filterUnhealthy=true] - Whether to filter out models in circuit-breaker cooldown.
 * @returns {string[]} Ordered list of candidate model strings.
 */
function getModelCandidates(overrideModel, filterUnhealthy = true) {
  const primary = overrideModel && overrideModel.trim() ? overrideModel.trim() : getPrimaryModel();
  const fallbacks = getFallbackModels();

  const candidates = [primary, ...fallbacks];
  const unique = [];
  for (const model of candidates) {
    if (model && !unique.includes(model)) {
      unique.push(model);
    }
  }

  if (!filterUnhealthy) {
    return unique;
  }

  // Check circuit breaker status
  const now = Date.now();
  const healthy = unique.filter((model) => {
    const record = modelCircuitStore.get(model);
    return !record || record.unhealthyUntil <= now;
  });

  // If all candidate models are in cooldown, return all models sorted by soonest cooldown expiry
  if (healthy.length === 0) {
    return unique.sort((a, b) => {
      const recA = modelCircuitStore.get(a)?.unhealthyUntil || 0;
      const recB = modelCircuitStore.get(b)?.unhealthyUntil || 0;
      return recA - recB;
    });
  }

  return healthy;
}

/**
 * Asynchronously retrieves candidate models, filtering out candidates that have an active
 * cluster-wide cooldown in Redis (e.g. 429 rate limit or 404 unavailable).
 */
async function getModelCandidatesAsync(preferredModel = null, filterUnhealthy = true) {
  const candidates = getModelCandidates(preferredModel, false);
  if (!filterUnhealthy) return candidates;

  const healthy = [];
  const cooldowns = [];

  for (const model of candidates) {
    const isAvailable = await isModelAvailableAsync(model);
    if (isAvailable) {
      healthy.push(model);
    } else {
      const health = await modelHealthRepository.getModelHealth(model);
      cooldowns.push({ model, unhealthyUntil: health.unhealthyUntil });
    }
  }

  if (healthy.length === 0) {
    cooldowns.sort((a, b) => a.unhealthyUntil - b.unhealthyUntil);
    return cooldowns.map((c) => c.model);
  }

  return healthy;
}

/**
 * Classifies an AI provider HTTP status code or runtime error into a structured error classification.
 * @param {number|string} status - HTTP status code or string representation.
 * @param {string} [errorMessage] - Optional error message text.
 * @returns {{ code: string, retryable: boolean, cooldownMs: number, userMessage: string }}
 */
function classifyAiError(statusOrError, errorMessageOrStatus = "") {
  let statusCode = NaN;
  let rawMsg = "";

  if (typeof statusOrError === "number") {
    statusCode = statusOrError;
    rawMsg = typeof errorMessageOrStatus === "string" ? errorMessageOrStatus : String(errorMessageOrStatus || "");
  } else if (typeof statusOrError === "string" && !isNaN(parseInt(statusOrError, 10)) && !isNaN(Number(statusOrError))) {
    statusCode = parseInt(statusOrError, 10);
    rawMsg = typeof errorMessageOrStatus === "string" ? errorMessageOrStatus : String(errorMessageOrStatus || "");
  } else {
    if (typeof errorMessageOrStatus === "number" || (!isNaN(parseInt(errorMessageOrStatus, 10)) && !isNaN(Number(errorMessageOrStatus)))) {
      statusCode = parseInt(errorMessageOrStatus, 10);
    } else if (statusOrError && typeof statusOrError === "object") {
      statusCode = parseInt(statusOrError.status || statusOrError.statusCode || statusOrError.code, 10);
    }
    rawMsg = statusOrError?.message || (String(statusOrError || "") + " " + String(errorMessageOrStatus || ""));
  }
  const msg = rawMsg.toLowerCase();

  // 1. Authentication & Permission failures (Non-retryable)
  if (statusCode === 401 || statusCode === 403 || msg.includes("unauthorized") || msg.includes("invalid api key")) {
    return {
      code: ErrorCodes.AI_AUTH_FAILURE,
      retryable: false,
      cooldownMs: 0,
      userMessage: "AI authentication failed. Please verify API key configuration.",
    };
  }

  // 2. Client Bad Request (Non-retryable)
  if (statusCode === 400 && !msg.includes("rate") && !msg.includes("token limit")) {
    return {
      code: ErrorCodes.AI_INVALID_RESPONSE,
      retryable: false,
      cooldownMs: 0,
      userMessage: "The AI request parameters were invalid or unsupported.",
    };
  }

  // 3. Rate Limiting (Retryable with 60s model cooldown)
  if (statusCode === 429 || msg.includes("rate limit") || msg.includes("429") || msg.includes("quota")) {
    return {
      code: ErrorCodes.AI_RATE_LIMITED,
      retryable: true,
      cooldownMs: 60000,
      userMessage: "AI provider rate limit reached. Failing over to next model candidate...",
    };
  }

  // 4. Model Missing / De-listed / Deprecated (Retryable with 5min cooldown for this model)
  if (
    statusCode === 404 ||
    msg.includes("404") ||
    msg.includes("not found") ||
    msg.includes("no endpoints found") ||
    msg.includes("model unavailable")
  ) {
    return {
      code: ErrorCodes.AI_MODEL_UNAVAILABLE,
      retryable: true,
      cooldownMs: 300000, // 5 minutes
      userMessage: "Requested AI model is temporarily unavailable. Selecting alternate candidate...",
    };
  }

  // 5. Timeouts (Retryable with 30s cooldown)
  if (msg.includes("aborted") || msg.includes("timeout") || msg.includes("timed out") || msg.includes("deadline")) {
    return {
      code: ErrorCodes.AI_TIMEOUT,
      retryable: true,
      cooldownMs: 30000,
      userMessage: "The AI model response timed out. Retrying with alternate model...",
    };
  }

  // 6. Upstream 5xx Server Errors (Retryable with 45s cooldown)
  if (statusCode >= 500 && statusCode < 600) {
    return {
      code: ErrorCodes.AI_PROVIDER_ERROR,
      retryable: true,
      cooldownMs: 45000,
      userMessage: "AI provider service encountered a temporary error. Retrying...",
    };
  }

  // 7. Network connection failures (ECONNRESET, ECONNREFUSED, ENOTFOUND, network error)
  if (
    msg.includes("econnrefused") ||
    msg.includes("econnreset") ||
    msg.includes("enotfound") ||
    msg.includes("network error") ||
    msg.includes("fetch failed")
  ) {
    return {
      code: ErrorCodes.NETWORK_ERROR,
      retryable: true,
      cooldownMs: 15000,
      userMessage: "Network connection to AI provider failed. Retrying...",
    };
  }

  // 8. Malformed or invalid model response
  if (msg.includes("syntaxerror") || msg.includes("unexpected token") || msg.includes("invalid json")) {
    return {
      code: ErrorCodes.AI_INVALID_RESPONSE,
      retryable: true,
      cooldownMs: 30000,
      userMessage: "AI model returned an unparseable response. Retrying with alternate model...",
    };
  }

  // Default fallback
  const isGenericRetryable = (
    msg.includes("overloaded") ||
    msg.includes("unavailable") ||
    msg.includes("etimedout")
  );

  return {
    code: isGenericRetryable ? ErrorCodes.AI_PROVIDER_ERROR : ErrorCodes.UNKNOWN_ERROR,
    retryable: isGenericRetryable,
    cooldownMs: isGenericRetryable ? 30000 : 0,
    userMessage: isGenericRetryable
      ? "AI model is currently overloaded. Retrying with next candidate..."
      : "An unexpected error occurred during AI code generation.",
  };
}

/**
 * Backward compatible helper determining whether an error indicates a retryable provider condition.
 * @param {number|string} status - HTTP status code or string representation.
 * @param {string} [errorMessage] - Optional error message text.
 * @returns {boolean}
 */
function isRetryableError(status, errorMessage = "") {
  return classifyAiError(status, errorMessage).retryable;
}

/**
 * Checks whether a specific model candidate is currently available under circuit breaker rules.
 * @param {string} model - Model identifier.
 * @returns {boolean} True if healthy or cooldown elapsed.
 */
function isModelAvailable(model) {
  if (!model) return false;
  const record = modelCircuitStore.get(model);
  if (!record) return true;
  return Date.now() >= record.unhealthyUntil;
}

/**
 * Records a model failure and activates circuit breaker cooldown for the candidate.
 * @param {string} model - Model identifier.
 * @param {number|string} status - HTTP status code or error classification.
 * @param {string} [errorMessage=""] - Error diagnostic details.
 * @returns {{ code: string, cooldownMs: number, unhealthyUntil: number }}
 */
function recordModelFailure(model, status, errorMessage = "") {
  if (!model) return { code: ErrorCodes.UNKNOWN_ERROR, cooldownMs: 0, unhealthyUntil: 0 };

  const classification = classifyAiError(status, errorMessage);
  const existing = modelCircuitStore.get(model) || { failureCount: 0 };
  const failureCount = existing.failureCount + 1;
  const now = Date.now();

  // Exponential multiplier on repeat failures (up to 3x base cooldown)
  const multiplier = Math.min(3, failureCount);
  const cooldownMs = (classification.cooldownMs || 30000) * multiplier;
  const unhealthyUntil = now + cooldownMs;

  modelCircuitStore.set(model, {
    failureCount,
    unhealthyUntil,
    lastCode: classification.code,
    lastError: errorMessage ? String(errorMessage).slice(0, 200) : classification.code,
    updatedAt: now,
  });

  console.warn(
    `[CircuitBreaker] Model "${model}" failed (${classification.code}). Cool-down active for ${Math.round(
      cooldownMs / 1000
    )}s.`
  );

  // Synchronize 429 rate limits and model cooldowns across instances via Redis
  modelHealthRepository.recordFailure(model, classification, errorMessage).catch(() => {});

  return {
    code: classification.code,
    cooldownMs,
    unhealthyUntil,
  };
}

/**
 * Records a successful model response, resetting its circuit breaker record.
 * @param {string} model - Model identifier.
 */
function recordModelSuccess(model) {
  if (!model) return;
  modelCircuitStore.delete(model);
  modelHealthRepository.resetModelHealth(model).catch(() => {});
}

/**
 * Resets all circuit breaker records (primarily for testing and admin recovery).
 */
function resetCircuitBreaker() {
  modelCircuitStore.clear();
}

/**
 * Returns a diagnostic snapshot of circuit breaker status.
 */
function getCircuitBreakerStatus() {
  const now = Date.now();
  const status = {};
  for (const [model, record] of modelCircuitStore.entries()) {
    const remainingMs = Math.max(0, record.unhealthyUntil - now);
    status[model] = {
      available: remainingMs === 0,
      remainingCooldownSec: Math.ceil(remainingMs / 1000),
      failureCount: record.failureCount,
      lastCode: record.lastCode,
      lastError: record.lastError,
    };
  }
  return status;
}

async function isModelAvailableAsync(model) {
  if (!model) return false;
  if (!isModelAvailable(model)) return false;
  try {
    return await modelHealthRepository.isModelAvailable(model);
  } catch (_) {
    return isModelAvailable(model);
  }
}

module.exports = {
  DEFAULT_PRIMARY_MODEL,
  DEFAULT_FALLBACK_MODELS,
  MODEL_CONNECT_TIMEOUT_MS,
  MODEL_RESPONSE_TIMEOUT_MS,
  MODEL_CANDIDATE_DEADLINE_MS,
  ORCHESTRATION_DEADLINE_MS,
  DEFAULT_MODEL_TIMEOUT_MS,
  ErrorCodes,
  getPrimaryModel,
  getFallbackModels,
  getModelCandidates,
  getModelCandidatesAsync,
  classifyAiError,
  isRetryableError,
  isModelAvailable,
  isModelAvailableAsync,
  recordModelFailure,
  recordModelSuccess,
  resetCircuitBreaker,
  getCircuitBreakerStatus,
  modelCircuitStore,
  modelHealthRepository,
};
