# Platform Features

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Objectives](file:///c:/Mini-project_/AutoGenesis/docs/Objectives.md)

---

AutoGenesis integrates 13 core production-grade features into a unified SaaS experience.

---

## 1. Authentication System

- **Purpose**: Authenticates users, secures protected workspace routes, and enforces multi-tenant data isolation.
- **How It Works**: Leverages Supabase SSR (`@supabase/ssr`) with cookie-based session tokens. Protected routes (`/dashboard`, `/workspace`) redirect unauthenticated requests to `/login`.
- **Internal Architecture**: `src/app/auth/` routes handle OAuth callbacks and email/password authentication. Middleware checks cookie validity before rendering protected pages.
- **Current Status**: Implemented & Production-Ready.
- **Future Improvements**: Multi-Factor Authentication (MFA) and SAML SSO integration.

---

## 2. User Dashboard

- **Purpose**: Displays user projects, quick action creation tools, activity metrics, and recent build runs.
- **How It Works**: Queries Supabase PostgreSQL `projects` and `build_history` tables for the logged-in user.
- **Internal Architecture**: `src/app/dashboard/page.tsx` and `src/components/dashboard/`.
- **Current Status**: Implemented.
- **Future Improvements**: Analytics charts for AI token usage and generation build times.

---

## 3. Project Management Engine

- **Purpose**: Manages multi-file projects, template selection, workspace pathing, and metadata.
- **How It Works**: Supports creating, loading, renaming, and deleting projects. Connects to backend disk storage under `backend/workspaces/<project_id>/` and Supabase metadata tables.
- **Internal Architecture**: `src/app/api/project/` routes & `backend/services/projectStore.js`.
- **Current Status**: Implemented.
- **Future Improvements**: Cloud storage archiving (S3 / Supabase Storage buckets).

---

## 4. Real-Time AI Generation Pipeline

- **Purpose**: Generates multi-file project code structures from natural language prompt specifications.
- **How It Works**: Connects to the Express backend via Socket.io (`generation:start` event). Streams plan creation, file creation, code generation, and validation updates in real time.
- **Internal Architecture**: `backend/server.js` socket handler + `backend/ai/planner.js` + `backend/ai/editor.js`.
- **Current Status**: Implemented & Streaming Enabled.
- **Future Improvements**: Multi-model ensemble generation (combining Llama 4 and Gemini 2.0 Flash).

---

## 5. Live Interactive Workspace & Preview

- **Purpose**: Provides a unified browser IDE experience with live UI preview rendering.
- **How It Works**: Features a split-view interface with Monaco editor on the left and a sandboxed iframe on the right. Modern TypeScript/JSX is transpiled on-the-fly via Sucrase in the browser.
- **Internal Architecture**: `src/components/LiveWorkspace.tsx`, `src/components/workspace/LivePreview.tsx`.
- **Current Status**: Implemented.
- **Future Improvements**: Support for full Node.js web container sandboxes (e.g. WebContainers).

---

## 6. Monaco Code Editor

- **Purpose**: Multi-tab code editor with syntax highlighting, line numbers, autocomplete, and diff views.
- **How It Works**: Embeds `@monaco-editor/react`. Synchronizes open tabs with the internal workspace file tree state.
- **Internal Architecture**: `src/components/workspace/MonacoEditorWrapper.tsx`, `src/components/workspace/DiffViewer.tsx`.
- **Current Status**: Implemented.
- **Future Improvements**: Language Server Protocol (LSP) integration for advanced TypeScript type checking.

---

## 7. Interactive AI Chat & Code Refactoring

- **Purpose**: Enables continuous conversation with the AI engine to add features, fix bugs, or adjust styling.
- **How It Works**: Sends current file contents and user instructions to `/api/chat` or Socket.io. The AI returns surgical diff patches applied directly to the active workspace.
- **Internal Architecture**: `src/components/workspace/AIChatSidebar.tsx`, `backend/ai/patcher.js`.
- **Current Status**: Implemented.
- **Future Improvements**: Voice-to-code prompt input support.

---

## 8. Git Sync & Repository Integration

- **Purpose**: Provides version control integration, branch syncing, and automatic commit generation.
- **How It Works**: Executes local `git` commands against workspace directories, staging modified files and making Conventional Commits.
- **Internal Architecture**: `src/app/api/git/sync/route.ts` & `backend/services/gitService.js`.
- **Current Status**: Implemented.
- **Future Improvements**: Automatic GitHub Pull Request creation.

---

## 9. Automated Documentation Engine

- **Purpose**: Synthesizes architecture overview, API specifications, and README documents for generated projects.
- **How It Works**: Analyzes codebase imports, exported functions, and backend routes to compile Markdown documentation.
- **Internal Architecture**: `backend/ai/docEngine.js`.
- **Current Status**: Implemented.
- **Future Improvements**: Diagram generation for entity-relationship and data flow graphs.

---

## 10. File Explorer Tree

- **Purpose**: Visualizes project directory hierarchy, file statuses, and allows creating/deleting files manually.
- **How It Works**: Recursive tree view component that updates state as files are added or deleted by user or AI.
- **Internal Architecture**: `src/components/workspace/FileExplorer.tsx`.
- **Current Status**: Implemented.
- **Future Improvements**: Drag-and-drop file moving and external file import.

---

## 11. Prompt Architecture System

- **Purpose**: Formats user instructions with system prompts, structural constraints, and context tokens.
- **How It Works**: Injects mandatory coding guidelines, technology stack rules, and return JSON schemas into OpenRouter API payloads.
- **Internal Architecture**: `backend/ai/promptBuilder.js`.
- **Current Status**: Implemented.
- **Future Improvements**: Dynamic prompt template customization by users.

---

## 12. Project Analysis & Self-Healing

- **Purpose**: Scans project files for missing dependencies, syntax errors, and broken imports.
- **How It Works**: Analyzes JS AST nodes and transpilation output. Automatically triggers `healer.js` to rewrite malformed syntax.
- **Internal Architecture**: `backend/ai/analyzer.js`, `backend/ai/healer.js`.
- **Current Status**: Implemented.
- **Future Improvements**: Automated unit test execution during self-healing.

---

## 13. Settings & Workspace Customization

- **Purpose**: Allows users to configure API keys, AI model preferences, theme preferences, and editor settings.
- **How It Works**: Stores user settings in Supabase `profiles` table and browser `localStorage`.
- **Internal Architecture**: `src/components/workspace/SettingsModal.tsx`.
- **Current Status**: Implemented.
- **Future Improvements**: Custom AI system prompt instructions per workspace.

---

[Next: Architecture ➔](file:///c:/Mini-project_/AutoGenesis/docs/Architecture.md)
