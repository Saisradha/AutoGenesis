/**
 * AutoGenesis Centralized AI Model Resolver & Fallback Strategy
 *
 * Provides a unified model configuration pool for OpenRouter integration.
 * Resolves primary and fallback model candidates dynamically.
 */

const DEFAULT_PRIMARY_MODEL = "meta-llama/llama-3.1-8b-instruct:free";
const DEFAULT_FALLBACK_MODELS = [
  "meta-llama/llama-3.2-3b-instruct:free",
  "mistralai/mistral-7b-instruct:free",
  "google/gemma-3-12b-it:free",
  "openrouter/free",
];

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
 * @param {string} [overrideModel] - Optional specific model requested by user or feature.
 * @returns {string[]} Ordered list of candidate model strings.
 */
function getModelCandidates(overrideModel) {
  const primary = overrideModel && overrideModel.trim() ? overrideModel.trim() : getPrimaryModel();
  const fallbacks = getFallbackModels();

  const candidates = [primary, ...fallbacks];
  const unique = [];
  for (const model of candidates) {
    if (model && !unique.includes(model)) {
      unique.push(model);
    }
  }
  return unique;
}

/**
 * Determines whether an HTTP status code or error response indicates a retryable provider condition.
 * @param {number|string} status - HTTP status code or string representation.
 * @param {string} [errorMessage] - Optional error message text.
 * @returns {boolean} True if the error is retryable (404, 429, 5xx), false for non-retryable (400, 401, 403).
 */
function isRetryableError(status, errorMessage = "") {
  const statusCode = typeof status === "number" ? status : parseInt(status, 10);
  const msg = String(errorMessage || "").toLowerCase();

  // Non-retryable client error codes (e.g. malformed request, auth failure)
  if (statusCode === 400 || statusCode === 401 || statusCode === 403) {
    return false;
  }

  // Known retryable HTTP status codes: 404 (model missing), 429 (rate limit), 5xx (server errors)
  if (statusCode === 404 || statusCode === 429 || (statusCode >= 500 && statusCode < 600)) {
    return true;
  }

  // Check error message strings for provider availability keywords if status is unknown/500
  if (
    msg.includes("404") ||
    msg.includes("not found") ||
    msg.includes("no endpoints found") ||
    msg.includes("rate limit") ||
    msg.includes("429") ||
    msg.includes("overloaded") ||
    msg.includes("unavailable") ||
    msg.includes("502") ||
    msg.includes("503") ||
    msg.includes("504")
  ) {
    return true;
  }

  return false;
}

const DEFAULT_MODEL_TIMEOUT_MS = 60000;

module.exports = {
  DEFAULT_PRIMARY_MODEL,
  DEFAULT_FALLBACK_MODELS,
  DEFAULT_MODEL_TIMEOUT_MS,
  getPrimaryModel,
  getFallbackModels,
  getModelCandidates,
  isRetryableError,
};
