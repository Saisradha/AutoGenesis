# AutoGenesis System Architecture & Production Documentation

## Executive Overview

**AutoGenesis** is a full-stack, enterprise-grade AI software engineering platform. It provides developers and teams with an autonomous AI coding environment, Git synchronization, multi-provider deployment engine, real-time observability, and billing infrastructure.

```mermaid
flowchart TD
    subgraph Client["Next.js 16 Web Application"]
        UI["Monaco Editor IDE"]
        GitPanel["Git & Visual Diff Engine"]
        AIUI["AI Chat & Task Execution"]
        DeployUI["Cloud Deployment Hub"]
        ObsUI["Observability Telemetry"]
    end

    subgraph Backend["Node.js / Express Services"]
        OrchestrationService["AI Task Orchestrator & Patcher"]
        GitService["Git Version Control Engine"]
        DeploymentEngine["Multi-Provider Deployer (Vercel/Docker/Netlify)"]
        SecurityMiddleware["Rate Limiter & Audit Logger"]
        BillingService["Stripe & Credits Manager"]
        BetaService["Feedback & Feature Flags Engine"]
    end

    subgraph Storage["Databases & Caches"]
        SupabaseDB["Supabase PostgreSQL (Migrations 0001-0011)"]
        LocalFileSystem["Isolated Workspace Worktrees"]
        TelemetryCache["Memory Telemetry & Audit Stores"]
    end

    Client <-->|REST API + Socket.IO| Backend
    Backend <--> SupabaseDB
    Backend <--> LocalFileSystem
    Backend <--> TelemetryCache
```

---

## Core System Layers

### 1. Workspace & Monaco IDE Layer (`src/components/LiveWorkspace.tsx`)
- High-performance web-based IDE powered by Monaco Editor (`@monaco-editor/react`).
- Auto-save state persistence with session snapshots in local storage and database.
- Integrated terminal, visual side-by-side git diff viewer, task history, and command palette (`Ctrl+K`).

### 2. AI Task Orchestration Engine (`backend/services/generationService.js`, `backend/ai/`)
- Decomposes complex user goals into atomic execution steps.
- Multi-tool streaming generator supporting code creation, file modifications, terminal command execution, and test runs.
- Self-healing retry loop: automatically analyzes errors and applies corrective diff patches.
- Context compression & token budget management.

### 3. Enterprise Git Engine (`backend/services/gitService.js`, `src/components/workspace/GitDiffModal.tsx`)
- Full branch management (create, switch, merge, pull, push).
- Side-by-side diff viewer with single-click commit restoration.
- Upstream GitHub sync support.

### 4. Multi-Provider Deployment Engine (`backend/services/deployment/`)
- Unified interface for multiple deployment adapters:
  - **Vercel** (`vercel.json` generator)
  - **Docker** (`Dockerfile` & `docker-compose.yml` builder)
  - **Netlify** (`netlify.toml` publisher)
  - **Node.js Process Runner**
- Built-in domain SSL manager, secrets environment manager, real-time log stream, and single-click rollback engine.

### 5. Security & Rate Limiting (`backend/middleware/rateLimiter.js`, `backend/middleware/auditLogger.js`)
- Sliding-window rate limiter on high-cost endpoints (`/api/ai/*`, `/api/git/*`).
- Compliance audit logger tracking user actions, IP addresses, and timestamps.
- Input validation, CSP header enforcement, and secret encryption at rest.

### 6. Billing & Subscription Engine (`backend/services/billingService.js`, `src/components/workspace/BillingModal.tsx`)
- Tiers: **Free** (500 credits/mo), **Pro** ($29/mo - 2,000 credits), **Enterprise** ($99/mo - 10,000 credits).
- Stripe Checkout integration and automated credit usage deduction.

### 7. Observability & Telemetry (`backend/services/observabilityService.js`, `src/components/workspace/ObservabilityDashboard.tsx`)
- Real-time CPU, RAM, heap usage metrics.
- API latency monitoring and error stack trace inspector.
