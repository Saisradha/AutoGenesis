# AutoGenesis — Critical AI Code Generation Architecture Audit

## 1. Audit Overview
This comprehensive audit investigates the root causes behind inaccurate code generation, template hijacking, language mismatches (e.g. Python requests returning HTML/CSS/JS), cross-project context leaks, and premature fallbacks in AutoGenesis.

---

## 2. Root Cause Findings Across the 20 Architectural Vectors

### A. Current AI Provider
- **Endpoint**: OpenRouter API (`https://openrouter.ai/api/v1/chat/completions`).
- **Issues Found**:
  - Missing API key synchronization between Next.js (`.env.local`) and backend (`backend/.env`). When Next.js serverless functions hit `/api/generate`, `process.env.OPENROUTER_API_KEY` was missing locally, triggering immediate fallback without attempting real generation.
  - No provider abstraction allowing flexible switching between direct providers (OpenAI, Anthropic, Gemini, Groq, OpenRouter) with uniform error classification.

### B. Current Model
- **Configured Models**:
  - Primary: `cohere/north-mini-code:free` (or `openrouter/free`).
  - Fallbacks: `nvidia/nemotron-3.5-lightning:free`, `google/gemma-4-31b-it:free`, `liquid/lfm-2.5-2.6b:free`, `nex-agi/nex-n2.5-mini:free`.
- **Issues Found**:
  - Free-tier rate limits and strict candidate deadlines (e.g., 25s timeout, 60s total candidate deadline) cause fast failover directly into static fallback generators.
  - The model selection logic had no awareness of stack-specific code models or ability to configure premium production models via environment variables.

### C. Current Generation Endpoints
- **Next.js**:
  - `POST /api/generate` (`src/app/api/generate/route.ts`)
  - `POST /api/chat` (`src/app/api/chat/route.ts`)
  - `POST /api/ai/orchestrate` (`src/app/api/ai/orchestrate/route.ts`)
- **Express Backend**:
  - `POST /api/generate` (`backend/server.js`, `backend/services/generationService.js`)
  - `POST /api/chat` (`backend/server.js`)
  - `POST /api/ai/orchestrate` (`backend/server.js`, `backend/ai/orchestrator.js`)
- **Issues Found**:
  - Split generation paths: Next.js API route had an independent fallback pipeline (`autonomousFallback.ts`) while Express had another 5,000-line fallback pipeline in `generationService.js`.
  - In Next.js `/api/generate`, when `backendFetch` failed or timed out, it executed `generateWithOpenRouter` which had a system prompt hardcoded to generate `index.html`, `style.css`, and `script.js` regardless of requested language.

### D. Current Prompt Construction
- **System Prompts**:
  - In `src/app/api/generate/route.ts` (lines 42–70):
    - System message explicitly locked the schema to `[ { "path": "index.html" }, { "path": "style.css" }, { "path": "script.js" } ]`.
  - In `backend/services/generationService.js`:
    - Auto mode (lines 200–245) forced file budget restrictions and classified non-HTML prompts to minimal files, while `getSystemPrompt` injected 100 lines of romantic/kids/landing-page styling rules even for backend APIs (FastAPI, Django, Spring Boot).
  - In `backend/ai/planner.js` (lines 127–150):
    - Fallback tasks hardcoded files to edit: `index.html`, `style.css`, `script.js`.

### E. Current Template System
- **Hardcoded Template Engines**:
  - `src/lib/autonomousFallback.ts` (3,565 lines)
  - `src/lib/domainEngine.ts`
  - `src/lib/movieScreeningProject.ts`
  - `backend/services/generationService.js` (lines 805–5420)
- **Failure Mode**:
  - If a user requested "Python FastAPI task manager", regex checks matched generic keywords or LLM rate-limit failovers occurred, returning "Apex Motors Car Showcase" or "Movie Screening & Tickets" HTML/CSS/JS apps.

### F. Current Cache System
- **Issues Found**:
  - In-memory / Redis cache keys did not bind full generation inputs (`user:project:conversation:normalized_prompt:stack`).
  - Cache results risked cross-contaminating generation results between users with similar prompts.

### G. Redis Usage
- **Schema**: `autogenesis:generation:{executionId}`, `autogenesis:generation:active:{projectId}`, `autogenesis:lock:project:{projectId}`.
- **Issues Found**:
  - Project locks and active generation deduplication (15s window) did not verify prompt semantic differences, potentially attaching unrelated generation requests to an active task.

### H. Cookie / Session Usage
- Cookies handle Supabase auth credentials safely via server components; however, anonymous local requests did not reliably carry a generation identity.

### I. Conversation History
- `src/app/api/chat/route.ts` passed raw messages without filtering old irrelevant project turns.
- In `src/lib/autonomousOrchestrator.ts`, only the last user message was extracted, losing multi-turn instruction fidelity or injecting unrelated prior instructions.

### J. Project Context
- Next.js chat route attempted to load `currentFiles` from request or DB, but `generateProjectStream` on backend did not take existing project workspace context for modifications.

### K. File Context
- File context lacked token budget truncation and semantic relevance ranking (e.g. sending all files regardless of relevance or blindly truncating after 10 files).

### L. Framework Detection
- Keyword-based string searches (`prompt.includes("react")`) failed on complex multi-tier prompts (e.g., "Python FastAPI backend with React frontend").
- No structured Requirements Extraction stage existed prior to generation.

### M. Code Parsing
- `extractProjectPayloadRobustly` used regex to salvage JSON, but if parsing failed it specifically scanned for `index.html`, `style.css`, `script.js` code blocks, discarding backend files.

### N. File-Writing Mechanism
- Next.js batches upserts to Supabase `files` table; Express writes to `backend/workspaces/{projectId}`.
- Disconnect: Next.js and backend file states were not synchronized, causing modifications to execute against stale workspaces.

### O. Build Execution
- Express had basic `npm run build` execution in `runBuildValidation`, but it assumed Node/TypeScript for all projects and could not validate Python, Java, Go, or Rust projects.

### P. Validation
- `validateProjectRelevance` in `src/lib/semanticValidator.ts` performed keyword checks but lacked AST/syntax validation, stack verification, or import coherence checks.

### Q. Retry / Fallback Logic
- **Critical Failure**: When an external LLM call failed or hit a rate limit, the system silently returned canned HTML/CSS/JS templates instead of reporting errors or performing bounded model retries.

### R. Streaming
- Client SSE handled tokens and status steps, but streaming was bypassed or simulated when fallbacks activated.

### S. Error Handling
- Errors were suppressed in `catch` blocks and converted into synthetic success events with template files.

### T. User / Project Isolation
- Requests lacked end-to-end unique `generationId` UUIDs tracking prompt, requirements spec, model, generated files, validation output, and repairs.

---

## 3. Required Overhaul Action Plan
1. **Requirements Extraction Engine**: Structured parser extracting language, backend, frontend, database, auth, features, and UI requirements.
2. **Stack Fidelity & Validation Engine**: Strict verification preventing language/framework mismatch.
3. **Real LLM Generation Engine**: Pure LLM generation with multi-model failover, streaming structured file operations.
4. **Elimination of Template Fallbacks**: Replace all silent canned fallbacks with real LLM synthesis, actionable error reporting, and self-repair loops.
5. **Project-Scoped Modification Pipeline**: Workspace-aware diff and file editing respecting existing files and technology stacks.
6. **Automated Verification Tests**: End-to-end unit and integration tests across Python FastAPI, Django, Java Spring Boot, Next.js, and concurrent user isolation.
