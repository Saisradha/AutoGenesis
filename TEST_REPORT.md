# Release verification

Code revision tested: `b285331`, merged into main by PR 9. Tests ran locally on Windows. The deployed service and hosted database were not modified.

| Check | Result | Scope |
| --- | --- | --- |
| Clean dependency installation | Passed | Root `npm ci` using the committed manifest and lockfile in a fresh temporary directory, 577 packages installed. |
| Production build | Passed | Next.js 16.2.6 production compilation, TypeScript and route generation. A stale Windows junction prevented the initial build. Rebuilding with a fresh build cache succeeded. |
| TypeScript | Passed | `tsc --noEmit --incremental false`. |
| ESLint | Passed with warnings | Zero errors, 271 warnings. |
| Vitest | 329 passed in 45 files | Includes local Git fixtures, workspace authorization, session-scoped billing and feedback, generation denials and validation of planning responses. Provider responses in these tests are mocked. |
| Backend regression tests | 155 passed | `node --test "backend/test/*.test.js"` during stabilization. The last billing change also passed `node --check backend/server.js`. |
| Database migration | Passed on fixture | An embedded PostgreSQL test applied the permission migration twice, rejected customer writes, and distinguished user-editable role metadata from server-managed administrator claims. Production schema drift and rollout remain unverified. |
| Live OpenRouter credential | **Failed — HTTP 401** | Read-only key check against OpenRouter using the local configuration. No credential value was printed. |
| Three live generation scenarios | **Blocked** | A valid provider key is needed to generate, build, preview and inspect a placement portal, store and expense tracker. The three prompt-transport tests do not establish domain quality. |
| GitHub | Mixed | The repository's development commits and PR merges were verified against GitHub. This is separate from a customer connecting an account and publishing a generated project through AutoGenesis, which remains unverified. |
| Vercel, Razorpay, email | Open | User-scoped deployment requests were tested with mocked responses. No customer deployment, payment or owner email was verified. |
| Browser and multi-account E2E | Open | Registration, session persistence, IDE refresh, keyboard navigation and end-to-end publishing still need browser coverage. |
