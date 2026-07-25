# Production Dockerization Guide

---

## 1. Multi-Stage Docker Build Architecture

AutoGenesis utilizes multi-stage Docker builds to ensure minimal image footprints and zero build-dependency leakage into production runners.

```
[ Stage 1: deps ]    --> Installs production node_modules
[ Stage 2: builder ] --> Compiles Next.js standalone bundle / JS code
[ Stage 3: runner ]  --> Ultra-small Alpine Linux execution image
```

---

## 2. Container Summary

- **Frontend Container (`frontend/Dockerfile`)**: Exposes port 3000, runs Node 20 Alpine as unprivileged `nextjs` user.
- **Backend Container (`backend/Dockerfile`)**: Exposes port 5000, runs Node 20 Alpine as unprivileged `expressjs` user with automated `HEALTHCHECK`.
- **Nginx Container (`infra/nginx/Dockerfile`)**: Listens on ports 80/443, handles WebSocket upgrades and static caching.

---

## 3. Docker Commands Reference

```bash
# Build production images
docker-compose -f docker-compose.prod.yml build

# Start production containers in background
docker-compose -f docker-compose.prod.yml up -d

# View container status & health
docker-compose -f docker-compose.prod.yml ps

# View container logs
docker-compose -f docker-compose.prod.yml logs -f --tail=100
```
