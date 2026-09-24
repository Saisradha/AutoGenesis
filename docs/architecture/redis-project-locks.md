# AutoGenesis Distributed Project Locks Architecture

## 1. Overview & Problem Statement

In a multi-instance, horizontally scaled deployment of AutoGenesis, multiple client requests or AI orchestrator runs can target the same workspace simultaneously.
If two operations write to the workspace disk or execute Git tree commits concurrently, the workspace can suffer:
- Corrupted file trees and partial patches
- Git index locks (`.git/index.lock` collisions)
- Detached HEAD or merge conflict corruptions in workspace snapshots
- Phantom undo states and dirty Git working directories

To guarantee mutation safety, AutoGenesis implements **Distributed Project Locks** powered by Redis.

---

## 2. Lock Storage & Key Structure

- **Key Pattern**: `autogenesis:lock:project:{projectId}`
- **TTL**: Configured per operation (default 120 seconds, patch applications default to 60 seconds).
- **Atomic Acquisition**: Executes Redis command:
  ```text
  SET autogenesis:lock:project:<id> <payload> EX <ttlSeconds> NX
  ```
  The `NX` (Not eXists) argument guarantees atomic mutual exclusion across all application servers.

### Lock Payload Structure
Stored as serialized JSON:
```json
{
  "ownerToken": "d4a8ef71-3329-4b6e-a134-c48e89f31a2c",
  "acquiredAt": 1727204400000,
  "operation": "apply-changes",
  "changeCount": 4
}
```

---

## 3. Ownership Safety & Reentrancy Guards

### 3.1 Random Ownership Tokens
Every lock acquisition generates a cryptographically random UUID token (`ownerToken`).
Releasing a lock requires providing the matching `ownerToken`:

1. The service checks the current lock value in Redis.
2. If the lock does not exist, release returns `lock_not_held`.
3. If the stored `ownerToken` does not match the caller's token, the release attempt is rejected (`ownership_mismatch`) and a security warning is logged with redacted tokens.
4. Only when tokens match is `DEL` executed.

### 3.2 Deadlock Prevention via TTL
Even if an application server process crashes or terminates abruptly (OOM, SIGKILL), the Redis key TTL automatically expires, preventing indefinite project deadlocks.
Operations needing extended execution time can call `extendLock(projectId, ownerToken, additionalSeconds)`.

---

## 4. Protected Endpoints & Integration

The following mutation pathways enforce distributed project locking:
1. `POST /api/ai/apply-changes`:
   - Acquires project lock before touching workspace disk or Git index.
   - If locked, responds immediately with `HTTP 409 Conflict` (`project_locked`).
   - Releases lock safely in `finally` block.
2. `POST /api/ai/undo`:
   - Acquires project lock before reverting files or resetting Git commits.
   - Releases lock safely in `finally` block.

---

## 5. Resilience & Degraded Mode

- **Redis Outages**: If Redis is unreachable, `acquireLock` catches connection errors, logs structured warnings, and rejects contention gracefully rather than crashing the node process.
- **Local Dev Fallback**: In environments without a Redis server, `InMemoryRedisFallback` provides identical `NX` and TTL semantics in-process, enabling zero-dependency local testing.
