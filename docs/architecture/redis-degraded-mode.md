# AutoGenesis Redis Degraded-Mode & High Availability Architecture

## 1. Overview & Resilience Objective

Redis is a critical coordination tier in AutoGenesis Phase 2, managing generation states, distributed locks, cluster rate limiting, and model health.
However, in distributed systems, network partitions, Redis maintenance restarts, or cloud cache failovers can cause temporary Redis unavailability.

AutoGenesis implements a **Zero-Downtime Degraded Mode Architecture**:
No API endpoint or SSE generation run should ever crash with an uncaught exception solely due to Redis connection loss.

---

## 2. Connection Lifecycle & State Machine

The connection lifecycle managed in `backend/services/redisService.js` transitions through the following states:

```text
[UNINITIALIZED]
       │
       ▼
 [CONNECTING] ────────► [READY] (Active Redis operations)
       │                   │
       ▼                   ▼
    [ERROR] ─────────► [CLOSED]
       │                   │
       ▼                   ▼
 [RECONNECTING]       [FALLBACK / DEGRADED] (InMemoryRedisFallback)
```

### Exponential Backoff Strategy
- **Base delay**: 100ms
- **Max delay**: 3000ms
- **Max retries**: 10 attempts
- If retries exceed maximum threshold, the client triggers `forceDegradedMode()` and stops spamming the network.

---

## 3. InMemoryRedisFallback Capabilities

When degraded mode engages, `InMemoryRedisFallback` seamlessly substitutes for ioredis:

| Command | In-Memory Implementation |
|---|---|
| `get(key)` | Map lookup with automated TTL expiration check |
| `set(key, val, ...)` | Stores value with optional `EX` expiration and `NX` mutual exclusion |
| `setex(key, sec, val)` | Stores value with computed millisecond expiry |
| `incr(key)` | Atomic integer increment with TTL preservation |
| `expire(key, sec)` | Sets key TTL in milliseconds |
| `ttl(key)` | Returns remaining seconds until expiration (-1 if persistent, -2 if expired) |
| `del(key)` | Evicts key and associated TTL metadata |
| `hset / hget / hgetall` | Stores and retrieves hash objects |

---

## 4. Subsystem Behavior in Degraded Mode

1. **Generation State**:
   - Stores continue tracking generation steps locally.
   - Idempotency checks fall back to local process registries.
2. **Project Locks**:
   - `acquireLock` provides process-local mutex protection.
   - Operations log structured warnings and continue safely without deadlocking.
3. **Rate Limiting**:
   - `consume()` detects degraded mode and fails open (`allowed: true, degraded: true`).
   - Legitimate traffic continues uninterrupted.
4. **AI Model Health**:
   - Circuit breakers fall back to local `modelCircuitStore` in `aiModels.js`.

---

## 5. Recovery & Resumption

When Redis connectivity is restored:
- `resumeRedisMode()` executes a lightweight `PING`.
- Upon `PONG` response, `clientStatus` transitions back to `"ready"`.
- Requests automatically resume cluster-wide Redis coordination without requiring a process restart.
