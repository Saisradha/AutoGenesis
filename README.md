<div align="center">

<img src="./Logo.png" width="180"/>

# 🚀 AutoGenesis

**Release status:** Stabilization is in progress. The current release evidence, deployment prerequisites and unresolved security issues are recorded in the [repair tracker](REPAIR_TRACKER.md), [production setup guide](PRODUCTION_SETUP.md), [test report](TEST_REPORT.md) and [security review](SECURITY_REVIEW.md).

### The World's First Autonomous AI Software Company

**Turn ideas into production-ready software through an intelligent team of AI agents for your company.**

![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-4-38BDF8?style=for-the-badge&logo=tailwindcss)
![License](https://img.shields.io/badge/License-MIT-success?style=for-the-badge)

*"One Prompt. An Entire Software Company."*

</div>

---

# 🌟 Overview

AutoGenesis is an **Autonomous Multi-Agent Software Engineering Platform** that transforms natural language ideas into complete, production-ready applications.

Instead of acting like a coding assistant, AutoGenesis simulates an entire software company where specialized AI agents collaborate exactly as human engineering teams do.

From product planning to deployment and continuous maintenance, every stage of software development is intelligently automated.

---

# 🎯 Vision

Our vision is to redefine software engineering by enabling anyone to build professional software through natural conversation.

AutoGenesis doesn't just generate code.

It plans, designs, builds, tests, debugs, deploys, monitors, and continuously improves applications autonomously.

---

# ✨ Core Architecture & Capabilities

## 🤖 12-Role Autonomous AI Software Company

AutoGenesis simulates a full-stack engineering organization where 12 specialized AI agents execute synchronized software development:

| Role | Agent Name | Primary Responsibility & Autonomous Function |
| :--- | :--- | :--- |
| **CEO** | **Sarah** | Strategic vision, roadmap goal planning, risk assessment, and executive sign-off |
| **Product Manager** | **Peter** | User story synthesis, acceptance criteria, priority matrix, and 18-section PRD specification |
| **Lead Architect** | **Alice** | System topology, topological dependency graphs, interface contracts, and 10-section Plan |
| **Frontend Engineer** | **Frank** | React 19/Next.js UI components, Tailwind styling, client state managers, and animations |
| **Backend Engineer** | **Bob** | Express/Next.js API route proxies, controllers, middleware, and backend business logic |
| **Database Engineer** | **Diana** | PostgreSQL schemas, Supabase migrations, RLS policies, indexes, and relationship models |
| **AI Engineer** | **Arthur** | OpenRouter candidate routing, fast failover models, prompt templates, and streaming |
| **DevOps Engineer** | **David** | Cloud deployment adapters (Vercel, Netlify, Railway, Render), Dockerfile, and CI/CD pipelines |
| **QA Engineer** | **Quinn** | Automated compilation checks (`tsc --noEmit`, build test), error parsing, and test runner |
| **Security Engineer** | **Sam** | AES-256 token encryption, secret leak scanning, RLS audit, and destructive action controls |
| **Code Reviewer** | **Claire** | Git diff analysis, code standards enforcement, line additions/removals verification |
| **Documentation Writer** | **Dan** | Living `PRD.md`, `ImplementationPlan.md`, API specs, and Markdown documentation generation |

----

## ⚡ Zero-Human-Confirmation Autonomous Pipeline

AutoGenesis eliminates unnecessary human confirmation bottlenecks between requirement planning and code execution:

```mermaid
graph TD
    A[User Request] --> B[18-Section PRD Synthesis]
    B --> C[Autonomous PRD Validation & Self-Checking]
    C -->|Score < 80| D[Multi-Cycle PRD Self-Correction Loop]
    D --> C
    C -->|Score >= 80| E[10-Section Implementation Plan Synthesis]
    E --> F[Autonomous Plan Validation & Architecture Check]
    F -->|Missing Specs| G[Multi-Cycle Plan Self-Correction Loop]
    G --> F
    F -->|Plan Verified| H[Zero Human Confirmation: Autonomous Decision]
    H --> I[Multi-File Code Generation & Orchestration]
    I --> J[Disk & Supabase Two-Way Sync]
    J --> K[QA Automated Compilation Check: tsc / npm run build]
    K -->|Build Errors| L[Debugger QA Agent Auto-Repair Loop]
    L --> J
    K -->|Build Passed| M[Local Git Init & Atomic Conventional Commit]
    M --> N[Authenticated GitHub Remote Push]
    N --> O[Deployment: Cloud Adapter or Local Sandbox]
```

1. **Autonomous PRD Synthesis & Validation**: Produces an exhaustive 18-section PRD (`PRD.md`). An autonomous auditor validates requirements completeness, edge cases, and acceptance criteria. If issues are detected, the system executes up to 3 self-correction cycles without stopping for human prompts.
2. **Autonomous Implementation Plan Synthesis & Validation**: Generates a 10-section technical blueprint (`ImplementationPlan.md`) covering topological order, component contracts, directory structure, and QA tests. Validates dependency cycles and architectural soundess.
3. **Zero-Human-Confirmation Decision**: Once validation passes, the AI Lead Architect makes the executive decision to proceed directly to multi-file implementation.
4. **Code Generation & Two-Way Synchronization**: Patches and full files are written simultaneously to Supabase database records and local workspace disk storage.
5. **Compilation Checks & Auto-Repair Loop**: Automatically executes `npx tsc --noEmit` and build checks. If compilation errors arise, the Debugger QA agent isolates the affected files and repairs syntax and type errors automatically (up to 3 repair cycles).
6. **Git Initialization & Remote Push**: Automatically initializes Git in the workspace, commits with conventional commit semantics, and pushes to user-configured GitHub remote repositories using encrypted credentials.

---

## 🌐 Transparent Cloud & Local Sandbox Deployment

AutoGenesis provides complete transparency regarding deployment destinations without misleading claims:

* **Provider Credentials Available → Cloud Deployment**:
  When valid provider tokens (`VERCEL_TOKEN`, `NETLIFY_AUTH_TOKEN`, `RAILWAY_TOKEN`, `RENDER_API_KEY`, or `CLOUDFLARE_API_TOKEN`) are configured, the platform publishes directly to production edge clouds.
* **No Provider Credentials → Local Sandbox Fallback**:
  When provider API tokens are not configured, projects run securely within the AutoGenesis built-in local sandbox (`http://127.0.0.1:5000/workspaces/:id/index.html`). The UI clearly badges the deployment as **Local Sandbox Mode** rather than claiming an unauthenticated cloud deployment occurred.

---

## 🔄 AI Chat Resilience & SSE Stream Reconnection

* **Persistent Background Tasks**: If a user refreshes the browser or navigates away during an active orchestration, the backend task continues running without cancellation.
* **Stream Reattachment**: When returning to the workspace, the frontend queries `/api/ai/orchestrate/active`, reconnects to the existing session, replays past progress steps, and receives the completed result payload without spawning duplicate executions.
* **Sub-Millisecond Approval Handling**: Event-driven `approvalEmitter` provides instant reaction when human approval is granted or rejected, with a 250ms fallback poll.

---

## 🔒 Enterprise Security & Encryption

* **Mandatory Encryption Key**: `ENCRYPTION_KEY` (minimum 32 characters) is validated strictly at startup. The backend halts boot with clear diagnostics if this secret is missing or insecure.
* **Safe Credential Storage**: GitHub Personal Access Tokens and provider secrets are encrypted via AES-256 before storage in database or disk records.
* **Strict Git Tracking Rules**: Nested `node_modules` and environment secret files are completely untracked from Git index history.

---

# ⚙️ Tech Stack

## Frontend

- Next.js 15
- React 19
- TypeScript
- Tailwind CSS
- Monaco Editor
- Framer Motion

---

## Backend

- Next.js API Routes
- Node.js
- Server Actions

---

## Database

- PostgreSQL
- Supabase

---

## Authentication & Access Control

- **Supabase Auth with GoTrue Security**: Secure email/password, Google OAuth, and GitHub OAuth.
- **Identity Conflict Protection**: Clear error classification preventing confusion on duplicate identity/linking domain conflicts.
- **Instant Developer Guest Mode**: 1-click local bypass so developers are never blocked if Supabase is offline or encountering account conflicts.
- **Duplicate Account Resolution**: Pre-packaged atomic SQL scripts in [`supabase/fix_duplicate_accounts.sql`](supabase/fix_duplicate_accounts.sql).
- **Comprehensive Troubleshooting**: Full diagnosis and fix instructions in [`docs/Auth_Troubleshooting.md`](docs/Auth_Troubleshooting.md).
- **Health Diagnostic Endpoint**: Public verification route at `/api/auth/diagnostic` for endpoint latency and connectivity testing.

---

## AI Models

Supports multiple LLM providers:

- OpenAI GPT
- Anthropic Claude
- Google Gemini

---

## Infrastructure

- Vercel
- Docker
- GitHub
- CI/CD Pipelines

---

# 🧩 Project Architecture

```
                 User Prompt
                      │
                      ▼
            AI Requirement Analysis
                      │
                      ▼
           Multi-Agent Orchestrator
                      │
──────────────────────────────────────────────
│      │       │       │       │       │
▼      ▼       ▼       ▼       ▼       ▼
CEO   PM   Architect  UI   Frontend Backend
│                              │
└──────────────┬───────────────┘
               ▼
        Database Engineer
               │
               ▼
          QA & Testing
               │
               ▼
          Security Agent
               │
               ▼
         Deployment Agent
               │
               ▼
        Production Monitoring
               │
               ▼
      Continuous Improvement
```

---

# 📁 Project Structure

```
AutoGenesis/

app/
components/
agents/
workspace/
editor/
terminal/
chat/
dashboard/
hooks/
lib/
services/
types/
public/

README.md
LICENSE
package.json
```

---

# 🚀 Development Roadmap

## Phase 1 — Foundation ✅

- Authentication
- Landing Page
- Dashboard
- User Management

---

## Phase 2 — Developer Workspace 🚧

- Monaco IDE
- File Explorer
- Terminal
- AI Chat
- Workspace Layout

---

## Phase 3 — Persistent File System

- Project Storage
- Auto Save
- Version History
- Import Existing Projects

---

## Phase 4 — AI Development

- Code Generation
- Code Editing
- Refactoring
- Multi-Agent Collaboration

---

## Phase 5 — Execution & Deployment

- Browser Runtime
- Build System
- One-Click Deployment
- Environment Variables

---

## Phase 6 — Production Intelligence

- Monitoring
- Analytics
- Error Detection
- AI Maintenance
- Continuous Software Evolution

---

# 💡 Example Workflow

```
User:
Build me a food delivery application.

↓

CEO Agent
Creates product vision.

↓

Project Manager
Generates roadmap.

↓

Architect
Designs system architecture.

↓

Frontend Agent
Builds UI.

↓

Backend Agent
Develops APIs.

↓

Database Agent
Creates schema.

↓

QA Agent
Tests application.

↓

Security Agent
Audits code.

↓

Deployment Agent
Publishes application.

↓

Maintenance Agent
Monitors production continuously.
```

---

# 🚀 Getting Started

Clone the repository

```bash
git clone https://github.com/Saisradha/AutoGenesis.git
```

Install dependencies

```bash
npm install
```

Start development

```bash
npm run dev
```

Visit

```
http://localhost:3000
```

---

# 🛡️ Guest Developer Mode & Offline Resilience

AutoGenesis includes an autonomous offline resilience layer:

- **Zero-Setup Guest Developer Mode**: Test, build, and generate projects immediately without requiring Supabase cloud authentication.
- **Graceful Network Fallback**: Automatically catches paused or unreachable Supabase projects (`DNS_PROBE_FINISHED_NXDOMAIN`) and saves projects, files, and chat history locally via browser storage.
- **Dynamic Multi-Model Fallback**: Seamless automatic fallback across OpenRouter candidate models (`openrouter/free`, `google/gemma-4-31b-it:free`, `google/gemma-4-26b-a4b-it:free`).

---

# 🧪 Testing & Verification

Run the comprehensive test suites:

```bash
# Run Frontend Tests (50 Vitest unit & integration tests)
npm test

# Run Backend Tests (46 Node.js unit & integration tests)
npm test --prefix backend

# Next.js Turbopack Production Build (68 routes verified clean)
npm run build

# Typecheck (TypeScript compiler verification with 0 errors)
npx tsc --noEmit
```

---

# 🌍 Future Vision

AutoGenesis aims to become a fully autonomous software engineering platform capable of building, deploying, maintaining, and evolving applications with minimal human intervention.

Our long-term goal is to create an AI software company where every engineering role is represented by specialized autonomous agents working collaboratively to deliver production-grade software.

---

# 🤝 Contributing

We welcome contributions from developers, designers, AI researchers, and open-source enthusiasts.

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Submit a Pull Request

---

# 📜 License

This project is licensed under the MIT License.

---

<div align="center">

## ⭐ Star this repository if you believe in the future of autonomous software engineering.

### **Build. Deploy. Monitor. Improve. Repeat.**

**AutoGenesis — Where Ideas Become Software.**

</div>
