# System Architecture

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Features](file:///c:/Mini-project_/AutoGenesis/docs/Features.md)

---

## Overall Architecture Overview

AutoGenesis follows a decoupled **Client-Server Architecture** comprising a Next.js 16 frontend app, an Express 5 backend server, a real-time WebSocket layer via Socket.io, an OpenRouter AI orchestration pipeline, and a Supabase PostgreSQL database.

```mermaid
graph TB
    subgraph Client Layer [Next.js 16 Frontend]
        UI[Workspace & Dashboard UI]
        Monaco[Monaco Code Editor]
        SucrasePreview[Sucrase In-Browser Preview Iframe]
        SocketClient[Socket.io Client]
    end

    subgraph API Layer [Next.js Server API Routes]
        AuthRoutes[/api/auth/*]
        GitRoutes[/api/git/*]
        ProjectRoutes[/api/project/*]
    end

    subgraph Backend Layer [Node.js Express 5 Engine]
        SocketServer[Socket.io Server]
        Planner[AI Planner Subsystem]
        Editor[AI Editor Subsystem]
        Patcher[AI Patching Engine]
        MemoryService[Context Memory Manager]
        DocEngine[Documentation Generator]
    end

    subgraph Cloud Infrastructure
        OpenRouter[OpenRouter AI Platform - Gemini 2.0 / Llama 4]
        Supabase[(Supabase PostgreSQL Database + SSR Auth)]
    end

    UI <--> SocketClient
    SocketClient <-->|WebSocket Stream| SocketServer
    UI <--> AuthRoutes
    UI <--> GitRoutes
    UI <--> ProjectRoutes
    
    AuthRoutes <--> Supabase
    ProjectRoutes <--> Supabase
    
    SocketServer <--> Planner
    SocketServer <--> Editor
    SocketServer <--> Patcher
    Planner <--> OpenRouter
    Editor <--> OpenRouter
    Patcher <--> OpenRouter
    
    SucrasePreview <---|AST Transpiled JS| Monaco
```

---

## 1. Frontend Architecture (`src/`)

- **Framework**: Next.js 16 (App Router) with React 19 server/client components.
- **State Management**: React State (`useState`, `useReducer`), Context API, and ref hooks.
- **Client Transpilation Pipeline**: When code is generated or edited, modern JSX/TSX is transpiled inside the browser using **Sucrase**. Transpiled ECMAScript is injected into a sandboxed `<iframe>` to achieve sub-10ms hot reloading without requiring remote web server builds.

---

## 2. Backend Architecture (`backend/`)

- **Framework**: Express 5 on Node.js >= 20.
- **Communication Protocol**: Dual HTTP REST and Socket.io WebSockets (`PORT 5000`).
- **AI Modules**:
  - `planner.js`: Analyzes user prompt and generates high-level project architecture & file tree blueprint.
  - `editor.js`: Generates full code for individual files.
  - `patcher.js`: Applies localized diff modifications for chat edits.
  - `healer.js`: Resolves AST syntax errors.
  - `memory.js`: Manages rolling conversational window & project context.
  - `docEngine.js`: Compiles markdown documentation.

---

## 3. Real-Time Generation Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Frontend as Next.js Client
    participant Backend as Express Socket.io Server
    participant AI as OpenRouter API
    participant Disk as Local File Workspace

    User->>Frontend: Enters Prompt ("Build a SaaS landing page")
    Frontend->>Backend: emit("generation:start", { prompt, model })
    Backend->>AI: Send Architecture Planning Prompt
    AI-->>Backend: Return JSON File Tree Blueprint
    Backend-->>Frontend: emit("generation:plan", { plan })
    
    loop For Each File in Blueprint
        Backend->>AI: Send File Generation Request
        AI-->>Backend: Stream File Code
        Backend->>Disk: Write File to backend/workspaces/<id>/
        Backend-->>Frontend: emit("generation:file_created", { path, content })
        Frontend->>Frontend: Transpile JS with Sucrase & update Iframe
    end
    
    Backend->>Backend: Run Analyzer & DocEngine
    Backend-->>Frontend: emit("generation:complete", { summary })
```

---

## 4. 12-Role Autonomous AI Software Company Architecture

AutoGenesis organizes work around a 12-role multi-agent team connected through an internal `EventBus`:

```mermaid
graph TD
    User([User Prompt]) --> Sarah[Sarah - CEO: Strategic Vision & Risk Assessment]
    Sarah --> Peter[Peter - Product Manager: 18-Section PRD Synthesis]
    Peter --> Alice[Alice - Lead Architect: 10-Section Implementation Plan]
    
    Alice --> Frank[Frank - Frontend: React 19 / Next.js Components]
    Alice --> Bob[Bob - Backend: Express & API Route Proxies]
    Alice --> Diana[Diana - Database: PostgreSQL & Supabase Migrations]
    Alice --> Arthur[Arthur - AI Engineer: LLM Models & Failover Prompts]
    
    Frank --> Quinn[Quinn - QA Engineer: TypeScript & Build Validation]
    Bob --> Quinn
    Diana --> Quinn
    
    Quinn --> Claire[Claire - Code Reviewer: Diff Analysis & Standards]
    Claire --> Sam[Sam - Security: AES-256 Encryption & Secret Scanning]
    Sam --> David[David - DevOps: Cloud Adapters & CI/CD Pipelines]
    David --> Dan[Dan - Documentation: Living PRD & Plan Markdown]
```

---

## 5. Autonomous PRD & Implementation Plan Self-Correction Pipeline

1. **18-Section PRD Generation**: Produced by Product Manager (`Peter`).
2. **Autonomous PRD Validation**: Evaluated against an automated quality heuristic. Scores below 80/100 trigger autonomous revision (up to 3 cycles).
3. **10-Section Implementation Plan**: Synthesized by Lead Architect (`Alice`).
4. **Autonomous Plan Validation**: Checks dependency topological integrity, file tree alignment, and testing phases. Missing items trigger autonomous refinement.
5. **Zero-Human-Confirmation Execution**: Once validation thresholds are satisfied, the system autonomously transitions into multi-file generation without pausing for user confirmation.

---

## 6. AI Resilience & Fast Failover

- **Sequential Timeout Management**: Individual candidate timeouts are capped at 6s–12s (configured via `DEFAULT_MODEL_TIMEOUT_MS = 6000`).
- **Instant HTTP 429 Failover**: Upon encountering provider rate limits, candidate models fail over immediately to subsequent free-tier candidates without sleeping.
- **Resilient SSE Reconnection**: When clients refresh or drop connections, Express continues background orchestration. Returning clients query `/api/ai/orchestrate/active`, re-attach to the live SSE stream, and receive buffered progress events without duplicate task execution.
- **Event-Driven Approval**: Multi-agent approvals resolve in sub-millisecond latency via `approvalEmitter` with a 250ms polling fallback.

---

## 7. Deployment Engine & Sandbox Transparency

- **Cloud Deployment**: When valid credentials exist (`VERCEL_TOKEN`, `NETLIFY_AUTH_TOKEN`, `RAILWAY_TOKEN`, `RENDER_API_KEY`, `CLOUDFLARE_API_TOKEN`), deployments publish directly to cloud edge infrastructure.
- **Local Sandbox Fallback**: In the absence of cloud credentials, the system automatically falls back to the local workspace sandbox (`http://127.0.0.1:5000/workspaces/:id/index.html`). The UI clearly displays **Local Sandbox Environment** without falsely claiming a remote cloud deployment.

---

## 8. Security Architecture

- **Mandatory `ENCRYPTION_KEY`**: A 32+ character encryption secret is enforced at startup in `backend/middleware/envValidator.js`. The server refuses to boot if absent.
- **Token Protection**: GitHub PATs and provider tokens are encrypted using AES-256 before disk or database storage.
- **Strict Git Index Tracking**: Nested `node_modules` and local environment files are ignored from Git index tracking.

---

[Next: Tech Stack ➔](file:///c:/Mini-project_/AutoGenesis/docs/Tech-Stack.md)
