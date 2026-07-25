# End-to-End User & System Workflow

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: UI Design](file:///c:/Mini-project_/AutoGenesis/docs/UI-Design.md)

---

This document traces the complete lifecycle of a project within AutoGenesis from user onboarding to cloud deployment.

---

## Complete User Journey State Diagram

```mermaid
stateDiagram-v2
    [*] --> Unauthenticated
    Unauthenticated --> Authenticated: Login / Signup via Supabase Auth
    Authenticated --> Dashboard: Render User Projects
    
    Dashboard --> ProjectCreation: Click "New AI Project"
    ProjectCreation --> PromptEntry: Provide Prompt Specification
    
    PromptEntry --> AIPlanning: Socket.io Emits generation:start
    AIPlanning --> CodeSynthesis: Stream File Tree Blueprint
    CodeSynthesis --> SucraseCompilation: Write Workspace Files
    
    SucraseCompilation --> LiveWorkspace: Render Iframe Preview & Monaco Editor
    
    state LiveWorkspace {
        [*] --> CodeInspection
        CodeInspection --> DirectEdit: Edit via Monaco Tabs
        CodeInspection --> ChatRefactor: Request Change via AI Chat Sidebar
        ChatRefactor --> ASTPatching: Patcher Engine Applies Diff
        ASTPatching --> CodeInspection
    }
    
    LiveWorkspace --> GitSync: Click "Sync & Commit to Git"
    GitSync --> ExportZip: Download Project Workspace (.zip)
    ExportZip --> [*]
```

---

## Step-by-Step Execution Workflow

1. **Authentication & Session Init**: User authenticates at `/login`. Supabase sets an HTTP-Only session token cookie.
2. **Dashboard Initialization**: User visits `/dashboard`, displaying recent projects and template presets.
3. **Prompt Specification**: User selects a model (e.g. `google/gemini-2.0-flash-exp:free`) and submits a prompt.
4. **Real-Time Generation**:
   - Backend `planner.js` constructs the file blueprint.
   - `editor.js` streams per-file compilation over Socket.io WebSockets.
   - Frontend receives files and updates internal workspace state.
5. **Interactive Preview**:
   - Sucrase transpiles TSX into ES modules in-memory.
   - Preview iframe hot-reloads rendered components instantly.
6. **Iterative AI Editing**:
   - User types an edit instruction in `AIChatSidebar.tsx`.
   - `patcher.js` generates surgical diffs and modifies the target file.
7. **Version Control & Export**:
   - User syncs changes to Git via `/api/git/sync`.
   - Project directory can be downloaded as a `.zip` archive using `JSZip` / `FileSaver`.

---

[Next: Security ➔](file:///c:/Mini-project_/AutoGenesis/docs/Security.md)
