# AutoGenesis — Target Scalable Architecture

## 1. Executive Summary

This document defines the proposed target architecture for AutoGenesis as it scales from a single-instance development setup into a resilient, production-grade distributed system.

The core principle guiding this design is:
> **Decouple interactive user-facing web requests from long-running, resource-intensive AI generation and compilation workloads.**

By moving long-running AI pipelines into asynchronous background workers and introducing Redis as a shared state and coordination layer, AutoGenesis achieves high reliability, sub-second web responsiveness, zero lost generation state, and horizontal scalability.

---

## 2. Target Architecture Diagram

```mermaid
graph TB
    Users([Active Users / Web Browsers])

    subgraph IngressTier [Ingress & Edge Routing Layer]
        LB[Cloud Load Balancer / Nginx Reverse Proxy<br/>SSL Termination & Static CDN Caching]
    end

    subgraph WebTier [Stateless Web Application Tier]
        Next1[Next.js App Instance #1<br/>UI & Lightweight API Routes]
        Next2[Next.js App Instance #2<br/>UI & Lightweight API Routes]
        NextN[Next.js App Instance #N<br/>Auto-Scaled Web Pods]
    end

    subgraph RedisTier [Distributed Coordination Tier - Redis]
        RedisStore[(Redis Cluster / Dragonfly)]
        Queue[BullMQ Job Queue: generation-jobs]
        PubSub[Redis Pub/Sub: Socket.IO Adapter]
        Locks[Distributed Project Locks: Redlock]
        RateLimit[Global Sliding-Window Rate Limiter]
        ActiveState[Ephemeral In-Flight State Store]
    end

    subgraph WorkerTier [Asynchronous Background Worker Tier]
        Worker1[Worker Node #1<br/>AI Planner & DocEngine]
        Worker2[Worker Node #2<br/>Code Generator & Patcher]
        WorkerN[Worker Node #N<br/>Isolated Sandbox: tsc & Git]
    end

    subgraph DataStorageTier [Persistent Storage & Data Tier]
        DB[(Supabase PostgreSQL 15+<br/>Projects, Files, Chats, RLS)]
        ObjectStorage[(S3 / Cloudflare R2<br/>Project Zip Backups & Artifacts)]
    end

    subgraph AIExternalTier [External AI Provider Pool]
        AIGateway[Resilient AI Gateway / LiteLLM]
        OpenRouter[OpenRouter Cloud]
        DirectLLM[Google Gemini / Anthropic Claude / OpenAI]
        FallbackEngine[Local Heuristic Autonomous Engine]
    end

    Users -->|HTTPS / WSS| LB
    LB --> Next1
    LB --> Next2
    LB --> NextN

    Next1 <--> PubSub
    Next2 <--> PubSub
    NextN <--> PubSub

    Next1 --> Locks
    Next1 --> RateLimit
    Next1 --> Queue
    Next2 --> Queue
    NextN --> Queue

    Queue --> Worker1
    Queue --> Worker2
    Queue --> WorkerN

    Worker1 <--> ActiveState
    Worker2 <--> ActiveState
    WorkerN <--> ActiveState

    Worker1 --> AIGateway
    Worker2 --> AIGateway
    AIGateway --> OpenRouter
    AIGateway --> DirectLLM
    AIGateway --> FallbackEngine

    Worker1 --> DB
    Worker2 --> DB
    WorkerN --> DB
    WorkerN --> ObjectStorage
    Next1 --> DB
    Next2 --> DB
```

---

## 3. Tier-by-Tier Architectural Specifications

### 3.1 Ingress & Edge Routing Tier
* **Technology**: Nginx or Cloudflare Edge Load Balancer.
* **Responsibilities**:
  - SSL/TLS termination (`certbot` / automated Let's Encrypt).
  - HTTP/2 and WebSocket upgrade negotiation (`Connection: Upgrade`).
  - Next.js static asset caching (`/_next/static/*` with `Cache-Control: public, max-age=31536000, immutable`).
  - IP-level DDoS throttling and WAF filtering.

### 3.2 Stateless Web Application Tier (Next.js)
* **Technology**: Next.js 16 running in containerized Alpine Linux (`output: "standalone"`).
* **Key Characteristics**:
  - **100% Stateless**: No local filesystem dependencies; no in-process state storage.
  - **Quick Execution**: Every HTTP request completes in <250ms. When a user requests code generation, Next.js enqueues a job into BullMQ and immediately returns a `jobId`.
  - **Real-Time Subscription**: Client connects via WebSocket (Socket.IO) or SSE. The Next.js instance subscribes to Redis Pub/Sub for that `jobId` and streams events to the client.

### 3.3 Distributed Coordination Tier (Redis)
* **Technology**: Redis 7.2+ or Dragonfly.
* **Subsystems**:
  1. **BullMQ Job Queue**: Holds queued generation, repair, and Git push jobs with retry policies and priority ordering.
  2. **Socket.IO Redis Adapter** (`@socket.io/redis-adapter`): Broadcasts WebSocket events across all Next.js instances. When Worker #2 completes a file, it emits an event to Redis; the Next.js instance connected to the user receives it and forwards it instantly.
  3. **Distributed Locks (Redlock)**: `lock:project:<projectId>` acquired before running modifications, preventing simultaneous write conflicts.
  4. **Global Rate Limiting**: Central sliding-window counters (`ratelimit:user:<id>`, `ratelimit:ip:<ip>`).
  5. **Ephemeral State**: Stores live step progress, token counters, and elapsed time with 1-hour TTL.

### 3.4 Asynchronous Worker Tier
* **Technology**: Node.js worker processes managed via Docker or Kubernetes.
* **Responsibilities**:
  - **PRD & Implementation Plan Synthesis**: Calls AI provider with retries and schema validation.
  - **Code Generation**: Generates multi-file code structures sequentially or in parallel batches.
  - **Sandboxed Compilation Checks**: Runs `tsc --noEmit` inside an isolated container with strict CPU and RAM limits (e.g. 1GB max), protecting web nodes from memory spikes.
  - **Git Operations**: Clones, commits, and pushes to GitHub without blocking user interactions.

### 3.5 Persistent Data & Storage Tier
* **Primary Database**: Supabase PostgreSQL 15+ (managed).
  - Houses structured relational data: users, projects, virtual file records, chat messages, and audit logs.
  - Row Level Security (RLS) guarantees data tenancy per authenticated user.
* **Object Storage** (AWS S3 or Cloudflare R2):
  - Used for complete project zip downloads, snapshot archives, and visual test screenshots.
  - Eliminates large binary storage from PostgreSQL tables.

### 3.6 AI Gateway & Resilience Tier
* **Dynamic Provider Gateway**:
  - Centralized routing layer wrapping OpenRouter, Google Gemini, Anthropic Claude, and OpenAI.
  - **Sequential Timeout Management**: 5s–8s timeout per candidate model (replacing current 60s timeout), ensuring fast failover.
  - **Circuit Breaker**: If a model returns 3 consecutive HTTP 429 or 5xx errors, it is marked unavailable in Redis for 5 minutes.
  - **Autonomous Fallback**: If all external providers fail, the autonomous heuristic engine fulfills the request locally.

---

## 4. Socket.IO Horizontal Scaling Architecture

In the current system, Socket.IO runs in a single process. In the target architecture, Socket.IO scales across multiple web instances using the Redis Streams/Pub-Sub adapter:

```text
  Client A (User 1)          Client B (User 2)
         │                          │
         ▼                          ▼
  ┌─────────────┐            ┌─────────────┐
  │ Next.js #1  │            │ Next.js #2  │
  └──────┬──────┘            └──────┬──────┘
         │                          │
         └───────────┬──────────────┘
                     ▼
         ┌───────────────────────┐
         │ Redis Pub/Sub Adapter │
         └───────────┬───────────┘
                     ▲
                     │
             ┌───────┴───────┐
             │ Background    │
             │ AI Worker     │
             └───────────────┘
```

When the worker finishes generating `src/components/Navbar.tsx`:
1. Worker publishes `emit("generation:file_created", { path: "src/components/Navbar.tsx" })` to Redis.
2. Redis broadcasts the packet to all Next.js instances.
3. Next.js #1 identifies that Client A is in `room:project_<id>` and pushes the event across the active WebSocket.
4. Client A receives real-time code streaming regardless of which server holds the WebSocket connection.

---

## 5. Ephemeral Worker Sandbox Isolation

To guarantee security and stability during code compilation and testing:
1. Each worker executes build tasks in a temporary isolated working directory (`/tmp/sandboxes/<jobId>`).
2. Directory permissions restrict access strictly to the job's files.
3. Memory and CPU limits prevent infinite loops or memory leaks in user projects from affecting the host.
4. The directory is cleaned up immediately upon job completion.
