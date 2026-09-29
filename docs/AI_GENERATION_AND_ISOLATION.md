# AutoGenesis: AI Generation Accuracy, Domain-Aware Code Generation & Chatbot Context Isolation

## 1. Executive Summary

This document details the architectural root-cause analysis, engineering redesign, and verification suite for AutoGenesis's core code generation and chatbot modification pipelines.

Prior to this phase, AutoGenesis suffered from two fundamental flaws:
1. **Irrelevant Application Generation:** Specific prompts (such as *"Generate me a cars website for the cars showcase"*) resulted in generic CRUD dashboards with placeholder titles like *"Cars Website Cars Module Alpha"*, *"Interactive Control Center"*, *"State Persistence Engine"*, and *"Telemetry & Performance Monitor"*.
2. **Chatbot Context Contamination & Destructive Overwrites:** Requests to modify existing projects (e.g. *"add a red navbar"*, *"create a button"*) triggered full project wipes, replaced existing project code with generic fallbacks, or injected unrelated hardcoded artifacts (such as *"Magic Surprise"* buttons, bonus star counters, or romantic *"Love Letter Modal"* canvases).

Both failure modes have been eliminated through root-cause remediation without hardcoding single-purpose templates.

---

## 2. Root Cause Analysis

### Problem 1: Irrelevant Application Generation
- **Flaw 1 (Deterministic Generic Scaffold):** In `src/lib/autonomousFallback.ts` (lines 2611–2616 in `deriveProjectIdentity`) and `backend/services/generationService.js` (line 4813 in `GenesisPlatform`), the fallback generation engine hardcoded items into four generic modules regardless of domain:
  - `<Title> Module Alpha`
  - `Interactive Control Center`
  - `State Persistence Engine`
  - `Telemetry & Performance Monitor`
- **Flaw 2 (Lack of Domain Understanding):** Prompts were not parsed into a structured domain specification. As a result, the code generator had no representation of vehicle attributes (horsepower, acceleration, top speed, price, fuel type, transmission), bookstore schemas (author, genre, ISBN, price), restaurant schemas (cuisine, menu items, dietary tags, table reservations), or real estate properties.
- **Flaw 3 (Broad Substring Collisions):** Naive prompt checks like `p.includes("car")` erroneously matched "shopping cart" or "career", skewing generation pipelines.

### Problem 2: Chatbot Context Contamination
- **Flaw 1 (False-Positive Full Rebuild Trigger):** In `src/lib/autonomousOrchestrator.ts` (line 140), any prompt containing `"make a"` or `"create"` was treated as a prompt to wipe the workspace and synthesize an entirely new project, destroying user modifications.
- **Flaw 2 (Rogue Fallbacks):** `src/lib/autonomousOrchestrator.ts` contained hardcoded easter eggs (injecting a "Magic Surprise!" button that awarded 10 bonus stars), and `backend/ai/executor.js` checked `promptText.includes("love")` and injected floating heart canvases and a "Love Letter Modal".
- **Flaw 3 (Cross-User & Context Drift):** API routes did not verify project ownership or fetch active workspace files from the database when client payloads omitted them, leading to blank-context fallbacks.

---

## 3. Architecture & Remediation

### 3.1 Domain Specification Engine (`src/lib/domainSpec.ts`)
Converts any user prompt into a structured `ApplicationSpec`:
- **Domain Classification:** Accurately classifies domains using regex word boundaries (`automotive`, `bookstore`, `restaurant`, `real_estate`, `portfolio`, `task_management`, `saas`, `education`, `custom`).
- **Entity Modeling:** Extracts domain-specific entities (e.g., cars with horsepower, acceleration, fuel, price; books with author, rating, genre).
- **Design Tokens:** Assigns tailored typography, color palettes, and hero layouts per domain.

### 3.2 Domain Synthesis Engine (`src/lib/domainEngine.ts`)
Generates high-fidelity, complete, responsive web applications:
- **Zero Generic Placeholders:** Completely removes `Module Alpha`, `Telemetry`, and `Control Center`.
- **Authentic Domain Components:**
  - Automotive: Hero showcase, vehicle grid, attribute badges, search and price/fuel filtering, vehicle detail modal with full technical specs, and test-drive booking.
  - Bookstore: Searchable catalog, genre chips, star ratings, shopping cart modal, checkout workflow.
  - Restaurant: Daily specials, interactive menu categories, dietary tags, table reservation modal.
  - Real Estate: Property cards, bed/bath/sqft specs, location filtering, inquiry schedule modal.
  - Portfolio & Task Management: Interactive project galleries, skill matrices, task boards with status workflows.

### 3.3 Semantic Quality & Relevance Validator (`src/lib/semanticValidator.ts`)
- Evaluates generated code against the user's prompt and domain.
- Strictly rejects any output containing contaminated placeholder tokens (`Module Alpha`, `Telemetry & Performance Monitor`, `Interactive Control Center`, `State Persistence Engine`).
- Provides bounded repair mechanisms (`repairOrRegenerateProject`) that retain valid code and fix non-compliant sections.

### 3.4 Chatbot Context Isolation & Targeted Editing (`src/lib/chatbotIsolation.ts`)
- **Intent Classification:** Classifies user messages into `explain`, `targeted_edit`, `bug_fix`, `refactor`, `rebuild`, or `new_generation`.
- **Preservation of Existing Code:** Requests like "add a button", "change the header color", or "fix calculation" operate surgically on active files (e.g. `index.html`, `style.css`, `app.js`) without modifying or removing unrelated functions.
- **SHA-256 Content Hashing:** Computes hashes (`computeFileHash`) on active project files to detect and prevent concurrent edit conflicts.
- **Authorization & Isolation:** Enforces user ownership (`assertProjectAccess`) and scopes history to the active conversation.

---

## 4. Automated Verification Suite

AutoGenesis includes comprehensive automated test coverage for domain generation and context isolation:

1. **`src/lib/domainAwareGeneration.test.ts` (12 tests):**
   - Validates automotive showcase generation contains vehicle models, specs, and gallery.
   - Validates rejection of `Module Alpha`, `Telemetry`, and `Control Center`.
   - Validates bookstore, restaurant, real estate, portfolio, and task management generation.
2. **`src/lib/chatbotIsolationScenarios.test.ts` (12 tests):**
   - Scenario 1: Targeted edit on active project files preserves existing HTML/JS.
   - Scenario 2: Multiple conversation isolation without state bleed.
   - Scenario 3: Same-named files in different projects remain isolated.
   - Scenario 4: Cross-session code isolation.
   - Scenario 5: Rapid consecutive edits maintain version tracking.
   - Scenario 6: Workspace dirty state preserves unsaved changes.
   - Scenario 7: Cache keys incorporate project ID and content hash.
   - Scenario 8: Bounded repair preserves existing correct code.
   - Scenario 9: Active project switches invalidate prior cache.
   - Scenario 10: Unauthorized cross-user project access is rejected.
   - Scenario 11: Concurrent edit conflict detection via content hash mismatch.
   - Scenario 12: Context unavailable returns explicit error instead of fabricating code.
3. **`src/lib/promptRelevance.test.ts` (6 tests):**
   - Validates regex-based domain extraction and avoids false-positive collisions.
4. **`src/lib/semanticValidator.test.ts` (3 tests):**
   - Validates detection and bounded repair of generic placeholders.
5. **`src/lib/chatbotIsolation.test.ts` (10 tests):**
   - Validates change-aware intent parsing, diff generation, and file preservation.

All 25 test suites and 196 unit & integration tests pass with 0 errors.
