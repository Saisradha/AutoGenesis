# Production Security Audit Checklist

---

## 1. Security Control Verification

- [x] **HTTP Security Response Headers**: Enforced via `next.config.ts` (`X-Frame-Options`, `X-Content-Type-Options`, `HSTS`, `Referrer-Policy`).
- [x] **Cookie Security**: Supabase SSR sets `HttpOnly`, `Secure`, `SameSite=Lax` auth tokens.
- [x] **Row Level Security (RLS)**: Enforced across PostgreSQL tables (`projects`, `files`, `chats`, `profiles`).
- [x] **CORS Origin Whitelisting**: Restricted strictly to configured domain origins (`FRONTEND_ORIGIN`).
- [x] **Rate Limiting**: Configured in Nginx reverse proxy and Express rate limiter middleware.
- [x] **Unprivileged Container Execution**: Docker containers run under dedicated non-root users (`nextjs`, `expressjs`).
