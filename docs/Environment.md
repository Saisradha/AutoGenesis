# Environment Variables

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Installation](file:///c:/Mini-project_/AutoGenesis/docs/Installation.md)

---

## Inventory of Environment Variables

AutoGenesis separates public frontend client configurations from private backend service credentials.

---

## 1. Frontend Environment Variables (`.env.local`)

| Variable Name | Required | Description | Example Value |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** | Public HTTP endpoint for the Supabase project | `https://dpwsjbqfneywdqaejuwg.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Yes** | Supabase anonymous API key for client-side RLS queries | `sb_publishable_v3sXZQ...` |

> [!NOTE]
> Variables prefixed with `NEXT_PUBLIC_` are exposed to the browser runtime bundle. Never place private secret keys here.

---

## 2. Backend Environment Variables (`backend/.env`)

| Variable Name | Required | Description | Default / Example Value |
| :--- | :--- | :--- | :--- |
| `PORT` | **Yes** | Port for Express HTTP & Socket.io server | `5000` |
| `OPENROUTER_API_KEY` | **Yes** | OpenRouter API Key used for AI generation calls | `sk-or-v1-xxxxxxxx...` |
| `AI_MODEL` | Optional | LLM model identifier requested from OpenRouter | `google/gemini-2.0-flash-exp:free` |
| `FRONTEND_ORIGIN` | **Yes** | Allowed CORS and Socket.io origin URL(s) | `http://localhost:3000` |
| `APP_URL` | Optional | App URL passed in OpenRouter HTTP headers for attribution | `http://localhost:3000` |

---

## 3. Recommended Production Security Checklist

- [ ] Ensure `OPENROUTER_API_KEY` is kept strictly on server environments and never committed to version control.
- [ ] Update `FRONTEND_ORIGIN` from `http://localhost:3000` to the actual production domain (e.g. `https://autogenesis.app`).
- [ ] Configure Supabase RLS policies to restrict database reads/writes based on authenticated session tokens.

---

[Next: Configuration ➔](file:///c:/Mini-project_/AutoGenesis/docs/Configuration.md)
