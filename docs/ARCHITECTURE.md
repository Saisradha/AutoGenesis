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

## 4. Component Hierarchy

```mermaid
graph TD
    RootLayout[RootLayout src/app/layout.tsx]
    
    RootLayout --> DashboardPage[DashboardPage src/app/dashboard/page.tsx]
    RootLayout --> WorkspacePage[WorkspacePage src/app/workspace/page.tsx]
    
    WorkspacePage --> LiveWorkspace[LiveWorkspace src/components/LiveWorkspace.tsx]
    
    LiveWorkspace --> HeaderBar[HeaderBar / Action Toolbar]
    LiveWorkspace --> FileExplorer[FileExplorer src/components/workspace/FileExplorer.tsx]
    LiveWorkspace --> MonacoEditor[MonacoEditorWrapper src/components/workspace/MonacoEditorWrapper.tsx]
    LiveWorkspace --> LivePreview[LivePreview src/components/workspace/LivePreview.tsx]
    LiveWorkspace --> AIChatSidebar[AIChatSidebar src/components/workspace/AIChatSidebar.tsx]
```

---

[Next: Tech Stack ➔](file:///c:/Mini-project_/AutoGenesis/docs/Tech-Stack.md)
