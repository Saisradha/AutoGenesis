/**
 * AutoGenesis Redis Key Generator & Namespace Standards
 * Enforces consistent namespacing and parameter sanitization across all distributed entities.
 */

const { REDIS_CONFIG } = require("../config/redis");

const PREFIX = REDIS_CONFIG.KEY_PREFIX || "autogenesis";

/**
 * Sanitizes dynamic identifiers to avoid delimiter injection and invalid characters.
 */
function sanitizeKeyComponent(comp) {
  if (comp === null || comp === undefined) return "anonymous";
  return String(comp).trim().replace(/[:\s\r\n]+/g, "_");
}

const RedisKeys = Object.freeze({
  /**
   * Generation State Hash: autogenesis:generation:{executionId}
   */
  generation(executionId) {
    return `${PREFIX}:generation:${sanitizeKeyComponent(executionId)}`;
  },

  /**
   * Active Project Generation Pointer: autogenesis:generation:active:{projectId}
   */
  activeGeneration(projectId) {
    return `${PREFIX}:generation:active:${sanitizeKeyComponent(projectId)}`;
  },

  /**
   * Project Lock: autogenesis:lock:project:{projectId}
   */
  projectLock(projectId) {
    return `${PREFIX}:lock:project:${sanitizeKeyComponent(projectId)}`;
  },

  /**
   * Global Rate Limiter: autogenesis:ratelimit:{windowSec}:{identifier}
   */
  rateLimit(identifier, windowSec = 60) {
    return `${PREFIX}:ratelimit:${sanitizeKeyComponent(windowSec)}:${sanitizeKeyComponent(identifier)}`;
  },

  /**
   * AI Model Circuit Breaker Health: autogenesis:model-health:{modelId}
   */
  modelHealth(modelId) {
    return `${PREFIX}:model-health:${sanitizeKeyComponent(modelId)}`;
  },

  /**
   * Multi-Node Socket Room: autogenesis:socket:room:{roomId}
   */
  socketRoom(roomId) {
    return `${PREFIX}:socket:room:${sanitizeKeyComponent(roomId)}`;
  },
});

module.exports = {
  PREFIX,
  RedisKeys,
  sanitizeKeyComponent,
};
