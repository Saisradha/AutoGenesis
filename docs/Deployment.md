# Production Deployment Guide

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Performance](file:///c:/Mini-project_/AutoGenesis/docs/Performance.md)

---

AutoGenesis is architected to deploy seamlessly across modern cloud infrastructure platforms:
- **Frontend App**: Vercel, Netlify, or AWS Amplify.
- **Express Backend**: Render, Railway, Fly.io, or AWS ECS/Docker.
- **Database & Auth**: Supabase Cloud.

---

## Deploying a project from the IDE

Open **Deploy** in the project sidebar. Sign in with the account that owns the project and save its files. The workspace deployment route reads those files from Supabase and sends them to Vercel. Local guest projects need a signed-in, database-backed project before they can use this panel.

Configure the account's Vercel integration in dashboard settings, or configure `VERCEL_TOKEN` on the Next.js server. For a team-scoped server token, also set `VERCEL_TEAM_ID`. The token needs permission to create deployments and read deployment history in the target account or team.

Select **Preview** or **Production**. Leave the build command and output directory blank to use provider defaults. Submitting a release creates a Vercel project named `autogenesis-<workspace-id>` on first deployment. The panel polls pending builds and opens the provider's inspector for logs when Vercel supplies an inspector link. **Open deployment** becomes available when the provider reports `READY`. Redeploying submits the current saved files.

## Deployment Architecture Overview

```mermaid
graph TD
    Client[User Web Browsers] --> Vercel[Vercel: Next.js Frontend App]
    Client <-->|WebSocket Connection| Railway[Railway / Render: Express Socket.io Backend]
    
    Vercel <--> Supabase[(Supabase PostgreSQL + RLS)]
    Railway <--> OpenRouter[OpenRouter AI Platform]
```

---

## 1. Deploying the Next.js Frontend (Vercel)

1. Push your repository to GitHub.
2. Import repository on [Vercel](https://vercel.com).
3. Configure Framework Preset: **Next.js**.
4. Set Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
5. Click **Deploy**.

### 1.1 Disabling Vercel Deployment Protection (Mandatory for Public Web Apps)
By default, Vercel may enable **Deployment Protection (Vercel Authentication)** on projects and preview deployments, which treats internet visitors as external Vercel collaborators and triggers:
`"You can only share with 1 external collaborator at a time on Hobby. Upgrade to Pro for unlimited external collaborators."`

AutoGenesis is a publicly accessible web application with independent Supabase authentication. To make the application publicly reachable:
1. In the Vercel Dashboard, go to **Project Settings** → **Deployment Protection**.
2. Set **Vercel Authentication** to **Disabled**.
3. Ensure **Password Protection** and **Trusted IPs** are **Disabled**.
4. Under **Settings** → **Domains**, ensure your production domain (e.g., `autogenesis.vercel.app`) is assigned to the `main` branch.
5. In Supabase Dashboard → **Authentication** → **URL Configuration**, add your production domain to the **Redirect URLs** (e.g., `https://autogenesis.vercel.app/**` and `https://autogenesis.vercel.app/auth/callback`).

> See [docs/deployment/DEPLOYMENT_PROTECTION_FIX.md](DEPLOYMENT_PROTECTION_FIX.md) for full architectural details.

---

## 2. Deploying the Express Backend (Render / Railway / Docker)

### Docker Container Definition (`backend/Dockerfile`)
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 5000
CMD ["node", "server.js"]
```

### Environment Variables
Set in your cloud container dashboard:
- `PORT=5000`
- `OPENROUTER_API_KEY=sk-or-v1-...`
- `AI_MODEL=google/gemini-2.0-flash-exp:free`
- `FRONTEND_ORIGIN=https://your-app.vercel.app`

---

## 3. Database & Migration Setup

Run migrations against your production Supabase database instance:
```bash
npx supabase db push
```

---

[Next: Testing ➔](file:///c:/Mini-project_/AutoGenesis/docs/Testing.md)
