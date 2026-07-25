# Production Deployment Guide

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Performance](file:///c:/Mini-project_/AutoGenesis/docs/Performance.md)

---

AutoGenesis is architected to deploy seamlessly across modern cloud infrastructure platforms:
- **Frontend App**: Vercel, Netlify, or AWS Amplify.
- **Express Backend**: Render, Railway, Fly.io, or AWS ECS/Docker.
- **Database & Auth**: Supabase Cloud.

---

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
