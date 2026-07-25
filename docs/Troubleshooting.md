# Troubleshooting & Diagnostic Guide

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Known Limitations](file:///c:/Mini-project_/AutoGenesis/docs/Known-Limitations.md)

---

This playbook provides solutions for common installation, runtime, AI generation, and database issues.

---

## Diagnostic Playbooks

### 1. Port Conflict (`EADDRINUSE: 5000` or `3000`)
- **Symptom**: Express backend or Next.js server fails to start with port binding errors.
- **Root Cause**: An existing background process is holding port 5000 or 3000.
- **Resolution**:
  - Windows: `netstat -ano | findstr :5000` followed by `taskkill /PID <PID> /F`
  - Linux/macOS: `lsof -i :5000` followed by `kill -9 <PID>`

---

### 2. OpenRouter API Key Missing / 401 Unauthorized
- **Symptom**: AI project generation fails immediately with `generation:error` event.
- **Root Cause**: `backend/.env` is missing `OPENROUTER_API_KEY` or contains an expired token.
- **Resolution**:
  1. Obtain a free key at [openrouter.ai](https://openrouter.ai).
  2. Verify `backend/.env` has `OPENROUTER_API_KEY=sk-or-v1-...`.
  3. Restart the backend process (`cd backend && npm run dev`).

---

### 3. Socket.io Connection Failure
- **Symptom**: Frontend shows "Disconnected from generation engine" status badge.
- **Root Cause**: CORS origin mismatch or Express backend server is offline.
- **Resolution**:
  1. Verify backend is running on `http://localhost:5000`.
  2. Check `backend/.env` to ensure `FRONTEND_ORIGIN` matches your Next.js URL (`http://localhost:3000`).

---

### 4. Supabase Auth Redirect Loop
- **Symptom**: User is continuously redirected to `/login` despite submitting valid credentials.
- **Root Cause**: Browser blocking cookies or invalid `NEXT_PUBLIC_SUPABASE_URL` / `ANON_KEY`.
- **Resolution**:
  1. Clear browser cookies for `localhost`.
  2. Verify `.env.local` contains correct Supabase project credentials.

---

[Next: Developer Guide ➔](file:///c:/Mini-project_/AutoGenesis/docs/Developer-Guide.md)
