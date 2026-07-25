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

## 2. WebSocket Events Protocol (Express Socket.io)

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
