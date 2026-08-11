# Security Specification & Production Hardening Guide

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Workflow](file:///c:/Mini-project_/AutoGenesis/docs/Workflow.md)

---

AutoGenesis implements defense-in-depth security principles across authentication, database Row Level Security (RLS), server-side process isolation, team RBAC, and AI prompt processing.

---

## 1. Security Layer Architecture

```mermaid
graph TD
    Client[Browser Client / Next.js SSR] --> CORS[CORS Origin Whitelist & CSRF Protection]
    CORS --> AuthValidation[Supabase SSR Session JWT Validation]
    
    AuthValidation --> RLS[PostgreSQL Row Level Security Policies]
    AuthValidation --> DefinerRPC[Hardened SECURITY DEFINER RPCs]
    AuthValidation --> ShellSandbox[Terminal Path & Execution Sandbox]
    
    Backend[Express & Node.js Engine] --> PromptSanitizer[AI Prompt Injection & Token Guard]
    PromptSanitizer --> OpenRouter[OpenRouter AI API]
```

---

## 2. Supabase Database Security & RLS Matrix (Phase 16 Hardening)

All public schema tables enforce strict PostgreSQL **Row Level Security (RLS)** with least-privilege policies based on `auth.uid()` and verified project/team ownership:

| Table | RLS Status | Read Authorization (`SELECT`) | Write Authorization (`INSERT`/`UPDATE`/`DELETE`) | Sensitive Columns / Protections |
| :--- | :---: | :--- | :--- | :--- |
| `projects` | **Enforced** | Project Owner (`user_id = auth.uid()`) | Project Owner (`user_id = auth.uid()`) | Cascades to sub-resources on delete |
| `profiles` | **Enforced** | Profile Owner (`id = auth.uid()`) | Profile Owner (`id = auth.uid()`) | Auto-provisioned by auth trigger |
| `files` | **Enforced** | Project Owner via join | Project Owner via join | Path length & format validated |
| `chats` | **Enforced** | Project Owner via join | Project Owner via join | Session-scoped messages |
| `build_history` | **Enforced** | Project Owner via join | Project Owner via join | Immutable build telemetry |
| `ai_sessions` | **Enforced** | Project Owner via join | Project Owner via join | AI orchestration state |
| `ai_messages` | **Enforced** | Project Owner via join | Project Owner via join | Role & prompt token tracking |
| `ai_plans` | **Enforced** | Project Owner via join | Project Owner via join | Planning state machine |
| `ai_tasks` | **Enforced** | Project Owner via join | Project Owner via join | Task order & execution graph |
| `ai_generations`| **Enforced** | Project Owner via join | Project Owner via join | Code diff history & review |
| `ai_task_history`| **Enforced** | Project Owner via join | Project Owner via join | Undo/rollback snapshot payloads |
| `user_credentials`| **Enforced** | Credential Owner (`auth.uid() = user_id`) | Credential Owner (`auth.uid() = user_id`) | GitHub / Vercel personal tokens |
| `user_credits` | **Enforced** | Account Owner (`auth.uid() = user_id`) | Account Owner / Service Role | Billing credits & tier isolation |
| `usage_invoices`| **Enforced** | Invoice Owner (`auth.uid() = user_id`) | Invoice Owner / Service Role | Billing history isolation |
| `beta_feedback` | **Enforced** | Submitter (`auth.uid() = user_id`) | Submitter (`auth.uid() = user_id`) | Rating & support attachment isolation |
| `project_members`| **Enforced** | Project Owner & Team Members | Project Owner & Team Admins | Project RBAC hierarchy |
| `team_invites`  | **Enforced** | Project Owner & Team Admins | Project Owner & Team Admins | Raw `token` column protected from enumeration |
| `feature_flags` | **Enforced** | Public Read (`true`) | Service Role / Admin Only | Immutable for client sessions |
| `announcements` | **Enforced** | Public Read (`active = true`) | Service Role / Admin Only | Broadcast notices & maintenance alerts |
| `agent_task_graphs`| **Enforced**| Project Owner & Team Members | Project Owner & Team Admins | Replaced permissive `USING (true)` |
| `agent_logs`    | **Enforced** | Project Owner & Team Members | Project Owner & Team Members | Replaced public insert policy |
| `audit_logs`    | **Enforced** | Actor or Project Owner/Member | Actor or Project Context | Append-only security audit trail |

---

## 3. Function Hardening & Execution Privileges

### Explicit `search_path` Enforcement
To eliminate mutable search-path vulnerabilities (CWE-426 / CWE-427), all database functions declare fixed, safe search paths:

- **`public.set_updated_at()`**:
  ```sql
  SECURITY INVOKER
  SET search_path = public, pg_temp;
  ```
- **`public.handle_new_user()`**:
  ```sql
  SECURITY DEFINER
  SET search_path = public, auth, pg_temp;
  ```

### `SECURITY DEFINER` Exposure Lockdown
`public.handle_new_user()` is triggered automatically when a record is inserted into `auth.users`. Direct execution by external callers has been revoked:
```sql
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO postgres, service_role;
```
This blocks unauthorized `/rest/v1/rpc/handle_new_user` requests from manipulating user profile rows while allowing legitimate auth signups to trigger profile provisioning.

---

## 4. Sensitive Column Protection: Team Invitation Tokens

Raw invitation tokens stored in `public.team_invites.token` are shielded from unauthorized API scraping:

1. **Table RLS**: Direct `SELECT` queries on `team_invites` are restricted strictly to project owners and administrators.
2. **Controlled Verification RPC**:
   - Invited users validate tokens via `public.verify_team_invite(lookup_token TEXT)`.
   - Returns only non-sensitive metadata (`projectId`, `projectName`, `email`, `role`, `expiresAt`) without exposing unrelated invite records.
3. **Controlled Acceptance RPC**:
   - Authenticated invitees join projects via `public.accept_team_invite(lookup_token TEXT)`.
   - Inserts membership into `public.project_members` and deletes the consumed invite atomically.

---

## 5. Supabase Auth Leaked Password Protection & Compensating Controls

### Infrastructure Tier Requirement
Supabase Auth integrates automated breach detection via HaveIBeenPwned.org to reject compromised passwords on signup and password reset. This external API integration is an infrastructure-level setting provided on **Supabase Pro Plans and up**.

* On **Supabase Pro / Team / Enterprise Plans**:
  1. Navigate to **Authentication** $\rightarrow$ **Sign In / Providers** $\rightarrow$ **Email**.
  2. Toggle **"Prevent use of leaked passwords"** to `ON`.
  3. Click **Save**.

* On **Supabase Free Tier Projects**:
  Supabase Auth enforces this as a platform-tier restriction (`Configuring leaked password protection via HaveIBeenPwned.org is available on Pro Plans and up.`).

### Compensating Security Controls
For environments on the Free tier where upstream HaveIBeenPwned checks are unavailable, AutoGenesis implements the following defense-in-depth compensating controls:
1. **Strong Password Complexity Validation**: Enforces minimum length, character diversity, and rejection of common patterns in `src/app/signup/page.tsx` and password reset flows.
2. **Auth Endpoint Rate Limiting**: Strict rate limiting on authentication and login endpoints via backend middleware (`rateLimiter.js`) to mitigate brute-force and credential stuffing attacks.
3. **Session Hardening & Cookie Isolation**: JWT tokens stored exclusively in `HttpOnly`, `SameSite=Lax` secure session cookies with automatic token refresh.

---

## 6. Server-Side Execution & CORS Isolation

- **CORS Whitelisting**: Express backend restricts HTTP REST and Socket.io WebSocket connections strictly to configured origin domains (`FRONTEND_ORIGIN`).
- **Terminal Execution Constraints**: Terminal API execution (`/api/terminal`) scopes process working directories strictly inside `backend/workspaces/<project_id>/` to prevent directory traversal attacks (`../`).
- **Secret Isolation**: `SUPABASE_SERVICE_ROLE_KEY` and `OPENROUTER_API_KEY` are strictly confined to server-side environments and never bundled or transmitted to browser clients.

---

[Next: Performance ➔](file:///c:/Mini-project_/AutoGenesis/docs/Performance.md)
