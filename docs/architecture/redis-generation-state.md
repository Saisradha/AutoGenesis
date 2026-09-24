# AutoGenesis Redis Generation State Architecture

## 1. Overview

Before Phase 2, generation state was tracked solely in process-local memory (`activeOrchestrations = new Map()`). If a user refreshed their browser, or if requests were routed across multiple container instances, ongoing generations were dropped or reported as missing.

Phase 2 migrates generation state to a distributed Redis repository (`GenerationStateRepository`):

```text
Browser Client
      │
      ├── POST /api/ai/orchestrate ──▶ Web Instance A ──▶ Redis Hash: autogenesis:generation:{executionId}
      │                                                └── Redis Pointer: autogenesis:generation:active:{projectId}
      │
      └── (Refresh / Reconnect) ────▶ Web Instance B ──▶ Reads active pointer from Redis
                                                       └── Re-attaches client to in-flight progress stream
```

---

## 2. Distributed State Schema

### 2.1 Generation State Hash: `autogenesis:generation:{executionId}`
* `executionId` (string): Unique identifier for the generation run (e.g. `orch_1790266066847_abc123`).
* `projectId` (string): Target workspace project ID.
* `prompt` (string): User requirement / modification request.
* `status` (string): `"running"` | `"completed"` | `"error"` | `"timeout"`.
* `correlationId` (string): End-to-end request correlation trace ID.
* `startTime` (number): Unix epoch millisecond timestamp of start.
* `updatedAt` (number): Timestamp of latest progress update.
* `completedAt` (number, optional): Timestamp of completion.
* `failedAt` (number, optional): Timestamp of failure.
* `durationMs` (number, optional): Total execution duration.
* `currentStep` (string): Active stage (e.g. `"analyzing"`, `"planning"`, `"executing"`).
* `currentMessage` (string): User-facing status description.
* `logs` (JSON array): Ordered progress timeline events.
* `plan` (JSON object, optional): Structured execution plan.
* `result` (JSON object, optional): Generated file modifications and summary.
* `error` (string, optional): Error message if run failed.
* `errorCode` (string, optional): Standardized `ErrorCodes` identifier.

### 2.2 Active Project Pointer: `autogenesis:generation:active:{projectId}`
* **Type**: `String`
* **Value**: `{executionId}`
* **Purpose**: Maps project ID to running generation. Automatically deleted when generation reaches `"completed"`, `"error"`, or `"timeout"`.

---

## 3. TTL & Expiration Policy

* **Active Duration**: 3600 seconds (1 hour).
* **Heartbeat Refresh**: Every progress event (`updateProgress`) extends the TTL via `extendTtl`, ensuring long multi-file builds do not expire mid-run.
* **Post-Completion Retention**: Completed and failed records remain retrievable for 60 minutes and 30 minutes respectively, enabling reconnecting or asynchronous clients to retrieve final outputs.
