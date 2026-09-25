# AutoGenesis — Monitoring, Analytics & Secrets Documentation

## Table of Contents

1. [Sentry Error Monitoring](#1-sentry-error-monitoring)
2. [PostHog Product Analytics](#2-posthog-product-analytics)
3. [Doppler Secrets Management](#3-doppler-secrets-management)
4. [Environment Variables Reference](#4-environment-variables-reference)
5. [Local Development Setup](#5-local-development-setup)
6. [Production Deployment](#6-production-deployment)
7. [Testing & Troubleshooting](#7-testing--troubleshooting)
8. [Secret Rotation & Incident Response](#8-secret-rotation--incident-response)

---

## 1. Sentry Error Monitoring

### What Sentry Monitors

- **Client-side**: Unhandled JavaScript exceptions, React render errors, network failures
- **Server-side**: API route errors, RSC render failures, unhandled promise rejections
- **Edge runtime**: Middleware errors
- **Auth flows**: Login/signup failures (without capturing credentials)
- **AI generation**: Orchestration and apply-changes errors
- **Database**: Supabase operation failures

### What Sentry Never Captures

- Passwords or authentication credentials
- API keys, tokens, or session data
- Source code, AI prompts, or generated content
- Chrome extension errors (filtered client-side)
- Expected Supabase connectivity errors during project-paused state

### Configuration Files

| File | Purpose |
|------|---------|
| `sentry.client.config.ts` | Client-side SDK init |
| `sentry.server.config.ts` | Server-side SDK init |
| `sentry.edge.config.ts` | Edge runtime SDK init |
| `instrumentation.ts` | Next.js server/edge registration hook |
| `src/lib/sentry.ts` | Reusable error-reporting utilities |

### Sentry Setup (One-Time)

1. Create a project at [sentry.io](https://sentry.io) (type: Next.js)
2. Copy the DSN from **Project Settings → Client Keys (DSN)**
3. Add to Doppler (or `.env.local` for local dev):
   ```
   NEXT_PUBLIC_SENTRY_DSN=https://your-dsn@o000000.ingest.sentry.io/0000000
   SENTRY_DSN=https://your-dsn@o000000.ingest.sentry.io/0000000
   ```
4. Restart the dev server
5. Trigger a test event by calling `sendSentryTestEvent()` from `src/lib/sentry.ts`

### Source Map Upload (Production)

Add to your CI/CD pipeline:

```
SENTRY_AUTH_TOKEN=sntrys_your_auth_token
SENTRY_ORG=your-org
SENTRY_PROJECT=autogenesis
```

Source maps are automatically uploaded during `npm run build` when `SENTRY_AUTH_TOKEN` is set.

---

## 2. PostHog Product Analytics

### Tracked Events

| Event Name | Trigger | Properties |
|------------|---------|------------|
| `auth:user_signed_up` | Successful signup | `provider` |
| `auth:user_logged_in` | Successful login | `provider` |
| `auth:user_logged_out` | Logout | — |
| `project:created` | New project created | `project_id`, `framework`, `has_template` |
| `project:opened` | Project opened from dashboard | `project_id` |
| `project:deleted` | Project deleted | `project_id` |
| `ai_generation:started` | Orchestration begins | `project_id`, `agent_mode`, `correlation_id` |
| `ai_generation:completed` | Generation succeeds | `project_id`, `file_count`, `duration_ms` |
| `ai_generation:failed` | Generation fails | `project_id`, `error_type`, `retry_count` |
| `ai_generation:retried` | User retries generation | `project_id`, `retry_count` |
| `ai_generation:changes_applied` | Changes committed | `project_id` |
| `workspace:opened` | Workspace page loaded | `project_id` |
| `workspace:deployed` | Project deployed | `project_id`, `provider` |

### Privacy Rules

PostHog never receives:
- Email addresses, names, phone numbers
- Passwords or authentication tokens
- Source code, AI prompts, or generated content
- Private project names or file content

### Configuration Files

| File | Purpose |
|------|---------|
| `src/components/PostHogProvider.tsx` | React provider, SDK initialization |
| `src/lib/analytics.ts` | Event constants, tracking functions |

### PostHog Setup (One-Time)

1. Create a project at [posthog.com](https://posthog.com)
2. Copy the **Project API Key** from Project Settings
3. Add to Doppler (or `.env.local`):
   ```
   NEXT_PUBLIC_POSTHOG_KEY=phc_your_project_key
   NEXT_PUBLIC_POSTHOG_HOST=https://app.posthog.com
   ```
4. Restart the dev server
5. Check the PostHog Live Events panel — events will appear as you interact with the app

### Separating Dev and Production

- Use separate PostHog projects for development and production, OR
- Use PostHog's property filtering: all events include `$app_env` property
  (`development` | `staging` | `production`)

---

## 3. Doppler Secrets Management

See [`docs/DOPPLER_SETUP.md`](./DOPPLER_SETUP.md) for the complete guide.

Quick start:
```bash
# Install CLI
brew install dopplerhq/cli/doppler

# Authenticate and configure
doppler login
doppler setup  # select project: autogenesis, config: dev

# Run dev server with secrets injected
doppler run -- npm run dev
```

---

## 4. Environment Variables Reference

### Frontend (NEXT_PUBLIC_ prefix = safe for client bundle)

| Variable | Type | Required | Environment | Purpose |
|----------|------|----------|-------------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | ✅ Yes | All | Supabase project endpoint |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | ✅ Yes | All | Supabase anon/public key |
| `NEXT_PUBLIC_SENTRY_DSN` | Public | ⚠️ Recommended | All | Sentry client-side DSN |
| `NEXT_PUBLIC_POSTHOG_KEY` | Public | ⚠️ Recommended | All | PostHog project API key |
| `NEXT_PUBLIC_POSTHOG_HOST` | Public | ⚠️ Recommended | All | PostHog host URL |
| `NEXT_PUBLIC_APP_ENV` | Public | Optional | All | Environment label |
| `NEXT_PUBLIC_RELEASE_VERSION` | Public | Optional | Prod | Release version tag |
| `NEXT_PUBLIC_BACKEND_URL` | Public | Optional | Prod | Public backend URL |

### Server-Side (never exposed to browser)

| Variable | Type | Required | Environment | Purpose |
|----------|------|----------|-------------|---------|
| `SENTRY_DSN` | Secret | ⚠️ Recommended | All | Sentry server-side DSN |
| `SENTRY_AUTH_TOKEN` | Secret | CI only | Prod CI | Source map upload |
| `SENTRY_ORG` | Config | CI only | Prod CI | Sentry org slug |
| `SENTRY_PROJECT` | Config | CI only | Prod CI | Sentry project slug |
| `OPENROUTER_API_KEY` | Secret | ✅ Yes | All | AI routing API key |
| `ENCRYPTION_KEY` | Secret | ✅ Yes | All | AES-256 encryption key |
| `REDIS_URL` | Secret | Optional | Prod | Redis connection URL |
| `APP_ENV` | Config | Optional | All | Server env label |
| `RELEASE_VERSION` | Config | Optional | Prod | Release version tag |
| `FRONTEND_ORIGIN` | Config | ✅ Yes | All | CORS allowed origin |
| `APP_URL` | Config | ✅ Yes | All | Public app URL |
| `PORT` | Config | Optional | All | Backend port (default: 5000) |
| `NODE_ENV` | Config | Optional | All | Node.js environment mode |

---

## 5. Local Development Setup

### Without Doppler

```bash
cp .env.example .env.local
# Edit .env.local with your credentials
npm run dev
```

### With Doppler (Recommended)

```bash
doppler login
doppler setup  # choose project: autogenesis, config: dev
doppler run -- npm run dev
```

The application starts safely with monitoring disabled when `SENTRY_DSN` or
`NEXT_PUBLIC_POSTHOG_KEY` are missing. No crashes or startup errors.

---

## 6. Production Deployment

### Vercel

1. Connect Doppler → Vercel integration (recommended)
2. Or manually add all required environment variables in Vercel dashboard
3. Set `NEXT_PUBLIC_APP_ENV=production`
4. Deploy — Sentry source maps upload automatically during build

### Railway / Fly.io

```yaml
# In GitHub Actions CI
- uses: dopplerhq/secrets-fetch-action@v1
  with:
    doppler-token: ${{ secrets.DOPPLER_TOKEN }}
    inject-env-vars: true
- run: npm run build
- run: railway deploy
```

---

## 7. Testing & Troubleshooting

### Verify Sentry

```typescript
// In browser console (development only)
import { sendSentryTestEvent } from "@/lib/sentry";
sendSentryTestEvent();
// Check Sentry dashboard for the test event
```

### Verify PostHog

```javascript
// In browser console (development only)
window.__posthog.capture("test:event", { test: true });
// Check PostHog Live Events panel
```

### Common Issues

| Issue | Cause | Fix |
|-------|-------|-----|
| No Sentry events | DSN not set | Add `NEXT_PUBLIC_SENTRY_DSN` to env |
| No PostHog events | Key not set | Add `NEXT_PUBLIC_POSTHOG_KEY` to env |
| Build fails with Sentry | Plugin config error | Check `SENTRY_ORG` and `SENTRY_PROJECT` |
| Analytics fires twice | React StrictMode | Deduplication guard handles this automatically |
| Missing source maps | Auth token missing | Add `SENTRY_AUTH_TOKEN` to CI secrets |

---

## 8. Secret Rotation & Incident Response

### Routine Rotation

1. Generate new credential at the service provider
2. Update in Doppler dashboard
3. Doppler automatically syncs to connected environments
4. Verify the new credential works in staging first

### Incident: Secret Exposed in Git

1. **Immediately rotate** the credential at the provider (do this first)
2. Remove from Git history:
   ```bash
   # Using git-filter-repo (recommended)
   pip install git-filter-repo
   git filter-repo --path-glob '*.env*' --invert-paths
   ```
3. Force-push cleaned history (coordinate with team)
4. Update rotated credential in Doppler
5. Notify team members to re-clone or rebase

### Incident: Sentry DSN Exposed

The DSN is designed to be public and only grants permission to **send** events,
not read them. However, if you want to prevent abuse:
1. Rotate the DSN in Sentry project settings
2. Update `NEXT_PUBLIC_SENTRY_DSN` and `SENTRY_DSN` in Doppler

### Incident: PostHog Key Exposed

The project API key only grants permission to send events.
If rate abuse is detected, rotate in PostHog project settings and update Doppler.
