# AutoGenesis — SaaS Documentation Suite

Welcome to the official developer and technical documentation for **AutoGenesis**, an AI-native autonomous full-stack software generation engine and interactive browser workspace.

---

## 📌 Project Overview

**AutoGenesis** is an end-to-end, multi-file software engineering platform powered by modern AI models (including OpenRouter free models like `google/gemini-2.0-flash-exp:free` and `meta-llama/llama-4-maverick:free`). It transforms natural language prompt instructions into fully functional, production-ready full-stack applications with real-time browser preview, interactive Monaco code editing, automatic Git synchronization, and Supabase persistent storage.

---

## 🎯 Vision & Motivation

Traditional software creation requires significant manual boilerplate setup, repetitive configuration of routing, UI styling, API routes, database schemas, and documentation. Context switching between local IDEs, terminal windows, git command lines, and preview servers reduces developer velocity.

**AutoGenesis** solves this by providing:
- **Zero-Setup AI Generation**: Describe a full-stack web application, and AutoGenesis plans the file tree, writes the code, and compiles TypeScript/React code on-the-fly.
- **In-Browser AST Execution**: Fast client-side transpilation via Sucrase allows live web application rendering inside a sandboxed iframe without heavy container boot delays.
- **Autonomous Architecture & Refactoring**: Dedicated AI sub-modules handle project planning (`planner.js`), single-file code generation (`editor.js`), incremental diff patching (`patcher.js`), code linting/healing (`healer.js`), and automated documentation (`docEngine.js`).
- **Production-Grade Git & Supabase Integration**: Built-in Git version control synchronization and PostgreSQL schema state management.

---

## ✨ Key Features

| Feature | Description | Status |
| :--- | :--- | :--- |
| **Autonomous AI Generator** | Streams multi-file generation over Socket.io websockets | Implemented |
| **Live Browser Preview** | In-iframe React 19 transpilation using Sucrase | Implemented |
| **Monaco Code Editor** | Full TS/JS syntax highlighting, diff viewing, and editing | Implemented |
| **AI Chat & Incremental Editing** | Context-aware code modifications and refactoring | Implemented |
| **Git Sync & Versioning** | Automated repository sync, commits, and branch pushes | Implemented |
| **Supabase SSR Authentication** | Secure user auth, sessions, and protected routes | Implemented |
| **PostgreSQL Database Storage** | Multi-tenant project metadata, chat history, and build runs | Implemented |
| **AI Documentation Engine** | Automatic generation of developer docs & API specs | Implemented |

---

## 🏗️ Architecture Diagram

```mermaid
graph TD
    Client[Next.js 16 Web App / Client] <-->|HTTP REST & SSR| NextAPI[Next.js Server API Routes]
    Client <-->|WebSocket Socket.io| ExpressBackend[Express 5 Node Backend]
    
    ExpressBackend <-->|AI Prompt Streaming| OpenRouter[OpenRouter API / LLM Models]
    ExpressBackend <-->|File Engine| WorkspaceFS[Local / Storage Workspaces]
    
    NextAPI <-->|Auth & Persistence| Supabase[(Supabase PostgreSQL Database)]
    Client <-->|Sucrase AST Transpile| LiveIframe[In-Browser Live Preview Iframe]
```

---

## 🛠️ Technology Stack

- **Frontend Core**: Next.js 16 (App Router), React 19, TypeScript, TailwindCSS v4, Framer Motion
- **Editor & UI**: `@monaco-editor/react`, Lucide Icons, Glassmorphism CSS design system
- **Backend API**: Express 5 (Node >= 20), Socket.io 4.8, Sucrase 3.35, CORS, Dotenv
- **Database & Auth**: Supabase SSR (`@supabase/ssr`, `@supabase/supabase-js`), PostgreSQL RLS
- **AI Infrastructure**: OpenRouter API (`google/gemini-2.0-flash-exp:free`), custom memory & prompt services

---

## 🚀 Quick Start & Installation

### 1. Clone the Repository & Install Dependencies
```bash
git clone https://github.com/Saisradha/AutoGenesis.git
cd AutoGenesis

# Install frontend dependencies
npm install

# Install backend dependencies
cd backend && npm install && cd ..
```

### 2. Configure Environment Variables
Create `.env.local` in root:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-supabase-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Create `.env` in `backend/`:
```env
PORT=5000
OPENROUTER_API_KEY=your_openrouter_api_key
AI_MODEL=google/gemini-2.0-flash-exp:free
FRONTEND_ORIGIN=http://localhost:3000
APP_URL=http://localhost:3000
```

### 3. Run Development Servers
```bash
npm run dev
```
This runs Next.js (`http://localhost:3000`) and the Node backend (`http://localhost:5000`) concurrently.

---

## 🖼️ Application Preview

```
+-----------------------------------------------------------------------+
|  AutoGenesis AI Workspace                                       [Git] |
+------------------+----------------------------------+-----------------+
| FILE EXPLORER    | CODE EDITOR                      | LIVE PREVIEW    |
| - src/           | import React from 'react';       | [ App Header ]  |
|   - App.tsx      |                                  | > Live React    |
|   - index.css    | export default function App() {  |   Component     |
| - package.json   |   return <h1>Hello World</h1>;   |   Rendered      |
|                  | }                                |   In-Iframe     |
+------------------+----------------------------------+-----------------+
| AI PROMPT & CHAT: "Add dark mode toggle to navigation bar"            |
+-----------------------------------------------------------------------+
```

---

## 📂 Documentation Directory Navigation

Detailed SaaS documentation files are available in this `/docs` directory:

- [1. Introduction](file:///c:/Mini-project_/AutoGenesis/docs/Introduction.md)
- [2. Problem Statement](file:///c:/Mini-project_/AutoGenesis/docs/Problem-Statement.md)
- [3. Objectives](file:///c:/Mini-project_/AutoGenesis/docs/Objectives.md)
- [4. Features](file:///c:/Mini-project_/AutoGenesis/docs/Features.md)
- [5. Architecture](file:///c:/Mini-project_/AutoGenesis/docs/Architecture.md)
- [6. Tech Stack](file:///c:/Mini-project_/AutoGenesis/docs/Tech-Stack.md)
- [7. Folder Structure](file:///c:/Mini-project_/AutoGenesis/docs/Folder-Structure.md)
- [8. Installation](file:///c:/Mini-project_/AutoGenesis/docs/Installation.md)
- [9. Environment Variables](file:///c:/Mini-project_/AutoGenesis/docs/Environment.md)
- [10. Configuration](file:///c:/Mini-project_/AutoGenesis/docs/Configuration.md)
- [11. Authentication](file:///c:/Mini-project_/AutoGenesis/docs/Authentication.md)
- [12. Database Schema](file:///c:/Mini-project_/AutoGenesis/docs/Database.md)
- [13. API Specification](file:///c:/Mini-project_/AutoGenesis/docs/API.md)
- [14. AI Engine](file:///c:/Mini-project_/AutoGenesis/docs/AI-Engine.md)
- [15. Project Generation](file:///c:/Mini-project_/AutoGenesis/docs/Project-Generation.md)
- [16. Git Integration](file:///c:/Mini-project_/AutoGenesis/docs/Git-Integration.md)
- [17. Documentation System](file:///c:/Mini-project_/AutoGenesis/docs/Documentation-System.md)
- [18. UI Design System](file:///c:/Mini-project_/AutoGenesis/docs/UI-Design.md)
- [19. End-to-End Workflow](file:///c:/Mini-project_/AutoGenesis/docs/Workflow.md)
- [20. Security Specification](file:///c:/Mini-project_/AutoGenesis/docs/Security.md)
- [21. Performance & Optimization](file:///c:/Mini-project_/AutoGenesis/docs/Performance.md)
- [22. Production Deployment](file:///c:/Mini-project_/AutoGenesis/docs/Deployment.md)
- [23. Testing & QA](file:///c:/Mini-project_/AutoGenesis/docs/Testing.md)
- [24. Future Roadmap](file:///c:/Mini-project_/AutoGenesis/docs/Future-Scope.md)
- [25. Known Limitations](file:///c:/Mini-project_/AutoGenesis/docs/Known-Limitations.md)
- [26. Troubleshooting Guide](file:///c:/Mini-project_/AutoGenesis/docs/Troubleshooting.md)
- [27. Developer Guide](file:///c:/Mini-project_/AutoGenesis/docs/Developer-Guide.md)
- [28. Architecture Audit & Scalability Roadmap](file:///c:/Mini-project_/AutoGenesis/docs/architecture/current-architecture.md)
  - [Current-State Architecture Audit](file:///c:/Mini-project_/AutoGenesis/docs/architecture/current-architecture.md)
  - [Scalability & Distributed Systems Audit](file:///c:/Mini-project_/AutoGenesis/docs/architecture/scalability-audit.md)
  - [Target Scalable Architecture](file:///c:/Mini-project_/AutoGenesis/docs/architecture/future-architecture.md)
  - [Infrastructure Roadmap & Maturity Model](file:///c:/Mini-project_/AutoGenesis/docs/architecture/infrastructure-roadmap.md)

---

## 📜 License

Distributed under the **ISC License**. See `backend/package.json` for details.

---

## 👥 Contributors

- **AutoGenesis Core Engineering Team**
