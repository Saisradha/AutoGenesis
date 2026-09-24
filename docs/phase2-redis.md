# AutoGenesis — Phase 2: Redis State & Distributed Coordination

## Overview

Phase 2 transforms AutoGenesis from a single-process, in-memory application into a
**distributed-ready architecture** backed by Redis. All ephemeral state that previously
lived only inside a single Node.js process is now persisted externally so that multiple
server instances can safely co-operate without coordination overhead.

---

## What Was Built

### A. Redis Foundation

| Component | File | Purpose |
|-----------|------|---------|
| Redis configuration | `backend/config/redis.js` | URL, key prefix, TTL constants, server-only guard |
| Redis service | `backend/services/redisService.js` | Singleton client, in-memory fallback, lifecycle, health |
| Redis key helpers | `backend/services/redisKeys.js` | Namespaced key factory (`autogenesis:<scope>:<id>`) |
| Redis TTL helpers | `backend/services/redisTtl.js` | `safeExpire`, `extendTtl`, TTL constants |

### B. Distributed State Persistence

| Component | File | Purpose |
|-----------|------|---------|
| Generation state repo | `backend/services/generationStateRepository.js` | Full generation lifecycle stored in Redis hashes |
| Project lock service | `backend/services/projectLockService.js` | Atomic NX-EX distributed locks with ownership tokens |
| Rate limit repository | `backend/services/rateLimitRepository.js` | INCR-based atomic rate counters with window TTL |
| Model health repository | `backend/services/modelHealthRepository.js` | Cross-instance 429/404 cooldown coordination |

### C. Socket.IO Coordination

| Component | File | Purpose |
|-----------|------|---------|
| Redis adapter | `backend/server.js` | `@socket.io/redis-adapter` with pub/sub clients |
| Cross-instance rooms | Server integration | Events broadcast across all server instances |

### D. Fault Tolerance & Security

| Capability | Details |
|-----------|---------|
| Degraded-mode fallback | If Redis is unreachable, `InMemoryRedisFallback` is used transparently |
| Automatic reconnection | `redisService.js` reconnects on disconnect events |
| Credential sanitization | `sanitizeRedisError()` redacts passwords and AUTH tokens from all logs |
| Server-only enforcement | `assertServerOnlyEnvironment()` prevents Redis config from loading in browser |

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────┐
│                   Client Browser                    │
└──────────────────────────┬──────────────────────────┘
                           │ HTTP / WebSocket
          ┌────────────────┴────────────────┐
          │         Load Balancer           │
          └──────────┬──────────┬───────────┘
                     │          │
          ┌──────────▼──┐  ┌────▼──────────┐
          │  Server 1   │  │   Server 2    │   ← Any number of instances
          │  (Node.js)  │  │  (Node.js)    │
          └──────┬──────┘  └──────┬────────┘
                 │                │
          ┌──────▼────────────────▼──────┐
          │            Redis             │
          │  ┌─────────────────────────┐ │
          │  │  Generation State       │ │  Hash per execution
          │  │  Project Locks          │ │  SET NX EX (atomic)
          │  │  Rate Limit Counters    │ │  INCR with window TTL
          │  │  Model Health/Cooldown  │ │  Hash with structured state
          │  │  Socket.IO Pub/Sub      │ │  Cross-instance event relay
          │  └─────────────────────────┘ │
          └──────────────────────────────┘
```

---

## Key Namespace Layout

```
autogenesis:gen:<executionId>          → Hash  — generation run state
autogenesis:active:<projectId>         → String — active executionId for project
autogenesis:lock:<projectId>           → String — distributed lock (NX EX)
autogenesis:rl:<scope>:<identifier>    → String — rate limit counter
autogenesis:mh:<modelId>              → Hash  — model failure counters / cooldown
autogenesis:room:<roomId>             → (Socket.IO adapter internal)
```

---

## Failover Behavior

```
Redis Available          → All state in Redis, full distributed coordination
Redis Temporarily Down   → InMemoryRedisFallback activated (degraded mode)
Redis Reconnects         → Automatic re-initialization, production mode restored
```

All services check connection status or use fail-open patterns — no hard crash on Redis loss.

---

## TTL Reference

| Key Type | Default TTL | Reasoning |
|----------|------------|-----------|
| Generation state | 3600 s (1 hour) | Covers longest possible generation run |
| Project lock | 120 s (2 min) | Safety expiry prevents stuck locks |
| Rate limit window | 60 s | Standard 1-minute rolling window |
| Model health | 300 s | Prevents extended cascade from transient failures |

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `REDIS_URL` | No | Redis connection URL (defaults to disabled) |
| `REDIS_ENABLED` | No | Explicitly enable/disable Redis (`true`/`false`) |

When `REDIS_URL` is absent or `REDIS_ENABLED=false`, the system runs entirely in-memory
with no external dependency.

---

## Test Coverage

Phase 2 ships **29 dedicated test files** covering:

| Suite | Focus |
|-------|-------|
| `redisConnection.test.js` | Client lifecycle, health check, fallback |
| `redisKeys.test.js` | Key namespacing and uniqueness |
| `redisTtl.test.js` | TTL helpers, expiration behavior |
| `redisOutage.test.js` | Degraded-mode activation |
| `redisRecovery.test.js` | Reconnection and mode restoration |
| `redisSecurityBoundary.test.js` | Credential redaction, sanitization |
| `lockAcquisition.test.js` | NX atomicity, ownership token |
| `lockContention.test.js` | Double-acquire rejection |
| `lockExpiration.test.js` | Auto-expiry of stale locks |
| `lockOwnershipSafety.test.js` | Unauthorized release prevention |
| `lockFailureHandling.test.js` | Lock ops under Redis error |
| `rateLimitShared.test.js` | INCR counter shared state |
| `rateLimitMultiInstance.test.js` | Cross-instance quota accumulation |
| `rateLimitExpiration.test.js` | Window expiry, counter reset |
| `modelHealthState.test.js` | Cooldown record persistence |
| `modelCooldownExpiration.test.js` | Cooldown TTL and auto-recovery |
| `socketAdapterInit.test.js` | Adapter initialization |
| `socketCrossInstance.test.js` | Cross-instance room broadcast |
| `generationLifecycle.test.js` | Full create/update/complete flow |
| `generationExpiration.test.js` | State TTL refresh on progress |
| `generationFailureHandling.test.js` | Error/timeout state transitions |
| `orchestrationResilience.test.js` | Orchestration under partial failure |
| `redisIntegration.test.js` | Cross-service coordination (10 scenarios) |

**Total: 139 tests · 0 failures**

---

## Migration Notes (from Phase 1)

Phase 1 delivered:
- Structured logging with correlation IDs
- Circuit breaker for AI model retries
- 180-second orchestration timeout
- Request deduplication

Phase 2 extends these guarantees across **multiple server instances** without breaking
any existing Phase 1 reliability properties. The Phase 1 test suite (`phase1Reliability.test.js`)
continues to pass unmodified.

---

## What Phase 3 Would Address

Phase 2 deliberately stops short of:

- **Job queue** (BullMQ): Long-running AI generation is still synchronous per request
- **Worker processes**: Computation-heavy tasks run in the HTTP request thread
- **Database persistence**: Generation state expires from Redis; no permanent storage
- **Horizontal auto-scaling**: Infrastructure provisioning and load balancer configuration

These are Phase 3 concerns once the Phase 2 coordination layer is validated in production.
