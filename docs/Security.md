# Security Specification

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Workflow](file:///c:/Mini-project_/AutoGenesis/docs/Workflow.md)

---

AutoGenesis implements defense-in-depth security principles across authentication, database RLS, backend execution, and AI prompt processing.

---

## Security Layer Overview

```mermaid
graph TD
    Client[Browser Client] --> CORS[CORS Origin Filter: FRONTEND_ORIGIN]
    CORS --> AuthMiddleware[Supabase SSR Session Validation]
    
    AuthMiddleware --> RLS[PostgreSQL Row Level Security Policies]
    AuthMiddleware --> ShellSandbox[Terminal Command Sanitizer]
    
    Backend[Express Backend] --> PromptSanitizer[AI Prompt Injection Filter]
    PromptSanitizer --> OpenRouter[OpenRouter API]
```

---

## 1. Authentication & Cookie Security
- **HTTP-Only Cookies**: Supabase SSR sets JWT session tokens in secure, `SameSite=Lax`, `HttpOnly` cookies to prevent XSS session hijacking.
- **CSRF Protection**: All state-modifying requests (`POST`, `PUT`, `DELETE`) require valid cookie tokens validated server-side.

---

## 2. Database Security & Row Level Security (RLS)
Every PostgreSQL table enforces strict RLS policies ensuring users can only read or modify their own data:
```sql
CREATE POLICY "Users can only modify their own workspace files"
  ON files FOR ALL
  USING (
    project_id IN (
      SELECT id FROM projects WHERE user_id = auth.uid()
    )
  );
```

---

## 3. Server-Side Execution & CORS Isolation
- **CORS Whitelisting**: Express backend restricts HTTP REST and Socket.io WebSocket connections strictly to configured origin domains (`FRONTEND_ORIGIN`).
- **Terminal Execution Constraints**: Terminal API execution (`/api/terminal`) scopes process working directories strictly inside `backend/workspaces/<project_id>/` to prevent directory traversal attacks (`../`).

---

## 4. AI Prompt Safety & Sanitization
- Input prompts are sanitized to prevent system prompt injection.
- API keys (`OPENROUTER_API_KEY`) are kept on backend environments and are never transmitted to browser clients.

---

[Next: Performance ➔](file:///c:/Mini-project_/AutoGenesis/docs/Performance.md)
