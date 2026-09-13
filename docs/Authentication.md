# Authentication & Authorization

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Configuration](file:///c:/Mini-project_/AutoGenesis/docs/Configuration.md)

---

## Authentication Provider

AutoGenesis integrates **Supabase Auth** with Server-Side Rendering (SSR) support using `@supabase/ssr`.

---

## Architecture & Session Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Browser as Browser Runtime
    participant NextSSR as Next.js Server / Middleware
    participant SupabaseAuth as Supabase Auth Server

    User->>Browser: Enters credentials at /login or /signup
    Browser->>SupabaseAuth: supabase.auth.signInWithPassword({ email, password })
    SupabaseAuth-->>Browser: Return Session JWT Token & Set HTTP-Only Cookie
    
    User->>Browser: Navigates to protected route /dashboard
    Browser->>NextSSR: GET /dashboard (Includes Cookies)
    NextSSR->>SupabaseAuth: Validate Session Cookie via SSR Client
    
    alt Session Valid
        SupabaseAuth-->>NextSSR: User Object Validated
        NextSSR-->>Browser: Render Protected Dashboard Page
    else Session Expired / Invalid
        SupabaseAuth-->>NextSSR: Auth Error
        NextSSR-->>Browser: Redirect (307) to /login
    end
```

---

## 1. Client-Side Authentication Client (`src/utils/supabase/client.ts`)
Initializes standard browser-side Supabase client using public environment credentials with singleton caching and SSR-safe instantiation:
```typescript
import { createBrowserClient } from '@supabase/ssr'

let cachedClient: ReturnType<typeof createBrowserClient> | null = null

export function createClient() {
  if (typeof window !== 'undefined' && cachedClient) {
    return cachedClient
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      '@supabase/ssr: Your project\'s URL and API key are required to create a Supabase client!\n\n' +
      'Ensure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are properly configured.\n' +
      'https://supabase.com/dashboard/project/_/settings/api'
    )
  }

  const client = createBrowserClient(supabaseUrl, supabaseAnonKey)

  if (typeof window !== 'undefined') {
    cachedClient = client
  }

  return client
}
```

> **SSR/Static Prerendering Resilience**: In Next.js App Router, Client Components are rendered during static prerendering (SSG). Client components must only initialize or invoke the browser Supabase client within browser-only lifecycles (`useEffect`, event handlers, or guarded by `typeof window !== 'undefined'`) to prevent build-time prerender failures when environment variables are not present.

---

## 2. Protected Routes & Route Guards

Protected routes include:
- `/dashboard`
- `/workspace`
- `/workspace/[id]`
- `/api/project/*`
- `/api/git/*`

If an unauthenticated request hits these pages, Next.js middleware / server components redirect the browser to `/login`.

---

## 3. Database Security Policies (Row Level Security)

Database security is enforced at the PostgreSQL layer using Supabase Row Level Security (RLS):

```sql
-- Migration 0006_profiles.sql & 0008_phase4.sql
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

-- Users can only view their own projects
CREATE POLICY "Users can view own projects"
  ON projects FOR SELECT
  USING (auth.uid() = user_id);

-- Users can only insert projects assigned to their auth ID
CREATE POLICY "Users can create own projects"
  ON projects FOR INSERT
  WITH CHECK (auth.uid() = user_id);
```

---

[Next: Database ➔](file:///c:/Mini-project_/AutoGenesis/docs/Database.md)
