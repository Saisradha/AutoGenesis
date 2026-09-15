# AutoGenesis Authentication Troubleshooting Guide

This guide details common authentication issues, identity conflict resolution, and recovery workflows in AutoGenesis.

---

## 1. Multiple Accounts / Linking Domain Conflict

### Error Message
```text
OAuth Error: Multiple accounts with the same email address in the same linking domain detected: default
```

### Cause
In Supabase Auth (`GoTrue`), automatic account linking evaluates identities in `auth.identities` and user records in `auth.users`. When:
- A user account was originally created with one provider (e.g. Email & Password or Google).
- Another identity or unconfirmed user record exists with the same verified email address under a different internal `user_id`.
- Supabase prevents automatic identity merging to protect against account takeover attacks and throws an internal conflict error.

### Resolution Steps
1. **Instant Offline / Guest Access**:
   Click **"⚡ Continue Instantly in Guest Developer Mode"** on the login page. This bypasses Supabase authentication locally and allows uninterrupted development.
2. **Remove Duplicate Account in Supabase**:
   - Open your [Supabase Project Dashboard](https://supabase.com/dashboard) → **Authentication** → **Users**.
   - Search for your email.
   - Delete the duplicate or unconfirmed user entry so that only one identity remains.
3. **Execute SQL Cleanup**:
   Run [`supabase/fix_duplicate_accounts.sql`](../supabase/fix_duplicate_accounts.sql) in the Supabase SQL Editor to inspect and safely remove duplicate rows.

---

## 2. Invalid Login Credentials on OAuth Accounts

### Error Message
```text
Invalid email or password.
```

### Cause
Accounts registered exclusively via Google or GitHub OAuth do not possess an encrypted password hash in Supabase `auth.users`. Attempting to submit the manual email/password form for an OAuth-only account will fail with invalid credentials.

### Resolution
- Click the corresponding social login button (Google or GitHub).
- Or click **"🔑 Send Password Reset Link"** to set a manual password for the account.
- Or click **"🔄 Clear Error & Switch to Clean Manual Sign-in"** to reset the login form.

---

## 3. Password Reset Timeout (HTTP 504)

### Cause
If custom SMTP credentials are not configured in the Supabase project, the default free-tier mailer enforces strict rate limits (typically 3–4 emails/hour) or may time out.

### Resolution
- Wait 15 minutes before requesting another reset link.
- Configure custom SMTP (SendGrid, Resend, or AWS SES) in Supabase Dashboard → **Project Settings** → **Authentication** → **SMTP Settings**.
- Continue working immediately via **Guest Developer Mode**.

---

## 4. Public Diagnostic Healthcheck Endpoint

AutoGenesis provides a safe healthcheck endpoint to verify Supabase Auth connectivity:
```http
GET /api/auth/diagnostic
```
Returns:
```json
{
  "status": "healthy",
  "healthy": true,
  "httpStatus": 200,
  "latencyMs": 142,
  "hasAnonKey": true,
  "authProviderStatus": "operational",
  "timestamp": "2026-09-12T18:00:00.000Z"
}
```
*(No tokens, passwords, cookies, or secrets are ever exposed).*

---

## 5. Vercel Deployment Protection vs. AutoGenesis Users

### Error Message / Symptom
```text
You can only share with 1 external collaborator at a time on Hobby.
Upgrade to Pro for unlimited external collaborators.
```
Or visitors are met with a Vercel-branded "Request Access" prompt before reaching AutoGenesis.

### Cause
AutoGenesis users are **application users** managed by Supabase Auth (`auth.users`), NOT Vercel team/external collaborators. 
When Vercel's platform-level **Deployment Protection (Vercel Authentication)** is enabled on the project or when preview URLs are accessed on Hobby plans, Vercel intercepts the request at the edge and enforces collaborator limits.

### Resolution (Do NOT Upgrade to Pro; Do NOT Add Users as Collaborators)
1. Open the [Vercel Dashboard](https://vercel.com) → AutoGenesis Project → **Settings** → **Deployment Protection**.
2. Set **Vercel Authentication** to **Disabled**.
3. Ensure **Password Protection** and **Trusted IPs** are **Disabled**.
4. In **Settings** → **Domains**, ensure your production domain (`autogenesis.vercel.app` or custom domain) is mapped to the `main` branch.
5. In Supabase Dashboard → **Authentication** → **URL Configuration**, add your production domain to the **Redirect URLs**.
6. Normal internet users can now reach `/` and `/login` directly without any administrator intervention. Application route security continues to be enforced by Next.js SSR middleware and PostgreSQL RLS.

