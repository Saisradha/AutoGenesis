# AutoGenesis — Current-State Architecture Audit

## 1. Executive Summary

AutoGenesis is an autonomous multi-agent software engineering platform that transforms natural language prompts into complete, full-stack software applications. This audit document provides an exhaustive, code-verified analysis of the actual system architecture as implemented today.

The current architecture is a **hybrid two-tier decoupled system**:
1. **Frontend / Edge Layer**: Next.js 16 (React 19, Tailwind CSS v4, Monaco Editor, Sucrase client-side JSX transpiler) running on Node.js/Vercel.
2. **Backend Engine**: Express 5 on Node.js (>=20) with Socket.IO, custom multi-agent orchestration engines, and workspace file management.
3. **Data & Auth Layer**: Supabase (PostgreSQL 15+, GoTrue authentication, Row Level Security).
4. **AI Inference**: OpenRouter API gateway routing to free-tier model pools, backed by an autonomous local heuristic generation engine.

---

## 2. Current-State Architecture Map

The actual end-to-end data flow and architectural topology is mapped below:

```mermaid
graph TB
    User([End User / Browser])

    subgraph Client [Frontend Client Tier - Browser]
        UI[Next.js 16 UI / React 19]
        Editor[Monaco Code Editor]
        SucraseSandbox[Sucrase In-Browser Hot Reload Iframe]
        SocketClient[Socket.IO Client]
        AuthHook[useAuth Hook & Cookies]
    end

    subgraph EdgeProxy [Next.js App Server / Edge Proxy]
        Proxy[src/proxy.ts - Next.js Proxy / Middleware]
        AppRoutes[Next.js App Router Pages /dashboard, /workspace]
        NextApi[Next.js API Routes /api/auth, /api/generate, /api/ai/*]
        NextRewrites[next.config.ts Fallback Rewrites -> :5000]
    end

    subgraph AuthTier [Identity & Authentication]
        SupabaseAuth[Supabase GoTrue Auth Service]
        AuthCookies[(Browser Cookies: sb-access-token, autogenesis_guest_session)]
    end

    subgraph BackendTier [Backend Service Tier - Express 5 :5000]
        ExpressApp[Express 5 Server & REST Router]
        SocketServer[Socket.IO Server - In-Process]
        RateLimiter[In-Memory Rate Limiter Map]
        CacheStore[In-Memory CacheStore Map]
        OrchState[activeOrchestrations In-Memory Map]
        
        subgraph AIOrchestration [AI & Agent Subsystems]
            Orchestrator[Central AI Orchestrator]
            PlannerService[Planner Service PRD / Plan]
            CompanyOrch[12-Role Company Orchestrator]
            Executor[aiExecutor & aiPatcher]
            FallbackEngine[Autonomous Fallback Engine]
        end

        subgraph LocalDisk [Stateful Node Filesystem]
            Workspaces[backend/workspaces/projectId/ - Files & .git]
            DiskLogs[backend/logs/]
        end
    end

    subgraph DatabaseTier [Data Tier - Supabase PostgreSQL]
        DB[(PostgreSQL 15+ Database)]
        RLS[Row Level Security Engine]
        Tables[projects, files, chats, profiles, ai_plans, user_credentials]
    end

    subgraph ExternalServices [External Third-Party Providers]
        OpenRouter[OpenRouter AI Gateway]
        LLMPool[Gemini 2.0 / Nemotron / Llama / Cohere]
        GitHubAPI[GitHub REST API]
    end

    User --> UI
    UI --> SocketClient
    UI --> AuthHook
    AuthHook <--> AuthCookies
    AuthHook <--> SupabaseAuth

    UI --> Proxy
    Proxy --> AppRoutes
    Proxy --> NextApi
    NextApi --> SupabaseAuth
    NextApi --> DB
    NextRewrites --> ExpressApp

    SocketClient <-->|WebSocket Stream :5000| SocketServer
    UI -->|Direct REST / SSE| ExpressApp

    ExpressApp --> OrchState
    ExpressApp --> RateLimiter
    ExpressApp --> CacheStore
    ExpressApp --> AIOrchestration

    AIOrchestration --> Workspaces
    AIOrchestration --> OpenRouter
    OpenRouter --> LLMPool
    AIOrchestration --> FallbackEngine
    ExpressApp --> GitHubAPI
    NextApi --> DB
```

---

## 3. Component Deep Dive Matrix

| Component | Responsibility | Runtime Location | Communication Protocol | State Model | Failure Mode & Recovery |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Next.js Frontend** | Dashboard, Monaco editor, live iframe preview, project management | Browser (Client) & Next.js Server (SSR) | HTTPS, WSS | Stateless React components | Client reload or error boundary catch; local guest session fallback |
| **Next.js Proxy / Middleware** (`proxy.ts`) | Auth verification, guest mode detection, session refresh, protected route guards | Next.js Server / Edge | HTTP Request Pipeline | Stateless | Fails open for public routes; redirects to `/login` if unauthenticated |
| **Express Backend** (`backend/server.js`) | AI planning, multi-file code generation, SSE streaming, Git management, CLI execution | Node.js process (`PORT 5000`) | HTTP REST, SSE (`text/event-stream`), Socket.IO | **Stateful** (RAM maps + local disk) | Process crash kills ongoing generations and drops WebSockets |
| **Socket.IO Server** | Real-time generation status, interactive terminal streaming, task graph events | Express HTTP Server (`PORT 5000`) | WebSockets / HTTP Long-Polling | **Stateful** (Process memory) | Reconnects on client, but connection state is tied to single PID |
| **Supabase Auth** | User authentication, password resets, Google & GitHub OAuth | Managed Supabase Cloud / Docker | HTTPS / REST | Stateful (Server DB + JWT) | Network error triggers guest mode bypass in AutoGenesis |
| **Supabase PostgreSQL** | Relational data (`projects`, `files`, `chats`, `profiles`, `audit_logs`) | Managed Supabase Cloud (`postgres:5432`) | TCP / Supabase REST API | Persistent / ACID | API throws; Next.js displays error banners or falls back to local disk |
| **Local Workspaces Disk** (`backend/workspaces/`) | Physical file storage, local Git repos, `tsc` build checks, preview sandbox | Host Filesystem (`backend/workspaces/`) | Local POSIX/Win32 FS I/O | **Persistent / Instance-Local** | Storage loss or multi-instance drift: secondary instances cannot read disk |
| **OpenRouter Gateway** | Multi-model LLM API gateway for code and document generation | External Cloud (`openrouter.ai`) | HTTPS POST | Stateless | HTTP 429 / 5xx / timeout triggers candidate failover to local fallback engine |

---

## 4. Authentication & Session Architecture

### 4.1 Implementation Overview
Authentication is powered by **Supabase Auth (GoTrue)** with `@supabase/ssr` across both client and server.

```mermaid
sequenceDiagram
    autonumber
    actor User as Browser Client
    participant Proxy as Next.js Proxy (src/proxy.ts)
    participant ServerClient as Supabase SSR Server
    participant GoTrue as Supabase Auth (GoTrue)
    participant Dashboard as Protected Route (/dashboard)

    User->>Proxy: GET /dashboard (Cookie: sb-access-token)
    Proxy->>ServerClient: createServerClient() with request cookies
    ServerClient->>GoTrue: supabase.auth.getUser()
    alt Valid Session
        GoTrue-->>ServerClient: User Object
        ServerClient-->>Proxy: Pass through with refreshed session cookie
        Proxy-->>Dashboard: 200 OK
    else Unauthenticated & Guest Cookie Exists
        Proxy-->>Dashboard: 200 OK (Developer Guest Mode)
    else Unauthenticated & No Guest Cookie
        Proxy-->>User: 307 Redirect to /login?next=/dashboard
    end
```

### 4.2 Key Authentication Components
1. **Cookie Transport**:
   - `sb-access-token` and `sb-refresh-token` managed automatically via `@supabase/ssr`.
   - `autogenesis_guest_session`: Local developer bypass cookie allowing developers to build and test when Supabase is offline or misconfigured.
2. **Next.js Proxy** (`src/proxy.ts` -> `src/utils/supabase/middleware.ts`):
   - Runs on every incoming route except static assets.
   - Refreshes tokens and handles redirects for `/dashboard` and `/workspace/*`.
3. **OAuth Flow** (`src/app/auth/callback/route.ts`):
   - Receives PKCE `code` from Google or GitHub OAuth.
   - Exchanges code for session via `supabase.auth.exchangeCodeForSession(code)`.
   - Safely upserts `provider_token` into `public.user_credentials` for authenticated GitHub remote push operations.
   - Sanitizes `?next=` to prevent open redirect vulnerabilities.

### 4.3 Architectural Distinction: Cookie vs Supabase Session vs Server State
A common misconception in web architectures is confusing transport tokens with application state:
* **Browser Cookie**: Purely a transport mechanism holding signed JWTs and refresh tokens sent with HTTP requests.
* **Supabase Session**: Cryptographically signed identity record stored in Supabase `auth.users` and verified via public key or API.
* **Server-Side Application State**: In-flight job progress, WebSocket associations, rate limiting buckets, and build cache.
* **Audit Decision**: **Supabase Auth must NOT be replaced with Redis.** Supabase Auth handles identity, OAuth, email verification, and RLS correctly. Redis is only relevant for server-side application state and job coordination.

---

## 5. AI Generation Pipeline Audit & Technical Failure Root Cause

### 5.1 Request Lifecycle
When a user requests project generation or workspace orchestration:
1. **Initiation**: Client calls `POST /api/ai/orchestrate` or `POST /api/generate`.
2. **Next.js Routing**: Next.js proxies to Express backend via `backendFetch`. If Express is unavailable, Next.js executes `runAutonomousOrchestration` directly.
3. **Router Stage**: Express calls OpenRouter with candidate models (15s timeout) to determine mode (`create`, `edit`, `fix`, `explain`).
4. **Planning Stage**: Express invokes `plannerService.generatePRD` (35s timeout) and `generateImplementationPlan` (35s timeout).
5. **Execution Loop**: For each planned task, `aiExecutor.executePlanTask` calls OpenRouter (up to 60s timeout per candidate, 1 retry).
6. **Disk Synchronization**: Files are written to `backend/workspaces/<projectId>/`.
7. **Build Validation**: Express executes child process `npx tsc --noEmit`.
8. **Repair Loop**: If TypeScript errors are parsed, up to 3 repair cycles execute sequentially, calling OpenRouter again.
9. **Event Streaming**: Events are pushed to client via SSE (`text/event-stream`) or Socket.IO.

### 5.2 Technical Root Cause of Previously Observed "AI Going Offline / Failing"
The audit investigated the code evidence to pinpoint why the AI previously appeared to go offline or fail during retries:

1. **Free-Tier OpenRouter Model Instability**:
   - `backend/config/aiModels.js` defaults to `openrouter/free`, `cohere/north-mini-code:free`, `nvidia/nemotron-3.5-lightning:free`.
   - Free-tier endpoints frequently experience upstream HTTP 429 rate-limiting, cold-boot latency, or endpoint de-listing (HTTP 404).
2. **Compounding Sequential Timeouts Exceeding HTTP Limits**:
   - In `backend/services/generationService.js`, candidate model timeouts are set to 60,000ms (60s).
   - Iterating over 4–5 candidate models can consume **240–300 seconds**.
   - Most upstream reverse proxies, CDN layers (Cloudflare: 100s), and serverless hosts (Vercel: 15s–60s) terminate HTTP connections before the loop completes. The client receives a 504 Gateway Timeout or connection drop.
3. **Hard In-Memory Server Timeout**:
   - In `backend/server.js` (lines 1280–1282), `activeOrchestrations` enforces:
     ```javascript
     record.error = "Orchestration timed out after 180 seconds";
     activeOrchestrations.delete(id);
     ```
   - When a multi-file generation with build check and repairs exceeds 180 seconds, the Express server itself cancels the orchestration and removes it from memory.
4. **Synchronous Node Process Resource Exhaustion**:
   - Compiling TypeScript projects via `npx tsc --noEmit` inside a Node child process (`execSync`) blocks or saturates memory on small hosting tiers (e.g. 512MB RAM containers), triggering OOM kills or event-loop starvation.
5. **Lack of Durable Job State**:
   - Generation state exists exclusively in a JavaScript `Map` in process RAM (`activeOrchestrations`). Any process restart or client re-routing to an alternate worker drops the task entirely.

---

## 6. Database Architecture Audit (Supabase / PostgreSQL)

### 6.1 Schema & Table Overview
The database schema consists of 25 relational tables structured through 13 migrations:

| Table | Primary Purpose | Foreign Key Relationships | High-Frequency Operations |
| :--- | :--- | :--- | :--- |
| `public.projects` | Master project catalog | `user_id -> auth.users(id)` | Read on dashboard, update on build |
| `public.files` | Virtual file storage (path, content, version) | `project_id -> public.projects(id)` | High-frequency batch insert/update on generation |
| `public.chats` | Workspace conversational history | `project_id -> public.projects(id)` | Append on user message and AI response |
| `public.profiles` | User profile data | `id -> auth.users(id)` | Read on auth state change |
| `public.ai_plans` | Structured execution blueprints | `session_id -> public.ai_sessions(id)` | Write on plan creation |
| `public.ai_tasks` | Individual tasks within an execution plan | `plan_id -> public.ai_plans(id)` | High-frequency update during task execution |
| `public.project_memory` | Long-term project memory and design context | `project_id -> public.projects(id)` | Read before every orchestration |
| `public.user_credentials` | AES-256 encrypted GitHub and cloud provider tokens | `user_id -> auth.users(id)` | Read on Git push or deploy |
| `public.audit_logs` | Security and administrative audit trail | `user_id -> auth.users(id)` | Append-only write on critical actions |

### 6.2 Indexing & Performance Analysis
- **Well-Indexed**: `projects(user_id)`, `projects(updated_at desc)`, `files(project_id)`, `chats(project_id)`, `user_credentials(user_id)`.
- **Potential Bottlenecks**:
  - `public.files`: Storing complete file text in PostgreSQL TEXT columns causes table bloat if large files or binary blobs are saved without compression.
  - High-frequency file upserts during generation (`supabase.from('files').upsert(...)`) execute row-by-row in some legacy routes instead of batched transactions.

### 6.3 Security Hardening & RLS
- Migration `0013_security_hardening.sql` enforces strict Row Level Security across all application tables.
- Database functions (`set_updated_at`, `handle_new_user`) use explicit `SECURITY INVOKER` or restricted `SECURITY DEFINER` with fixed `search_path = public, auth, pg_temp`.

---

## 7. Horizontal Scaling & Process Memory Audit

AutoGenesis is currently **stateful at the application server level**. It cannot safely run in a multi-instance horizontally scaled pool without architectural changes:

```mermaid
graph LR
    subgraph ProblemScenario [Current Multi-Instance Failure Scenario]
        LB[Load Balancer]
        ServerA[Next.js / Express Server A<br/>PID 101]
        ServerB[Next.js / Express Server B<br/>PID 102]
        Client1[User Client]

        Client1 -->|1. Starts Generation| LB
        LB -->|Routes to| ServerA
        ServerA -->|Stores in RAM Map| MemA[activeOrchestrations<br/>Socket.IO Clients]
        
        Client1 -.->|2. Page Refresh / Polling| LB
        LB -.->|Routes to| ServerB
        ServerB -->|Queries RAM Map| MemB[activeOrchestrations = EMPTY]
        ServerB --x|Returns active: false| Client1
    end
```

### Architectural State Bottlenecks:
1. **In-Memory Orchestration Tracking** (`activeOrchestrations = new Map()`): State exists only in the RAM of the specific Node.js process that received the request.
2. **In-Memory Rate Limiter** (`rateLimitStore = new Map()`): Client limits are per-instance, not global.
3. **In-Memory Response Cache** (`cacheStore = new Map()`): Caches are isolated per process.
4. **Socket.IO Local Memory**: `new Server(server)` has no Redis adapter (`@socket.io/redis-adapter`). Sockets connected to Server A cannot receive events dispatched from Server B.
5. **Local Workspace Filesystem** (`backend/workspaces/`): Git commands, compilation checks, and sandbox previews operate on local disk storage rather than shared object storage or shared volumes.

---

## 8. Observability & Monitoring Audit

### What Exists Today:
- **Metrics Endpoint**: `/metrics` exposing basic Prometheus-formatted process uptime, HTTP request counts, and memory usage.
- **Admin Error Tracker**: `/api/admin/errors` exposing recent error buffers.
- **Structured HTTP Logger**: `backend/middleware/structuredLogger.js` logging method, path, status, and duration.

### Observability Gaps:
- No distributed trace IDs (`X-Trace-Id` / OpenTelemetry) passing between Next.js frontend, Next.js API routes, Express backend, and OpenRouter.
- No APM (Datadog, New Relic, or Sentry) configured for uncaught exceptions in production.
- Background tasks lack standardized metric tracking (task duration histograms, queue wait times).

---

## 9. Security Audit Findings

1. **Hardcoded Fallback API Key**:
   - **Location**: `src/app/api/generate/route.ts` (line 10) and `src/lib/autonomousOrchestrator.ts` (line 39).
   - **Finding**: A hardcoded OpenRouter API key fallback string is present in source code as a default fallback when `process.env.OPENROUTER_API_KEY` is undefined.
   - **Remediation**: Remove the hardcoded string fallback immediately; require proper environment variable injection.
2. **Credential Storage Encryption**:
   - GitHub PATs and provider tokens are encrypted via AES-256-GCM using `ENCRYPTION_KEY` before persistence (`backend/services/security/securityScanner.js` and `backend/test/securityEngine.test.js`).
   - `backend/middleware/envValidator.js` validates that `ENCRYPTION_KEY` has a minimum length of 32 characters on server boot.
3. **Database RLS**:
   - Verified active and enforced across all public tables with `auth.uid() = user_id`.
4. **Child Process Execution**:
   - `gitService.js` and `terminal.js` invoke shell execution (`execSync`, `spawn`). Paths and parameters are sanitized with normalization, but container sandboxing is strongly advised to prevent arbitrary execution outside project workspace folders.

---

## 10. Phase 1 Implementation Summary (Reliability, Security & Fast Failover)

Phase 1 addressed immediate operational vulnerabilities, hardcoded credentials, unbounded AI timeouts, and unmanaged child processes without introducing distributed infrastructure dependencies (Redis, BullMQ, Docker).

### 10.1 Key Changes Implemented

| Component | Audit Problem | Phase 1 Implementation |
| :--- | :--- | :--- |
| **API Key Security** | Hardcoded OpenRouter key in `src/app/api/generate/route.ts` and `src/lib/autonomousOrchestrator.ts` | Removed all fallback secrets; strictly enforces `process.env.OPENROUTER_API_KEY`. Secrets are server-side only and never logged. |
| **Timeout Separation** | Single compounding 60s timeout caused 300s+ stalls | Separated into distinct constants: `MODEL_CONNECT_TIMEOUT_MS` (5s), `MODEL_RESPONSE_TIMEOUT_MS` (25s), `MODEL_CANDIDATE_DEADLINE_MS` (60s), and `ORCHESTRATION_DEADLINE_MS` (180s). |
| **Circuit Breaker** | Models failing with 429 or 404 were repeatedly retried on every request | In-memory circuit breaker (`modelCircuitStore`) marks models unhealthy with 60s cooldown (429) or 300s cooldown (404). Candidates in cooldown are skipped. Fast failover on non-retryable 401/403 errors. |
| **Error Classification** | Generic "AI Offline" error messages masked root cause | Introduced `ErrorCodes` enum (`AI_TIMEOUT`, `AI_RATE_LIMITED`, `AI_MODEL_UNAVAILABLE`, `AI_AUTH_FAILURE`, `AI_PROVIDER_ERROR`, `AI_INVALID_RESPONSE`, `ORCHESTRATION_TIMEOUT`, `BUILD_VALIDATION_FAILED`, `NETWORK_ERROR`). |
| **Idempotency Protection** | Duplicate button clicks spawned parallel conflicting runs | Added request deduplication via `idempotencyKey` and duplicate prompt detection (<15s) attaching clients to existing active execution rather than clobbering state. |
| **Observability & Tracing** | Logs lacked end-to-end request correlation | Injected `X-Correlation-Id` across browser clients, Next.js API routes, Express middleware, and backend logs. Added deep recursive credential sanitization in `structuredLogger`. |
| **Child-Process Safety** | Unbounded `tsc` runs risked event loop stalls and RAM exhaustion | Added 45s hard timeout to `terminalService.runCommand`, tree termination (`taskkill /F /T /PID` on Windows, `SIGTERM/SIGKILL` on POSIX), and 512KB output buffer cap (`MAX_OUTPUT_BYTES`). Added `killAllProjectProcesses(projectId)`. |

### 10.2 Remaining Limitations & Known Technical Debt

1. **Process-Local State (Single Instance Bound)**:
   - `modelCircuitStore` and `activeOrchestrations` reside in local Node.js process memory (`Map`).
   - If the backend process crashes or restarts, active orchestration state is lost.
   - Multiple backend replicas cannot yet share circuit breaker cooldowns or orchestration progress.
2. **Synchronous HTTP Long-Polling / SSE**:
   - Orchestration still holds an open HTTP connection for the duration of code generation.
   - Long-running multi-file tasks (over 60–100s) remain vulnerable to serverless edge proxy timeouts on platforms like Vercel or Cloudflare.
3. **In-Memory Rate Limiting**:
   - Rate limit counters remain per-process rather than globally coordinated.

### 10.3 Phase 2 (Redis State & Coordination) Prerequisites & Migration Path

Phase 1 provides the exact interfaces required for a clean zero-downtime migration to Phase 2:
- **`modelCircuitStore`** is cleanly encapsulated behind `recordModelFailure()`, `recordModelSuccess()`, and `isModelAvailable()`. In Phase 2, these functions will simply read/write Redis keys (`SETEX circuit:<model> <ttl> 1`).
- **`activeOrchestrations`** will be replaced by Redis Hashes (`orch:<executionId>`) with TTLs.
- **Idempotency checks** will migrate from process-local Maps to Redis atomic locks (`SET lock:<projectId> <executionId> NX EX 300`).
- **Socket.IO** will attach `@socket.io/redis-adapter` for multi-node event broadcasting.

