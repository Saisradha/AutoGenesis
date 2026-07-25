# Technology Stack

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Architecture](file:///c:/Mini-project_/AutoGenesis/docs/Architecture.md)

---

AutoGenesis relies on a modern, high-performance tech stack engineered for rapid AST parsing, low-latency streaming, and responsive user experiences.

---

## Complete Technology Breakdown

| Category | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | Next.js (App Router) | `16.2.6` | Server-rendered pages, API routes, SSR authentication |
| **UI Library** | React | `19.2.4` | Component tree, client hooks, state management |
| **Language** | TypeScript | `^5` | Strict static typing across frontend and API routes |
| **Styling Engine** | TailwindCSS | `^4.0` | Utility-first responsive styling & glassmorphism theme |
| **Animation Library** | Framer Motion | `^12.38.0` | Smooth UI transitions, modal animations, particle effects |
| **Code Editor** | Monaco Editor | `^4.7.0` | In-browser multi-tab VS Code-like editor experience |
| **AST Transpiler** | Sucrase | `^3.35.1` | Ultra-fast TypeScript/JSX browser-native JS compilation |
| **Backend Server** | Express | `^5.2.1` | Node.js HTTP REST API & background workspace processing |
| **WebSocket Engine** | Socket.io / Socket.io-client | `^4.8.3` | Real-time bi-directional generation streaming |
| **Database & Auth** | Supabase SSR / Supabase JS | `^0.10.3` / `^2.105.4` | PostgreSQL database, RLS policies, cookie auth |
| **AI Orchestration** | OpenRouter API | REST API | Multi-model access (`gemini-2.0-flash-exp:free`, `llama-4-maverick:free`) |
| **Icons & Utilities** | Lucide React, clsx, tailwind-merge | Latest | UI icons, dynamic class merging |
| **Zip Archiving** | JSZip, FileSaver | `^3.10.1` / `^2.0.5` | Exporting generated project workspaces as `.zip` downloads |
| **Testing Framework** | Vitest | `^4.1.9` | Unit and component testing runner |
| **Process Manager** | Concurrently | `^10.0.3` | Simultaneous execution of Next.js and Express backend |

---

## Core Rationale for Major Tech Choices

### 1. Next.js 16 + React 19
Chosen for Next.js App Router capabilities, built-in API routes (`src/app/api`), server action integration, and React 19 performance enhancements for client-side rendering.

### 2. Sucrase (In-Browser Transpiler)
Unlike standard build bundlers (Webpack/Vite) that take seconds to start a dev server inside containers, **Sucrase** parses TSX/JSX into vanilla ES modules in < 5ms. This enables instantaneous preview rendering inside an iframe.

### 3. OpenRouter Free Models
Integrating OpenRouter allows AutoGenesis to leverage cutting-edge free LLM endpoints (`google/gemini-2.0-flash-exp:free`, `meta-llama/llama-4-maverick:free`) without requiring expensive API credits per developer.

### 4. Supabase SSR
Combines PostgreSQL database tables (`projects`, `chats`, `files`, `build_history`) with native Row Level Security (RLS) and cookie session management.

---

[Next: Folder Structure ➔](file:///c:/Mini-project_/AutoGenesis/docs/Folder-Structure.md)
