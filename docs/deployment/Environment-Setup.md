# Production Environment Setup Guide

---

## 1. Environment Variable Inventory

| Variable | Scope | Description | Example |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Frontend & SSR | Supabase HTTPS endpoint | `https://proj.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Frontend & SSR | Supabase Anon public key | `sb_publishable_...` |
| `OPENROUTER_API_KEY` | Backend | OpenRouter API Key | `sk-or-v1-...` |
| `PORT` | Backend | Express HTTP port | `5000` |
| `FRONTEND_ORIGIN` | Backend | Allowed CORS origins | `https://autogenesis.app` |

---

## 2. Startup Validation

The backend executes `backend/middleware/envValidator.js` during initialization. If `OPENROUTER_API_KEY` is missing, server startup aborts immediately with a clear error message.
