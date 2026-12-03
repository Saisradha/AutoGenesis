# AutoGenesis deployment setup and release gates

The frontend is a Next.js application. Express serves additional APIs, workspace operations and Socket.IO. Deploy Express on a persistent service with isolated workspace storage. The public beta remains on hold pending the items in the security review.

## Local and staging setup

1. Install dependencies with `npm ci` at the repository root and `npm ci --prefix backend`. Copy `.env.example` to `.env.local` and enter the staging values in the local file.
2. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for the same Supabase project in both services. The frontend also supports `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Add the frontend origin and its `/auth/callback` URL to the staging project's Auth settings.
3. Review the database migration history with `supabase migration list --linked`. Confirm the linked project is the intended staging project. Use `supabase db push --dry-run` to inspect pending migrations. Apply with `supabase db push` only after reviewing the pending list and confirming a restorable backup. The permission migration preserves rows. If an application rollback is necessary, keep the billing write restrictions and fix the authorized server writer.
4. Register a normal account for the first administrator. Verify the user's UUID in Supabase Authentication. Using the privileged Supabase Admin API from a trusted server, add `role: "admin"` to that user's existing `app_metadata`, preserving other metadata. Sign in at `/admin/login`. Confirm that a separate ordinary account cannot open `/admin/dashboard`. No service-role key belongs in the frontend.
5. Set `OPENROUTER_API_KEY` as a server secret on both hosts. Set `AI_MODEL` to a model accessible to the key and `AI_FALLBACK_MODELS` to a comma-separated list of allowed alternatives. Check the key with an authenticated GET to the OpenRouter key endpoint and confirm the chosen model in the model catalog before testing generation. The local key returned HTTP 401 during repair. [Key endpoint](https://openrouter.ai/docs/api/api-reference/api-keys/get-current-key) · [Model catalog](https://openrouter.ai/api/v1/models)
6. Configure `APP_URL` and `FRONTEND_ORIGIN` with the exact frontend origin. Use `npm run dev` locally. For staging, start Express with `npm start --prefix backend`, expose it over HTTPS, and check its `/health` endpoint. Set `BACKEND_URL` to the Express HTTPS origin before building Next.js. Rebuild the frontend after changing it because fallback rewrites are generated at build time. Validate HTTP and authenticated Socket.IO connectivity from the staging frontend.
7. Run `npm test`, `npm run lint`, `npx tsc --noEmit` and `npm run build`. Only promote a staging deployment after testing with distinct accounts, authorized repositories and disposable provider projects.

## Integration rollout

| Service | Current setup boundary |
| --- | --- |
| GitHub | Repository operations require the current user's authorized token. New repositories default to private. A dedicated repository authorization callback and server-only encrypted storage still need implementation. Keep production auto-publishing disabled until verified. |
| Vercel | The workspace API requires a per-user Vercel token. Configure a disposable staging team when testing. The infrastructure dashboard opens the same account-scoped Deploy panel. Live account authorization and deployment verification remain open. |
| Razorpay | Paid activation is unavailable. Merchant configuration alone cannot enable it. Implement signed subscription events, payment reconciliation and idempotent credit accounting before configuring test checkout. Complete test-mode payment, renewal, cancellation and duplicate-event checks before any live rollout. |
| Feedback email | The workspace persists feedback and admins can read it after the database migration. Owner email, delivery jobs and retries still require implementation. |

Review [security findings](SECURITY_REVIEW.md), [test evidence](TEST_REPORT.md) and the [repair tracker](REPAIR_TRACKER.md) before scheduling a release.
