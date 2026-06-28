# AutoGenesis

AutoGenesis is a Next.js app that lets a signed-in user describe a product idea and
get back a short AI-generated build plan and starter file, powered by the
Anthropic API. It includes authentication (email/password, Google, GitHub,
phone OTP) via Supabase, a real per-user project dashboard, and a small
Express + Socket.IO backend that talks to the Anthropic API.

## Project structure

```
.
├── src/                  Next.js app (App Router)
│   ├── app/              Routes: marketing pages, /login, /signup, /dashboard, /workspace/[id]
│   ├── components/       Shared UI components
│   ├── lib/              Data-access helpers (projects, socket, timeAgo)
│   ├── utils/supabase/   Supabase client/server/middleware helpers
│   └── types/            Shared TypeScript types
├── backend/              Express + Socket.IO server that calls the Anthropic API
├── supabase/migrations/  SQL to create the `projects` table + RLS policies
└── vitest.config.ts      Frontend unit test config
```

## Prerequisites

- Node.js 20+
- A [Supabase](https://supabase.com) project (free tier is fine)
- An [Anthropic API key](https://console.anthropic.com)

## Setup

### 1. Supabase

1. Create a project at supabase.com.
2. In the SQL editor, run `supabase/migrations/0001_projects.sql`. This creates
   the `projects` table with Row Level Security so each user only ever sees
   their own projects.
3. Under Authentication → Providers, enable Email, and optionally Google,
   GitHub, and Phone (SMS) if you want those sign-in options.
4. Copy your Project URL and anon public key into `.env.local` (see below).

### 2. Frontend environment variables

Create `.env.local` in the project root:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_BACKEND_URL=http://localhost:5000
```

### 3. Backend environment variables

```bash
cd backend
cp .env.example .env
```

Then fill in `backend/.env`:

```
PORT=5000
ANTHROPIC_API_KEY=your-anthropic-key
ANTHROPIC_MODEL=claude-sonnet-4-6
FRONTEND_ORIGIN=http://localhost:3000
```

### 4. Install & run

```bash
# Frontend
npm install
npm run dev          # http://localhost:3000

# Backend (separate terminal)
cd backend
npm install
npm run dev           # http://localhost:5000
```

Both need to be running for project generation to work end-to-end; the rest
of the site (marketing pages, auth, dashboard) works without the backend.

## Testing

```bash
npm test                 # frontend unit tests (Vitest)
cd backend && npm test   # backend unit tests (Node's built-in test runner)
```

## What's implemented vs. roadmap

**Implemented:** auth (email/password, OAuth, phone OTP), a real per-user
project dashboard backed by Supabase, and a real (not simulated) AI call that
generates a short build plan and one starter file per project.

**Not yet implemented** (also called out in `LiveWorkspace.tsx`): a full
multi-file IDE, live sandboxed preview, and one-click deploy. The animated
"Workspace" demo on the public marketing homepage is an illustrative preview
of where this is headed, not a working feature.

## Deployment

The frontend deploys like any Next.js app (e.g. Vercel). The backend is a
plain Node/Express process — deploy it anywhere that runs Node (Render,
Fly.io, a VPS, etc.), set its environment variables, and point
`NEXT_PUBLIC_BACKEND_URL` at its public URL with `FRONTEND_ORIGIN` set to your
deployed frontend's URL (CORS is locked down to that origin only).
