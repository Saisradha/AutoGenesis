# AutoGenesis Distributed Socket.IO Architecture

## 1. Overview & Problem Statement

AutoGenesis delivers real-time AI project generation feedback, streaming console logs, and workspace updates to the frontend via WebSockets (Socket.IO).
In a single-instance setup, Socket.IO manages client connections in local process memory.
However, in a multi-instance production cluster:
1. Client establishes WebSocket connection to **Instance 1**.
2. AI orchestration or worker executes on **Instance 2**.
3. Emitting `io.to(roomId).emit(...)` on Instance 2 fails to reach the user because Instance 2 has no local socket for that user.

To eliminate this boundary, AutoGenesis Phase 2 incorporates `@socket.io/redis-adapter` with Redis Pub/Sub.

---

## 2. Architecture & Pub/Sub Flow

```text
[Browser Client] ──WebSocket──> [Node Instance 1]
                                       │
                                (Redis Adapter)
                                       │
                         [Redis Pub/Sub Channel: socket.io#...]
                                       │
                                (Redis Adapter)
                                       │
[AI Worker] ───────.emit()─────> [Node Instance 2]
```

### Dedicated Pub/Sub Connections
Because Redis connections in subscriber mode cannot execute regular read/write commands, `redisService.createPubSubClients()` instantiates two dedicated, lightweight Redis clients:
- **`pubClient`**: Broadcasts event packets to the cluster.
- **`subClient`**: Listens for incoming cluster broadcasts and routes them to local sockets.

---

## 3. Room Management & Event Lifecycle

Clients join generation rooms using explicit lifecycle events:
- **`join:generation`**: Joins room `generation:{generationId}`
- **`leave:generation`**: Leaves room `generation:{generationId}`

### Broadcast Primitives
- `broadcastGenerationProgress(generationId, data)`: Emits `generation:progress`
- `broadcastGenerationComplete(generationId, data)`: Emits `generation:complete`
- `broadcastGenerationError(generationId, data)`: Emits `generation:error`

---

## 4. Fallback & Local Dev Resilience

If `REDIS_URL` is not configured, or if Redis is unreachable during startup:
- `createPubSubClients()` returns `null`.
- Socket.IO gracefully operates on its default in-memory adapter.
- Local development and single-container deployments require zero external dependencies.
