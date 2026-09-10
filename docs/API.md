# API Specification

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Database](file:///c:/Mini-project_/AutoGenesis/docs/Database.md)

---

AutoGenesis provides a hybrid HTTP REST API (Next.js server routes) and a real-time WebSocket protocol (Express Socket.io server).

---

## 1. REST API Endpoints (Next.js `/api`)

### `POST /api/generate`
- **Purpose**: Synchronously trigger project generation for simple prompts.
- **Request Body**:
  ```json
  {
    "prompt": "Build a task management application with drag and drop",
    "model": "google/gemini-2.0-flash-exp:free"
  }
  ```
- **Response** (`200 OK`):
  ```json
  {
    "success": true,
    "projectId": "proj_981247",
    "files": [
      { "path": "src/App.tsx", "content": "..." },
      { "path": "src/index.css", "content": "..." }
    ]
  }
  ```

---

### `GET /api/project`
- **Purpose**: Fetch all projects belonging to the authenticated user.
- **Headers**: Cookie authorization (Supabase Session Token).
- **Response** (`200 OK`):
  ```json
  {
    "projects": [
      {
        "id": "c8a1b2...",
        "name": "E-commerce Storefront",
        "framework": "react",
        "updated_at": "2026-07-25T20:00:00Z"
      }
    ]
  }
  ```

---

### `POST /api/git/sync`
- **Purpose**: Stage, commit, and push modified workspace files to Git.
- **Request Body**:
  ```json
  {
    "projectId": "proj_981247",
    "commitMessage": "feat(ui): add task column component",
    "push": true
  }
  ```
- **Response** (`200 OK`):
  ```json
  {
    "success": true,
    "commitHash": "766c7aa",
    "branch": "main"
  }
  ```

---

### `POST /api/terminal`
- **Purpose**: Run sandboxed terminal commands inside the workspace directory.
- **Request Body**:
  ```json
  {
    "projectId": "proj_981247",
    "command": "npm test"
  }
  ```
- **Response** (`200 OK`):
  ```json
  {
    "exitCode": 0,
    "stdout": "Tests passed (3/3)",
    "stderr": ""
  }
  ```

---

---

## 1. System Health & Diagnostics

### `GET /health` and `GET /api/health`
- **Purpose**: Real-time service status, system resource usage, and uptime telemetry.
- **Response** (`200 OK`):
  ```json
  {
    "status": "ok",
    "uptime": 3600.42,
    "timestamp": "2026-09-10T08:30:00.000Z",
    "version": "2.0.0",
    "system": {
      "memory": { "rss": 45123984, "heapTotal": 32156820, "heapUsed": 24501234 },
      "cpuLoad": [0.12, 0.08, 0.05]
    }
  }
  ```

---

## 2. Autonomous Planning Engine Endpoints

### `POST /api/plan/prd`
- **Purpose**: Autonomously generate an 18-section comprehensive PRD from natural language requirements.
- **Request Body**: `{ "prompt": "Build an AI Markdown Knowledge Base" }`
- **Response** (`200 OK`): `{ "success": true, "prd": "# Product Requirements Document...", "model": "openrouter/free" }`

### `POST /api/plan/validate-prd`
- **Purpose**: Autonomous quality gate evaluating completeness across 18 PRD criteria (Score ≥ 80 to pass).
- **Request Body**: `{ "prd": "# Product Requirements Document...", "prompt": "..." }`
- **Response** (`200 OK`): `{ "valid": true, "score": 92, "issues": [], "recommendations": [] }`

### `POST /api/plan/revise-prd`
- **Purpose**: Self-corrects and patches flagged gaps in PRDs.
- **Request Body**: `{ "prd": "...", "issues": ["Missing non-functional requirements"] }`
- **Response** (`200 OK`): `{ "revisedPrd": "# Revised PRD...", "model": "..." }`

### `POST /api/plan/implementation-plan`
- **Purpose**: Autonomously synthesizes a 10-section architecture execution plan from an approved PRD.
- **Request Body**: `{ "prd": "..." }`
- **Response** (`200 OK`): `{ "success": true, "plan": "# Implementation Plan...", "model": "..." }`

### `POST /api/plan/validate-plan`
- **Purpose**: Autonomous quality gate evaluating technical plan feasibility (Score ≥ 85 to pass).
- **Request Body**: `{ "plan": "...", "prd": "..." }`
- **Response** (`200 OK`): `{ "valid": true, "score": 88, "issues": [] }`

### `POST /api/plan/revise-plan`
- **Purpose**: Autonomous self-correction loop repairing plan gaps before code generation.
- **Request Body**: `{ "plan": "...", "issues": ["Missing database migration sequence"] }`
- **Response** (`200 OK`): `{ "revisedPlan": "# Revised Plan..." }`

---

## 3. SSE Orchestration & Resilience

### `GET /api/ai/orchestrate`
- **Purpose**: Server-Sent Events (SSE) stream streaming step-by-step progress, agent thoughts, file creations, and terminal operations.
- **Query Params**: `?prompt=...&projectId=...&executionId=...`
- **SSE Events Emitted**:
  - `status`: Lifecycle step transitions (`planning`, `validating`, `generating`, `testing`, `complete`)
  - `agent_thought`: Internal reasoning logs from the active specialist agent
  - `file_created`: Streamed file paths and source contents
  - `error`: Structured failure report with failover candidate notifications
  - `done`: Final execution summary and metrics

### `GET /api/ai/orchestrate/active?projectId=...`
- **Purpose**: Queries currently active background executions for client reconnection upon browser refresh.
- **Response** (`200 OK`): `{ "active": true, "executionId": "exec-1725950000000", "step": "generating" }`

---

## 4. Multi-Agent Software Company

### `POST /api/company/orchestrate`
- **Purpose**: Triggers the 12-role AI workforce pipeline across product, engineering, QA, security, and release.
- **Request Body**: `{ "projectId": "p-1", "instruction": "Implement OAuth2 social login" }`

### `POST /api/company/approve`
- **Purpose**: Event-driven human or automated sign-off on sensitive steps (sub-millisecond resolution via `approvalEmitter`).
- **Request Body**: `{ "taskId": "task-security-audit", "approved": true }`

### `POST /api/company/reject`
- **Purpose**: Rejection handler sending execution back to the repair and correction loop.
- **Request Body**: `{ "taskId": "task-qa-validation", "reason": "Edge case test failed" }`

---

## 5. Deployment Adapters & Sandboxing

### `GET /api/deployment/status?projectId=...`
- **Purpose**: Queries live deployment status and provider credentials transparency.
- **Response** (`200 OK`):
  ```json
  {
    "projectId": "p-1",
    "provider": "vercel",
    "providerCredentials": true,
    "status": "ready",
    "url": "https://my-app.vercel.app",
    "isCloud": true,
    "isSandbox": false
  }
  ```

### `POST /api/deployment/deploy`
- **Purpose**: Deploys project to selected provider (Vercel, Netlify, Railway, Render, or Local Sandbox). Falls back safely to local sandbox with honest status labeling when credentials are missing.
- **Request Body**: `{ "projectId": "p-1", "provider": "sandbox" }`

---

## 6. WebSocket Events Protocol (Express Socket.io)

WebSocket endpoint connects at `ws://localhost:5000`.

### Client -> Server Events

| Event Name | Payload | Purpose |
| :--- | :--- | :--- |
| `generation:start` | `{ prompt, model, projectId }` | Initiates new multi-file AI project generation |
| `chat:patch` | `{ projectId, filePath, instruction }` | Requests surgical diff patch edit on an existing file |
| `workspace:sync` | `{ projectId, files }` | Transmits updated file tree contents to server storage |

### Server -> Client Events

| Event Name | Payload | Purpose |
| :--- | :--- | :--- |
| `generation:plan` | `{ files: Array<{ path, description }> }` | Emitted when AI finishes architectural planning phase |
| `generation:file_created` | `{ path, content }` | Emitted as each file is synthesized and written |
| `generation:complete` | `{ summary, totalFiles }` | Emitted when all files pass AST analysis |
| `generation:error` | `{ message, stack }` | Emitted if AI model or disk writing fails |

---

[Next: AI Engine ➔](file:///c:/Mini-project_/AutoGenesis/docs/AI-Engine.md)