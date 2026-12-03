# AutoGenesis release repair tracker

Release validation is open. The frontend uses Next.js App Router. Express owns additional APIs and Socket.IO. Results below describe the checkout, not the deployed environment.

## Current disposition after PR 9

| Deliverable | Status | Evidence or outstanding work |
| --- | --- | --- |
| Workspace telemetry removal | IMPLEMENTED AND VERIFIED | Workspace entry point, component and simulated admin health dashboard removed. TypeScript and production build pass. |
| Provider authentication failure handling | IMPLEMENTED AND VERIFIED | Regression tests cover the Express HTTP and streaming generation service, streamed authorization errors, the two provider modules and repair handling. Both the frontend server and Express local OpenRouter credentials returned HTTP 401 on a live key check. |
| Backend origin resolution | IMPLEMENTED — EXTERNAL CONFIGURATION REQUIRED | Rewrites and server-side requests use the same origin. Set the production HTTPS backend and test connectivity at deployment. |
| Administrator access | PARTIALLY IMPLEMENTED | Dedicated login and guarded feedback dashboard delivered. Additional requested admin operations and live account tests are open. |
| Requirements and planning | PARTIALLY IMPLEMENTED | The main workspace flow persists the prompt, structured requirement sections and plan. Both documents reach synthesis. Provider-backed quality, file-level traceability and revision flows require acceptance testing. |
| Generation, assistant, durable jobs, build and preview | PARTIALLY IMPLEMENTED | Existing generation paths remain. Authorization and provider rejection are tested. Durable checkpoints, cancellation, isolated build execution, incremental repair and three live projects remain unverified or incomplete. |
| GitHub integration and source control | PARTIALLY IMPLEMENTED | Existing repository operations and Git tests remain. New repositories default to private. Dedicated authorization, secure token storage and consent-based automatic publishing are incomplete. |
| Vercel deployment | PARTIALLY IMPLEMENTED | Next.js routes require the user's token and workspace ownership. Live account connection, build logs, automatic redeploy and final URL verification are open. |
| Billing and credits | PARTIALLY IMPLEMENTED | Per-user reads, write restrictions and removal of simulated upgrades delivered. Billing migration rollout, Razorpay checkout, verified payments and credit ledger are outstanding. |
| Feedback | PARTIALLY IMPLEMENTED | Workspace persistence and admin inbox implemented against Supabase. Production migration and live submission are pending. Email delivery, spam controls and retries are outstanding. |
| Settings, burgundy design and IDE refinement | PARTIALLY IMPLEMENTED | Billing and administrator views changed. Full route, integration, accessibility and responsive design passes remain open. |
| Security, environment and release validation | PARTIALLY IMPLEMENTED | See the security review and test report. The project is not cleared for production. |

## Initial audit observations

| Issue | Evidence and affected files | Repair and verification | Status |
| --- | --- | --- | --- |
| Administrator surface in workspace | `src/components/workspace/TopBar.tsx` exposes administration when given a callback. `src/app/admin/health/page.tsx` renders hardcoded health values. Express checks server-managed app metadata in `backend/middleware/projectAccess.js`. | Remove workspace entry points and require server-verified administrator identity at each privileged entry point. Test ordinary and administrative sessions. | Open |
| Repeated provider authentication errors | Both `src/lib/ai/llmProvider.ts` and `backend/ai/llmProvider.js` aggregate candidate failures. Screenshot shows one credential rejection repeated across candidates. | Classify failures once, stop on credential rejection, sanitize errors and test request counts in both runtimes. | Open |
| Documentation-only projects | Screenshot shows only Markdown after code synthesis fails. | Trace requirements, planning, generation, persistence, isolated build, repair and preview. Validate three distinct projects. | Open |
| GitHub and Vercel unavailable | Workspace reports missing backend and disconnected accounts. Production authorization and configuration remain unverified. | Test per-user authorization, branch selection, publishing and deployment with isolated accounts. | Open |
| Customer-editable billing records | Migration 0013 grants own-row writes on credits and invoices. | Restrict customer access to reads and verify grants and RLS alongside signed Razorpay event processing. | Open |
| Feedback rejected or falsely acknowledged | `src/components/workspace/FeedbackModal.tsx` submits a hardcoded user ID and treats network exceptions as success. | Derive identity from session, persist before acknowledging, verify email and retry behavior. | Open |
| Fabricated telemetry | Workspace observability and admin health screens display fixed metrics. | Remove simulated UI and verify remaining status indicators against measured responses. | Open |
| Release evidence | Prior audit documents describe earlier revisions. | Verify auth, project isolation, settings, responsive UI, schema, browser flows, build and provider integrations on this revision. | Open |
