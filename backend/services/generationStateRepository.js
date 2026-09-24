/**
 * AutoGenesis Redis Generation State Repository
 * Provides distributed storage, active project indexing, and status transitions for AI generation runs.
 */

const { getRedisClient } = require("./redisService");
const { RedisKeys } = require("./redisKeys");
const { TTLS, safeExpire, extendTtl } = require("./redisTtl");
const structuredLogger = require("../middleware/structuredLogger");

class GenerationStateRepository {
  constructor(clientProvider = getRedisClient) {
    this.getClient = clientProvider;
  }

  /**
   * Serializes nested objects/arrays to JSON strings for Redis hash storage.
   */
  _serialize(obj) {
    const serialized = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined) continue;
      serialized[k] = typeof v === "object" ? JSON.stringify(v) : String(v);
    }
    return serialized;
  }

  /**
   * Deserializes Redis hash strings back into typed JavaScript objects.
   */
  _deserialize(hash) {
    if (!hash || Object.keys(hash).length === 0) return null;
    const result = { ...hash };
    if (result.startTime) result.startTime = Number(result.startTime);
    if (result.updatedAt) result.updatedAt = Number(result.updatedAt);
    if (result.logs) {
      try { result.logs = JSON.parse(result.logs); } catch (_) { result.logs = []; }
    } else {
      result.logs = [];
    }
    if (result.plan) {
      try { result.plan = JSON.parse(result.plan); } catch (_) {}
    }
    if (result.result) {
      try { result.result = JSON.parse(result.result); } catch (_) {}
    }
    if (result.files) {
      try { result.files = JSON.parse(result.files); } catch (_) {}
    }
    return result;
  }

  /**
   * Retrieves full generation record by executionId.
   */
  async getGeneration(executionId) {
    if (!executionId) return null;
    const client = this.getClient();
    const key = RedisKeys.generation(executionId);
    try {
      const hash = await client.hgetall(key);
      return this._deserialize(hash);
    } catch (err) {
      structuredLogger.warn("[GenerationRepo] Error fetching generation state", {
        extra: { executionId, error: err.message },
      });
      return null;
    }
  }

  /**
   * Looks up active executionId for a projectId, then retrieves full record.
   */
  async getActiveGenerationForProject(projectId) {
    if (!projectId) return null;
    const client = this.getClient();
    const activeKey = RedisKeys.activeGeneration(projectId);
    try {
      const executionId = await client.get(activeKey);
      if (!executionId) return null;
      const record = await this.getGeneration(executionId);
      if (record && record.status === "running") {
        return record;
      }
      // If found record is no longer running, clean up pointer
      await client.del(activeKey);
      return null;
    } catch (err) {
      structuredLogger.warn("[GenerationRepo] Error checking active project generation", {
        extra: { projectId, error: err.message },
      });
      return null;
    }
  }

  /**
   * Initializes and persists a new generation run in Redis.
   */
  async createGeneration({
    executionId,
    projectId,
    prompt,
    correlationId = null,
    agentMode = "software-engineer",
    userId = "anonymous",
  }) {
    if (!executionId || !projectId) {
      throw new Error("executionId and projectId are required to create generation state");
    }

    const client = this.getClient();
    const key = RedisKeys.generation(executionId);
    const activeKey = RedisKeys.activeGeneration(projectId);
    const now = Date.now();

    const record = {
      executionId,
      projectId,
      prompt: prompt || "",
      correlationId: correlationId || `corr_${now}`,
      agentMode,
      userId,
      status: "running",
      startTime: now,
      updatedAt: now,
      logs: [],
      plan: null,
      result: null,
      error: null,
    };

    try {
      const serialized = this._serialize(record);
      await client.hset(key, serialized);
      await safeExpire(client, key, TTLS.GENERATION);

      // Set active pointer mapping projectId -> executionId
      await client.set(activeKey, executionId, "EX", TTLS.GENERATION);

      structuredLogger.info("[GenerationRepo] Generation state persisted in Redis", {
        correlationId: record.correlationId,
        generationId: executionId,
        projectId,
      });

      return record;
    } catch (err) {
      structuredLogger.error("[GenerationRepo] Failed to persist generation creation in Redis", {
        extra: { executionId, projectId, error: err.message },
      });
      return record;
    }
  }

  /**
   * Appends a progress log event and updates the active step/message.
   */
  async updateProgress(executionId, { step, message, plan = null, files = null }) {
    if (!executionId) return null;
    const client = this.getClient();
    const key = RedisKeys.generation(executionId);
    const now = Date.now();

    try {
      const existing = await this.getGeneration(executionId);
      if (!existing) return null;

      const logs = existing.logs || [];
      logs.push({
        step: step || "progress",
        message: message || "",
        timestamp: now,
      });

      const updates = {
        updatedAt: now,
        currentStep: step || existing.currentStep || "",
        currentMessage: message || existing.currentMessage || "",
        logs: JSON.stringify(logs),
      };

      if (plan) {
        updates.plan = typeof plan === "object" ? JSON.stringify(plan) : String(plan);
      }
      if (files) {
        updates.files = typeof files === "object" ? JSON.stringify(files) : String(files);
      }

      await client.hset(key, updates);
      await extendTtl(client, key, TTLS.GENERATION);

      return {
        ...existing,
        ...updates,
        logs,
      };
    } catch (err) {
      structuredLogger.warn("[GenerationRepo] Error updating generation progress", {
        extra: { executionId, step, error: err.message },
      });
      return null;
    }
  }

  /**
   * Finalizes a generation run with completed status and output result.
   */
  async completeGeneration(executionId, result = {}) {
    if (!executionId) return null;
    const client = this.getClient();
    const key = RedisKeys.generation(executionId);
    const now = Date.now();

    try {
      const existing = await this.getGeneration(executionId);
      if (!existing) return null;

      const durationMs = existing.startTime ? now - existing.startTime : undefined;
      const updates = {
        status: "completed",
        updatedAt: now,
        completedAt: now,
        durationMs: durationMs || 0,
        result: typeof result === "object" ? JSON.stringify(result) : String(result),
      };

      await client.hset(key, updates);
      await safeExpire(client, key, TTLS.GENERATION);

      // Clean up active pointer for this project so subsequent runs are unblocked
      if (existing.projectId) {
        const activeKey = RedisKeys.activeGeneration(existing.projectId);
        const currentActive = await client.get(activeKey);
        if (currentActive === executionId) {
          await client.del(activeKey);
        }
      }

      structuredLogger.info("[GenerationRepo] Generation completed successfully", {
        correlationId: existing.correlationId,
        generationId: executionId,
        projectId: existing.projectId,
        executionTimeMs: durationMs,
      });

      return {
        ...existing,
        ...updates,
        result,
      };
    } catch (err) {
      structuredLogger.error("[GenerationRepo] Error marking generation as completed", {
        extra: { executionId, error: err.message },
      });
      return null;
    }
  }

  /**
   * Finalizes a generation run with error or timeout status and cleans up active pointer.
   */
  async failGeneration(executionId, error, errorCode = "UNKNOWN_ERROR") {
    if (!executionId) return null;
    const client = this.getClient();
    const key = RedisKeys.generation(executionId);
    const now = Date.now();
    const errorMsg = error instanceof Error ? error.message : String(error || "Generation failed");
    const isTimeout = errorCode === "ORCHESTRATION_TIMEOUT" || errorCode === "AI_TIMEOUT";
    const status = isTimeout ? "timeout" : "error";

    try {
      const existing = await this.getGeneration(executionId);
      if (!existing) return null;

      const durationMs = existing.startTime ? now - existing.startTime : undefined;
      const updates = {
        status,
        updatedAt: now,
        failedAt: now,
        durationMs: durationMs || 0,
        error: errorMsg,
        errorCode,
      };

      await client.hset(key, updates);
      await safeExpire(client, key, 1800); // Retain failure diagnostics for 30 minutes

      // Clean up active pointer so project is not blocked
      if (existing.projectId) {
        const activeKey = RedisKeys.activeGeneration(existing.projectId);
        const currentActive = await client.get(activeKey);
        if (currentActive === executionId) {
          await client.del(activeKey);
        }
      }

      structuredLogger.warn("[GenerationRepo] Generation run failed", {
        correlationId: existing.correlationId,
        generationId: executionId,
        projectId: existing.projectId,
        executionTimeMs: durationMs,
        extra: { error: errorMsg, errorCode, status },
      });

      return {
        ...existing,
        ...updates,
      };
    } catch (err) {
      structuredLogger.error("[GenerationRepo] Error marking generation as failed", {
        extra: { executionId, error: err.message },
      });
      return null;
    }
  }

  /**
   * Refreshes the TTL of an active generation run and its project active pointer.
   */
  async refreshGenerationTtl(executionId, additionalSeconds = TTLS.GENERATION) {
    if (!executionId) return false;
    const client = this.getClient();
    const key = RedisKeys.generation(executionId);

    try {
      const refreshed = await extendTtl(client, key, additionalSeconds);
      if (!refreshed) return false;

      const existing = await this.getGeneration(executionId);
      if (existing && existing.status === "running" && existing.projectId) {
        const activeKey = RedisKeys.activeGeneration(existing.projectId);
        await extendTtl(client, activeKey, additionalSeconds);
      }
      return true;
    } catch (err) {
      structuredLogger.warn("[GenerationRepo] Failed to refresh generation TTL", {
        extra: { executionId, error: err.message },
      });
      return false;
    }
  }
}

const defaultGenerationRepository = new GenerationStateRepository();

module.exports = {
  GenerationStateRepository,
  generationRepository: defaultGenerationRepository,
};
