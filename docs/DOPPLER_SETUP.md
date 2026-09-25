# AutoGenesis — Doppler Secrets Management Setup

## Overview

AutoGenesis uses **Doppler** as the centralized secrets management system.
Doppler syncs environment variables across local development, staging, and production
without requiring developers to manually manage `.env` files containing real secrets.

---

## 1. Install the Doppler CLI

```bash
# macOS
brew install dopplerhq/cli/doppler

# Linux
(curl -Ls --tlsv1.2 --proto "=https" --retry 3 https://cli.doppler.com/install.sh || wget -t 3 -qO- https://cli.doppler.com/install.sh) | sh

# Windows (PowerShell, as Administrator)
(New-Object Net.WebClient).DownloadString('https://doppler.com/install.ps1') | powershell -
```

---

## 2. Authenticate

```bash
doppler login
```

This opens a browser window to complete the authentication flow.

---

## 3. Configure the Project

```bash
# Navigate to the AutoGenesis repository root
cd /path/to/AutoGenesis

# Configure the Doppler project and environment
doppler setup
# Select project: autogenesis
# Select config: dev (for local development)
```

---

## 4. Run Locally with Doppler-Managed Secrets

Instead of manually maintaining a `.env.local` file, use:

```bash
# Start both frontend and backend with Doppler-injected secrets
doppler run -- npm run dev

# Or individual services
doppler run -- npm run dev:frontend
doppler run -- npm run dev:backend
```

Doppler injects all secrets as environment variables at process startup.
No secrets are written to disk.

---

## 5. Environment Configurations

| Doppler Config | Corresponds To | Usage |
|---------------|----------------|-------|
| `dev`         | Local dev       | `doppler run -- npm run dev` |
| `stg`         | Staging         | CI staging builds |
| `prd`         | Production      | Vercel / Railway production |

---

## 6. Required Secrets in Doppler

Add the following secrets to each Doppler config:

### All Environments

| Secret | Description |
|--------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key |
| `OPENROUTER_API_KEY` | OpenRouter AI routing key |
| `ENCRYPTION_KEY` | AES-256 encryption key (32+ chars) |
| `NEXT_PUBLIC_SENTRY_DSN` | Sentry public DSN |
| `SENTRY_DSN` | Sentry server DSN (same value) |
| `NEXT_PUBLIC_POSTHOG_KEY` | PostHog project API key |
| `NEXT_PUBLIC_POSTHOG_HOST` | PostHog host URL |
| `FRONTEND_ORIGIN` | Allowed CORS origin |
| `APP_URL` | Public application URL |
| `NODE_ENV` | Node environment |

### Production Only

| Secret | Description |
|--------|-------------|
| `SENTRY_AUTH_TOKEN` | Sentry CI source map auth token |
| `SENTRY_ORG` | Sentry organization slug |
| `SENTRY_PROJECT` | Sentry project slug |
| `REDIS_URL` | Redis connection URL |
| `NEXT_PUBLIC_APP_ENV` | Set to `production` |
| `APP_ENV` | Set to `production` |

---

## 7. Vercel Integration

Doppler has a native Vercel integration that automatically syncs secrets:

1. In the Doppler dashboard, go to your project → **Integrations**
2. Add the **Vercel** integration
3. Map the `prd` config to your Vercel production environment
4. Map the `stg` config to your Vercel preview environment

After setup, Vercel will automatically receive updated secrets whenever
you update them in Doppler — no manual copying required.

---

## 8. Railway / Fly.io Integration

For Railway or Fly.io deployments, use the Doppler CLI in your CI/CD pipeline:

```bash
# In your CI/CD script (GitHub Actions, etc.)
# DOPPLER_TOKEN is set as a CI secret — never hardcoded
doppler secrets download --no-file --format env --config prd > .env.production
# Use the downloaded env file in your deployment step
```

Alternatively, use the Doppler GitHub Action:

```yaml
- uses: dopplerhq/secrets-fetch-action@v1
  with:
    doppler-token: ${{ secrets.DOPPLER_TOKEN }}
    inject-env-vars: true
```

---

## 9. Security Guidelines

- **Never** commit Doppler service tokens to Git.
- **Never** print secret values in terminal output, logs, or build reports.
- Rotate credentials immediately if they are exposed in Git history.
- Use separate Doppler configs for dev, staging, and production.
- Revoke service tokens when rotating team members.

---

## 10. Fallback for Developers Without Doppler Access

If Doppler is unavailable, developers can manually create a `.env.local` file
by copying `.env.example` and filling in their own development credentials:

```bash
cp .env.example .env.local
# Edit .env.local with your development credentials
```

The `.env.local` file is gitignored and will never be committed.

---

## 11. Credential Exposure Response

If a secret is accidentally committed to Git:

1. **Immediately rotate** the exposed credential at the service provider.
2. Remove the secret from Git history using `git filter-repo` or BFG Repo Cleaner.
3. Force-push the cleaned history (coordinate with the team).
4. Update the rotated credential in Doppler.
5. Notify affected team members.

See [GitHub's guide on removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).
