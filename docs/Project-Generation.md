# Multi-File Project Generation Pipeline

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: AI Engine](file:///c:/Mini-project_/AutoGenesis/docs/AI-Engine.md)

---

The Project Generation Pipeline converts high-level natural language prompt descriptions into fully functional, executable multi-file codebases.

---

## Generation Lifecycle Flowchart

```mermaid
flowchart TD
    A[User Enters Prompt] --> B[Socket.io Emits generation:start]
    B --> C[Planner Subsystem Generates File Tree Blueprint]
    C --> D[Socket.io Emits generation:plan to Client]
    
    D --> E[For Each File in Blueprint]
    E --> F[Editor Subsystem Synthesizes File Code]
    F --> G[Write File to backend/workspaces/project_id/]
    G --> H[Emit generation:file_created to Client]
    H --> I[Client Receives Code & Transpiles via Sucrase]
    I --> J[Live Preview Iframe Updates Instantly]
    
    E -->|All Files Synthesized| K[Analyzer Scans Codebase Syntax]
    K -->|Syntax Errors Detected| L[Healer Applies Corrections]
    K -->|Code Validated| M[DocEngine Compiles Project Docs]
    M --> N[Emit generation:complete to Client]
```

---

## Detailed Generation Phases

### Phase 1: Architectural Intent Analysis
When a prompt like `"Build an AI-powered code snippet manager with tag filtering"` is received:
1. `planner.js` parses the intent, required state management, UI components, and CSS requirements.
2. Formats a structural JSON file tree response.

### Phase 2: Concurrent File Assembly
1. The backend iterates through the planned files (`src/App.tsx`, `src/components/Header.tsx`, `src/components/SnippetList.tsx`, `src/index.css`).
2. Code is generated for each file, respecting global imports and TypeScript interfaces defined in sibling files.

### Phase 3: In-Browser Sucrase Transpilation
1. As file contents arrive at the frontend via WebSockets, the **Sucrase AST Transpiler** converts TSX to ES modules inside the browser memory space.
2. Injected styles and components are dynamically mounted into a sandboxed `<iframe>`, rendering live visuals in real time.

---

[Next: Git Integration ➔](file:///c:/Mini-project_/AutoGenesis/docs/Git-Integration.md)
