# Release security review

**Release decision: hold.** This review covers the workspace, generation, billing, feedback and integration paths inspected during the repair. Production database grants, provider registries, access logs and deployed binaries have not been independently verified.

| Area | Evidence and disposition |
| --- | --- |
| Administrator access | The workspace menu no longer opens administrator controls. The separate dashboard verifies the user with Supabase Auth and checks server-managed app metadata before querying feedback. Express independently checks its administrator APIs. Four dashboard tests cover missing, anonymous, ordinary and privileged sessions. Other administrative operations still need a route-by-route audit. |
| Code generation | The Next.js generation route now verifies project ownership and preserves backend authorization failures and rate limits. Five mocked route tests cover these conditions. Isolation of generated builds and project terminal execution is still a release gate. |
| Billing | A forward migration removes client write privileges on credits and invoices. The web interface reads account-scoped records. The legacy HTTP endpoint that granted paid tiers is disabled. Existing records need reconciliation with payment-provider records before being used as evidence of payment. |
| Feedback | The Next.js writer derives the author from the session. Admin reads use RLS and server authorization. Direct legacy Express feedback endpoints still use an in-memory store. Review spam prevention and notification delivery before opening the public beta. |
| Integration credentials | Dashboard settings still reads tokens from the user-accessible credentials table. GitHub sign-in can persist a provider token. Separate repository authorization, migrate tokens to server-only encrypted storage, and remove client table access before enabling multi-user publishing. |
| Deployment | Vercel account operations and workspace deployments require user-specific credentials. Express rejects Vercel adapter selection, and the infrastructure dashboard opens the authenticated workspace Deploy panel. Live multi-account verification and review of other hosting providers remain open. |
| Operational evidence | The local OpenRouter key received HTTP 401. This establishes credential rejection only. Inspect production auth, database, GitHub and Vercel audit logs for unexpected account changes or deployments. Rotate credentials shown to have been exposed. |

The database migration was exercised twice against a temporary PostgreSQL fixture. Production rollout and testing with two real users and an administrator are outstanding.
