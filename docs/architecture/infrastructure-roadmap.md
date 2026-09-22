# AutoGenesis — Infrastructure Roadmap & Scalability Maturity Model

## 1. Executive Summary

This document provides an actionable, phase-by-phase engineering roadmap for scaling AutoGenesis. 

The strategy follows the core principle:
> **Simple → Reliable → Observable → Scalable → Distributed**

AutoGenesis must not prematurely introduce distributed infrastructure (such as sharding or multi-region replication) before fundamental reliability, idempotency, and asynchronous worker patterns are established.

---

## 2. Scalability Maturity Model

```mermaid
graph TD
    S0[Stage 0: Current Architecture<br/>Single Express + Next.js monolith, in-memory RAM maps, local disk]
    S1[Stage 1: Reliability & Fast Failovers<br/>Circuit breakers, 6s timeouts, distributed locks, idempotency]
    S2[Stage 2: Redis State & Coordination<br/>In-flight task tracking, global rate limiting, Socket.IO adapter]
    S3[Stage 3: Background Worker Pool<br/>BullMQ job queue for PRD, Plan, Code Gen, compilation checks]
    S4[Stage 4: Containerized Sandboxing<br/>Isolated Docker runner environments for tsc build checks]
    S5[Stage 5: Horizontal Web Scaling<br/>Multi-pod stateless Next.js behind Load Balancer]
    S6[Stage 6: PostgreSQL Read Replicas<br/>Dedicated replica for analytics and dashboard reads when QPS > 1,500]
    S7[Stage 7: Database Sharding<br/>Partitioning only when single instance reaches 500GB+ / 10k QPS]

    S0 --> S1
    S1 --> S2
    S2 --> S3
    S3 --> S4
    S4 --> S5
    S5 --> S6
    S6 --> S7
```

### Stage 0 — Current Architecture (Present Baseline)
* **Description**: Express 5 backend and Next.js 16 frontend running on a single host. All active generation state, rate limits, and Socket.IO connections reside in Node.js process RAM. Project workspaces live on the local host filesystem. Supabase PostgreSQL serves as the persistent database.
* **Limitations**: Server restarts kill ongoing generations; HTTP connections timeout during slow LLM calls; multiple instances cannot share state.

### Stage 1 — Reliability & Fast Failovers [COMPLETED IN PHASE 1]
* **Status**: Complete.
* **Accomplishments**:
  - Separated AI timeout constants (`MODEL_CONNECT_TIMEOUT_MS: 5s`, `MODEL_RESPONSE_TIMEOUT_MS: 25s`, `MODEL_CANDIDATE_DEADLINE_MS: 60s`, `ORCHESTRATION_DEADLINE_MS: 180s`).
  - Implemented process-local circuit breakers (`modelCircuitStore`) on OpenRouter candidate endpoints with 60s/300s cooldowns and fast failover on non-retryable 401/403 auth errors.
  - Implemented request idempotency deduplication (`idempotencyKey` and duplicate prompt checks) and removed all hardcoded fallback API credentials.
  - Added structured request correlation IDs (`X-Correlation-Id`) to every frontend and backend log line with deep credential sanitization.
  - Bounded child-process compilation and command execution with 45s hard timeouts, process tree termination, and 512KB buffer caps.

### Stage 2 — Redis State & Coordination
* **Focus**:
  - Install Redis 7+ instance (managed via Upstash, Redis Cloud, or Docker).
  - Migrate `activeOrchestrations` from in-process JavaScript `Map` to Redis Hashes with automatic TTLs.
  - Migrate `rateLimitStore` to Redis atomic sliding-window counters.
  - Implement distributed locks (`lock:project:<projectId>`) to prevent concurrent workspace corruption.
  - Mount `@socket.io/redis-adapter` so WebSockets can span multiple Node processes.

### Stage 3 — Background Worker Pool
* **Focus**:
  - Introduce BullMQ on top of Redis.
  - Decouple Next.js API handlers from AI generation execution. Next.js enqueues job and returns HTTP 202 (`jobId`).
  - Dedicated worker processes consume jobs from `generation-jobs` queue.
  - Progress updates publish to Redis Pub/Sub; Next.js streams them to clients via SSE/WebSockets.

### Stage 4 — Containerized Sandboxing
* **Focus**:
  - Package worker execution in isolated Docker containers.
  - Execute `tsc --noEmit` and build validations in isolated sandbox directories with strict 1GB RAM limits, protecting web servers from memory exhaustion.
  - Implement clean workspace volume lifecycle management.

### Stage 5 — Horizontal Web Scaling
* **Focus**:
  - Deploy multiple stateless Next.js web instances behind an Nginx or cloud application load balancer.
  - Zero local disk affinity required; all state resides in Redis or Supabase.
  - Auto-scale web nodes based on incoming HTTP request volume.

### Stage 6 — Database Replication (Future)
* **Focus**:
  - Configure PostgreSQL Read Replicas on Supabase.
  - Route read-heavy, latency-tolerant queries (dashboard history, public template browsing, audit log queries) to read replicas.
  - Retain all project generation and file upsert writes on the Primary instance.

### Stage 7 — Database Sharding (Strictly Future / Conditional)
* **Focus**:
  - Introduce table partitioning or multi-tenant sharding *only* if measurable database capacity limits are reached.

---

## 3. Technology Decision Table

| Technology | Architectural Purpose | Needed Now? | Future Role | Concrete Trigger for Adoption |
| :--- | :--- | :---: | :---: | :--- |
| **Supabase Auth** | User authentication, session management, OAuth | **YES** | Permanent | Already active. Zero need to replace; handles identity correctly. |
| **PostgreSQL** | Primary relational database (ACID storage) | **YES** | Permanent | Core storage for all relational entities and Row Level Security. |
| **Cookies** | Transporting authenticated JWT tokens to server | **YES** | Permanent | Standard HTTP transport for Supabase SSR tokens. |
| **Redis** | Shared in-flight state, locks, rate limits | **YES (Phase 2)** | Core Coordination | When moving beyond a single server PID or when users lose state on refresh. |
| **Job Queue (BullMQ)** | Decoupling long-running AI tasks from HTTP | **YES (Phase 3)** | Core Pipeline | When generation tasks regularly exceed safe HTTP proxy timeout limits (30s+). |
| **Workers** | Executing code generation and `tsc` builds | **YES (Phase 3)** | Core Compute | When `tsc --noEmit` child processes cause high CPU/RAM spikes on web server. |
| **Docker** | Isolating build sandboxes & production deploy | **YES (Phase 4)** | Deployment & Sandbox | For uniform staging/production parity and compilation isolation. |
| **Load Balancer** | Distributing traffic across multiple web nodes | **NO (Stage 5)** | Horizontal Scaling | When concurrent active web users exceed single-server capacity (>500 concurrent). |
| **Read Replication** | Offloading read queries from primary database | **NO (Stage 6)** | Read Scaling | When database read queries exceed 1,500 QPS or CPU > 75% on Primary DB. |
| **Database Sharding** | Partitioning database across physical nodes | **NO** | Deep Future Only | When single PostgreSQL instance exceeds 500GB storage or 10,000 writes/sec. |

---

## 4. Real Scaling Triggers & Thresholds

| Technology | Metric / Signal | Adoption Trigger Threshold | Measurement Method |
| :--- | :--- | :--- | :--- |
| **Redis In-Flight State** | Generation State Drop Rate | >0% of users reporting lost state on refresh | Application logs on `/api/ai/orchestrate/active` returning 404/false |
| **Distributed Locks** | Workspace Race Conditions | >1 concurrent generation on same `projectId` | Audit logs showing overlapping file writes for identical `projectId` |
| **Job Queue & Workers** | HTTP Request Timeout Rate | >2% of AI generation requests returning 504 Gateway Timeout | Reverse proxy / Nginx error logs |
| **Compilation Sandbox** | Node.js Process Memory Usage | Web container RAM > 80% during `tsc` build runs | Prometheus metric `process_resident_memory_bytes` |
| **Horizontal Web Nodes** | Web Request Concurrency | Sustained >200 concurrent HTTP requests or CPU > 70% | Application load balancer metrics |
| **Database Replication** | Database Read Latency / QPS | Read QPS > 1,500 or DB CPU sustained > 75% | Supabase Dashboard / `pg_stat_statements` |
| **Database Sharding** | Database Storage Volume | Primary DB table size > 500 GB or write IOPS saturated | PostgreSQL disk usage metrics |

---

## 5. Recommended Implementation Sequence

To scale AutoGenesis systematically without breaking existing functionality, execute implementation in this exact order:

```text
Phase 1: Reliability & Fast Failover
  ├── Reduce candidate model timeouts to 6s (eliminate 60s stalls)
  ├── Remove hardcoded API key fallback strings
  └── Standardize correlation IDs across frontend and backend

Phase 2: Redis State & Coordination Layer
  ├── Deploy Redis instance
  ├── Migrate activeOrchestrations to Redis Hashes (shared state)
  ├── Implement Redlock on lock:project:<projectId>
  └── Install @socket.io/redis-adapter for WebSocket cross-node broadcasting

Phase 3: Background Worker Pipeline
  ├── Implement BullMQ queue for generation and build jobs
  ├── Convert POST /api/ai/orchestrate to asynchronous job enqueueing
  └── Add SSE / WebSocket job progress subscription endpoint

Phase 4: Containerized Sandbox Isolation
  ├── Run tsc compilation and Git operations inside isolated worker containers
  └── Enforce strict 1GB RAM and CPU limits on compilation sandboxes

Phase 5: Horizontal Web Scaling
  ├── Deploy multiple stateless Next.js web instances behind Load Balancer
  └── Validate zero session drop or WebSocket disconnects across instances

Phase 6: Database Read Replication (When Triggered)
  └── Configure read replica on Supabase when read QPS justifies offloading

Phase 7: Database Sharding (Only if Ever Justified)
  └── Table partitioning or tenant-based sharding
```
