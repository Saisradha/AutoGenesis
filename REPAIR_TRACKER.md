# AutoGenesis release repair tracker

Release validation is open. The frontend uses Next.js App Router. Express owns additional APIs and Socket.IO. Results below describe the checkout, not the deployed environment.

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
