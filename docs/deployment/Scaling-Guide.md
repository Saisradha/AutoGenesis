# Scaling & High-Availability Architecture Guide

---

## 1. Stateless Backend Cluster Architecture

AutoGenesis achieves horizontal scalability by keeping Express API instances stateless.

```
[ Load Balancer / Nginx ]
        │
  ┌─────┴─────┐
  ▼           ▼
[Backend 1] [Backend 2]
  └─────┬─────┘
        ▼
[ Redis Cluster (Session & Socket Adapter) ]
```

---

## 2. Horizontal Scaling Steps

1. Configure a shared Redis cluster URL in `REDIS_URL`.
2. Attach `@socket.io/redis-adapter` to publish Socket.io generation events across multiple node containers.
3. Scale backend service instances:
   ```bash
   docker-compose -f docker-compose.prod.yml scale backend=3
   ```
