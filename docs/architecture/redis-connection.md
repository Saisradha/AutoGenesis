# AutoGenesis Redis Connection Architecture

## 1. Overview

Phase 2 introduces a centralized Redis coordination layer to transition AutoGenesis from process-bound state to multi-instance distributed coordination.

```text
[ Client Request ]
        │
        ▼
[ Next.js API Routes / SSR ]
        │
        ▼  (HTTP / WebSocket)
[ Express Backend (Port 5000) ]
        │
        ├── Redis Config (backend/config/redis.js)
        │
        ├── Redis Connection Service (backend/services/redisService.js)
        │       │
        │       ├── [ Real Redis Client (ioredis) ] ──▶ redis://127.0.0.1:6379 (Production / Cluster)
        │       │
        │       └── [ In-Memory Fallback Adapter ] ──▶ Local Map Store (Degraded / Dev Mode)
        │
        └── Health Endpoint: GET /api/health/redis
```

---

## 2. Connection Lifecycle & Resilience

### 2.1 State Transitions
The connection manager (`backend/services/redisService.js`) maintains an internal finite state machine:
* `uninitialized`: Service loaded but no connection attempt triggered.
* `connecting`: TCP socket connection in progress.
* `ready`: Redis server authenticated and ready to receive commands.
* `reconnecting`: Network interruption; exponential backoff active.
* `error`: Driver error logged with credentials automatically sanitized.
* `closed`: Connection closed gracefully or abruptly.
* `fallback`: Degraded mode active; operations route to in-memory fallback.

### 2.2 Reconnect Policy
* **Base Delay**: 250ms
* **Max Delay**: 3000ms
* **Max Retries**: 10 attempts
* **Offline Queue**: Enabled (`enableOfflineQueue: true`), queuing commands during transient blips.

---

## 3. Graceful Shutdown

On process termination (`SIGINT` or `SIGTERM`):
1. Express stops accepting new HTTP connections.
2. Active WebSocket connections are notified.
3. `redisService.disconnectRedis()` executes `QUIT`, flushing active command buffers before closing the TCP socket.
4. Process terminates cleanly with exit code `0`.

---

## 4. Health Check Specification

### Endpoint: `GET /api/health/redis`
* **Healthy Response (200 OK)**:
  ```json
  {
    "status": "ok",
    "connected": true,
    "isFallback": false,
    "latencyMs": 2,
    "timestamp": "2026-09-24T16:00:00.000Z"
  }
  ```
* **Degraded / Local Fallback Response (200 OK)**:
  ```json
  {
    "status": "ok",
    "connected": false,
    "isFallback": true,
    "latencyMs": 0,
    "timestamp": "2026-09-24T16:00:00.000Z"
  }
  ```
* **Offline Response (503 Service Unavailable)**:
  ```json
  {
    "status": "down",
    "connected": false,
    "isFallback": true,
    "error": "Connection refused",
    "latencyMs": 5001,
    "timestamp": "2026-09-24T16:00:00.000Z"
  }
  ```
