# AutoGenesis — Scalability & Distributed Systems Audit

## 1. Executive Summary

This document evaluates the architectural bottlenecks, scaling limitations, and distributed systems requirements for the AutoGenesis platform.

AutoGenesis executes complex, multi-stage generative pipelines combining AI reasoning, AST analysis, filesystem I/O, compilation toolchains (`tsc`), and Git version control. This workload is **compute-intensive, I/O-intensive, and long-running** (often spanning 30 to 180+ seconds). Running this workload synchronously within HTTP request lifecycles on single-instance Node.js process memory creates severe reliability and horizontal scaling bottlenecks.

This audit establishes the concrete architectural rationale for introducing asynchronous background processing, server-side distributed state (Redis), and containerized isolation.

---

## 2. Background Jobs & Asynchronous Operations Evaluation

### 2.1 Current vs. Recommended Operations Matrix

| Operation | Current Execution Model | Recommended Execution Model | Justification & Architectural Impact |
| :--- | :--- | :--- | :--- |
| **PRD Generation** | Synchronous REST (`/api/plan/prd`) with 35s timeout | **Asynchronous Job** (Worker) | LLM inference takes 15–40s. Any provider latency spike causes client 504 Gateway Timeout. Should be queued with job status polling or SSE subscription. |
| **Implementation Plan** | Synchronous REST (`/api/plan/implementation-plan`) | **Asynchronous Job** (Worker) | Follows PRD generation and takes 20–45s. Running inside HTTP handler risks connection termination. |
| **Multi-File Code Gen** | Synchronous SSE (`/api/ai/orchestrate` & `/api/generate`) | **Asynchronous Job** (Worker) | Generates multiple files sequentially (30–120s). If client disconnects or network drops, execution is tied to Express process RAM. |
| **Compilation Check (`tsc`)** | Synchronous Child Process (`execSync`) inside HTTP thread | **Asynchronous Job** (Worker Sandbox) | `npx tsc --noEmit` is CPU and memory heavy (200–500MB RAM spike). Running in HTTP request thread blocks the Node.js event loop and risks OOM crash. |
| **Auto-Repair Loop** | Synchronous loop (up to 3 cycles) in HTTP thread | **Asynchronous Job** (Worker) | 3 repair cycles with LLM calls can extend execution to 300+ seconds. Impossible to sustain reliably over synchronous HTTP. |
| **Workspace Indexing** | Synchronous disk scan in memory (`workspaceIndexer`) | **Synchronous with Cache** | File indexing on small/medium workspaces takes <150ms. Asynchronous worker is unnecessary overhead; in-memory cache with file watcher is sufficient. |
| **Git Commit & Push** | Synchronous `execSync` (`/api/git/sync`) | **Asynchronous Job** (Worker) | Network operations to GitHub (`git push`) depend on remote latency and credentials. Should run asynchronously to prevent blocking editor UI. |
| **Project Creation** | Synchronous Supabase Insert | **Synchronous** | Simple DB write (<50ms). Moving to queue would introduce unnecessary latency. |

---

## 3. Redis Evaluation

Redis is **not** currently installed. This section determines exactly where Redis provides measurable architectural value and where it would be an unnecessary layer of complexity.

### 3.1 Caching
* **Project Metadata & Settings**: **Low Value for Redis**. Supabase with connection pooling and standard query caching handles project metadata reads in <10ms. Adding Redis here introduces cache invalidation complexity without noticeable gain.
* **PRD & Implementation Plans**: **Medium Value**. Can be cached by `prompt_hash` to prevent expensive re-generation for identical prompts, saving LLM tokens.
* **AI Provider Availability & Latency Matrix**: **High Value**. A shared in-memory Redis key tracking healthy vs rate-limited OpenRouter models allows all server instances to skip failing models instantly without repeating 60s timeouts.

### 3.2 In-Flight Generation State
* **Current State**: Stored in a local JavaScript Map (`activeOrchestrations = new Map()`) inside `backend/server.js`.
* **Problem**: If Server A receives the job, Server B knows nothing about it. If the client refreshes and load balancing hits Server B, the user sees `active: false` and loses progress.
* **Redis Value**: **Critical**. Redis provides a centralized, shared transient store:
  ```text
  Key: generation:orch_1727008123
  Type: Hash
  Fields:
    - projectId: "proj_abc"
    - status: "running"
    - currentStep: "validating"
    - progress: 65
    - startedAt: 1727008123000
    - lastHeartbeat: 1727008145000
  TTL: 3600 (auto-expiring)
  ```

### 3.3 Rate Limiting
* **Current State**: Stored in local Map (`rateLimitStore = new Map()`) in Express.
* **Problem**: In a horizontally scaled deployment with 3 instances, a user gets 3x the allowed rate limit because instances do not share memory.
* **Redis Value**: **High**. Redis atomic operations (`INCR`, `EXPIRE`) implement an exact global sliding-window rate limiter across all ingress nodes.

### 3.4 Distributed Locks
* **Current State**: No locking. If a user clicks "Generate" or "Repair" twice, two concurrent orchestrations run simultaneously in the same workspace directory, corrupting disk files and Git state.
* **Redis Value**: **Critical**. A distributed Redlock on `lock:project:<projectId>` guarantees only one agent pipeline modifies a project workspace at any time.

### 3.5 Job Queue
* **Current State**: No queue. All jobs run immediately as long-running HTTP/SSE streams.
* **Redis Value**: **High**. A Redis-backed queue (e.g. BullMQ) allows decoupling the Next.js API layer from background worker execution.

---

## 4. Browser Cookies vs. Redis State Analysis

A foundational architectural requirement is distinguishing between client-side cookie transport and server-side distributed storage:

```mermaid
graph TD
    subgraph ClientStorage [Browser Client Tier]
        Cookie["Browser Cookies<br/>(sb-access-token, sb-refresh-token)"]
    end

    subgraph EdgeTier [Edge / API Gateway]
        Middleware["Next.js Proxy / Middleware<br/>(Validates JWT signature)"]
    end

    subgraph RedisTier [Server-Side In-Memory Tier - Redis]
        ActiveJobs["generation:<id> (In-flight progress)"]
        RateLimits["ratelimit:<ip> (Global sliding window)"]
        DistLocks["lock:project:<id> (Mutual exclusion)"]
        PubSub["Socket.IO Redis Adapter (Cross-node events)"]
    end

    subgraph DataTier [Persistent Data Tier - PostgreSQL]
        UserData["auth.users / public.profiles"]
        ProjectData["public.projects / public.files"]
    end

    Cookie -->|Sent with every HTTPS request| Middleware
    Middleware -->|Verifies JWT / extracts user_id| UserData
    Middleware -->|Checks / acquires lock| DistLocks
    Middleware -->|Checks global quota| RateLimits
    Middleware -->|Publishes job| ActiveJobs
```

### Detailed Comparison Table

| Attribute | Browser Cookie | Redis Server Store |
| :--- | :--- | :--- |
| **Physical Location** | User's browser storage | Dedicated server memory pool |
| **Payload Size Limit** | 4 KB maximum per domain | Gigabytes (RAM capacity) |
| **Network Overhead** | Sent over the wire with *every* HTTP request | Zero network overhead on client request; accessed via internal VPC |
| **Security Surface** | Vulnerable to XSS (if not HttpOnly) or CSRF | Protected inside private subnet; zero client exposure |
| **Primary Use Cases** | Authentication JWTs, CSRF tokens, guest flag | In-flight execution progress, rate limit counters, distributed locks, queues |
| **Lifecycle** | Tied to browser session or cookie expiry date | Configurable TTLs (seconds to hours), independent of client connections |

**Conclusion**: Cookies and Redis are **complementary, not interchangeable**. Cookies transport user identity to the server; Redis coordinates server-side distributed work on behalf of that identity.

---

## 5. Database Replication Evaluation

### 5.1 Primary vs. Read Replicas
PostgreSQL replication introduces a Primary writer database that streams WAL logs to one or more Read Replicas:

```text
                     ┌──────────────────┐
                     │   Next.js API    │
                     └─────────┬────────┘
                               │
               ┌───────────────┴───────────────┐
               ▼ Writes                        ▼ Reads
      ┌─────────────────┐             ┌─────────────────┐
      │ Primary Postgre │─ ─ WAL ─ ─ >│  Read Replica   │
      │   (Supabase)    │             │   (Read Only)   │
      └─────────────────┘             └─────────────────┘
```

### 5.2 Current Workload Analysis
* **Read / Write Ratio**: Approximately **65% Reads / 35% Writes**.
* **Query Patterns**:
  - Dashboard: reads `projects` by `user_id` (indexed, <5ms).
  - Workspace opening: reads `files` and `chats` for single `project_id` (indexed, <15ms).
  - Generation: batch writes/upserts to `files`, `execution_logs`, and `build_history`.
* **Consistency Requirement**: **Strict Read-Your-Own-Writes**. When an AI agent generates a file and writes to the DB, the client must immediately read back that exact file version. Asynchronous replication lag (even 50–200ms) would cause the editor to display stale code or raise false conflict errors.

### 5.3 Replication Verdict
> **Replication is NOT justified at current scale.**

**Reasoning**:
A single managed PostgreSQL instance (Supabase Pro 2-core / 4GB RAM) comfortably handles over **1,500 queries per second** when indexes are utilized. AutoGenesis's current database load is well below 50 QPS. Introducing read replicas today would add replica lag management, connection pooling routing complexity, and cost without addressing any active bottleneck.

---

## 6. Database Sharding Evaluation

### 6.1 Sharding Strategies Evaluated
1. **User-Based Sharding** (`user_id -> Shard ID`):
   - All projects and files for User A live on Shard 1.
   - Cross-user collaboration (team invites, public templates) requires expensive distributed 2-phase commits or cross-shard routing.
2. **Project-Based Sharding** (`project_id -> Shard ID`):
   - All assets for Project X live on Shard 2.
   - User dashboard query (`SELECT * FROM projects WHERE user_id = ...`) becomes a scatter-gather query spanning every shard in the cluster.

### 6.2 Sharding Verdict
> **Database sharding is completely unjustified and STRONGLY DISCOURAGED for AutoGenesis at this stage.**

**Reasoning**:
PostgreSQL on modern NVMe hardware handles **terabytes of relational data and hundreds of thousands of active users** before partitioning or sharding is required. Sharding breaks ACID guarantees, eliminates foreign key constraints, complicates backups, and makes migrations high-risk. AutoGenesis will remain on a single well-indexed PostgreSQL database until measurable dataset size exceeds 500GB or write throughput saturates vertically scaled instances.

---

## 7. Docker & Containerization Evaluation

### 7.1 Current Docker State
* `Dockerfile` (root): Builds backend Express server with Node 20 and Alpine Linux.
* `frontend/Dockerfile`: Builds standalone Next.js 16 container.
* `docker-compose.prod.yml`: Combines Nginx reverse proxy, Next.js frontend, and Express backend.

### 7.2 Service Containerization Architecture
When moving to distributed production, the application should be decoupled into 4 distinct container roles:

```mermaid
graph TD
    subgraph ContainerServices [Production Container Topology]
        Web[Container 1: Next.js Web Frontend & API Gateway]
        API[Container 2: Express Orchestrator API Service]
        Worker[Container 3: Background AI & Build Worker Pool]
        RedisC[Container 4: Redis Cache / Queue Store]
    end

    Web -->|Publishes Jobs| RedisC
    API -->|Publishes Jobs| RedisC
    Worker -->|Consumes Jobs| RedisC
    Worker -->|Writes Code & Logs| DB[(Supabase PostgreSQL)]
```

### 7.3 Container Justifications
* **Worker Container Isolation**: Executing `npx tsc` and `git` commands inside dedicated worker containers isolates CPU spikes and memory consumption from the user-facing web tier.
* **Ephemeral Sandboxing**: Worker containers can be given isolated file mounts per job, preventing cross-project file pollution.

---

## 8. Failure & Recovery Analysis

| Failure Scenario | Current Behavior | Gap / Risk | Target Recovery Architecture |
| :--- | :--- | :--- | :--- |
| **AI Provider Times Out** | Cycles through candidate models (60s each). If all fail, falls back to heuristic engine. | Compounding timeouts take up to 300s, causing upstream HTTP proxy 504. | Fast circuit-breaker (5s max timeout per model); failover directly to worker retry queue. |
| **AI Provider Returns HTTP 429** | Fast failover to next model candidate without delay. | If all free models are rate-limited, generation fails or returns fallback. | Exponential backoff retry in background queue; fallback to paid/dedicated pool. |
| **Node.js Process Crashes** | All active generations in RAM are destroyed. WebSockets disconnect. | User loses all progress; disk workspace may be left in partial state. | Worker restarts job from last checkpoint persisted in Redis/Supabase. |
| **Database Temporarily Offline** | Requests fail with 500 errors. `proxy.ts` catches and redirects to login. | Data cannot be read or written. | Read-through caching for project metadata; queue writes in Redis until DB recovers. |
| **Redis Temporarily Offline** | N/A (Redis not yet installed). | When introduced, failure could stall the pipeline if not handled. | Graceful degradation: fall back to direct DB queries and local memory rate-limiting. |
| **User Closes Browser / Drops** | Express continues running task; progress events stream to dead client. | Wasted LLM tokens if user never returns. | Worker continues job to completion; stores artifact in DB. Client retrieves full result on next visit. |
| **User Submits Same Request Twice** | Both requests run concurrently in same workspace directory. | Race condition: files overwritten concurrently, Git index locked. | Distributed lock (`lock:project:<id>`) rejects or deduplicates second request immediately. |
| **Worker Crashes Halfway** | Partial files written to disk; Supabase `public.files` out of sync. | Workspace corrupted; build tests fail permanently. | Atomic staging directory: changes only copied to workspace and committed to Git on job success. |
