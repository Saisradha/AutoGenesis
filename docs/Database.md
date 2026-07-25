# Database Architecture & Schema

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Authentication](file:///c:/Mini-project_/AutoGenesis/docs/Authentication.md)

---

AutoGenesis uses **PostgreSQL** hosted via **Supabase**, with schema changes managed chronologically across 11 migration files under `supabase/migrations/`.

---

## Complete Database ERD (Entity Relationship Diagram)

```mermaid
erDiagram
    PROFILES ||--o{ PROJECTS : "owns"
    PROJECTS ||--o{ FILES : "contains"
    PROJECTS ||--o{ CHATS : "has"
    PROJECTS ||--o{ BUILD_HISTORY : "records"
    COMPANIES ||--o{ PROJECTS : "manages"

    PROFILES {
        uuid id PK
        string email
        string full_name
        string avatar_url
        timestamp updated_at
    }

    PROJECTS {
        uuid id PK
        uuid user_id FK
        uuid company_id FK
        string name
        string description
        string framework
        string visibility
        string status
        jsonb metadata
        timestamp created_at
        timestamp updated_at
    }

    FILES {
        uuid id PK
        uuid project_id FK
        string file_path
        text content
        string language
        timestamp updated_at
    }

    CHATS {
        uuid id PK
        uuid project_id FK
        string role
        text content
        jsonb metadata
        timestamp created_at
    }

    BUILD_HISTORY {
        uuid id PK
        uuid project_id FK
        string status
        text log_output
        int duration_ms
        timestamp created_at
    }

    COMPANIES {
        uuid id PK
        string name
        string plan_tier
        timestamp created_at
    }
```

---

## Migration History Inventory

| File | Purpose / Modifications |
| :--- | :--- |
| `0001_projects.sql` | Initial `projects` table setup with `id`, `user_id`, `name`, `status`, `created_at` |
| `0002_projects_expand.sql` | Adds `framework`, `description`, `visibility`, and `metadata` columns |
| `0003_files.sql` | Creates `files` table for storing multi-file codebase content per project |
| `0004_chats.sql` | Creates `chats` table for tracking conversational AI prompts and patch histories |
| `0005_build_history.sql` | Creates `build_history` table for tracking AI code build and transpile runs |
| `0006_profiles.sql` | Creates user `profiles` table linked to `auth.users` with automated triggers |
| `0007_projects_phase2.sql` | Adds performance indexes on `user_id` and `created_at` |
| `0008_phase4.sql` | Comprehensive Row Level Security (RLS) policy definitions for all tables |
| `0009_phase5.sql` | Storage bucket policies & file upload metadata configurations |
| `0010_phase6.sql` | Adds foreign key constraints & cascading delete rules (`ON DELETE CASCADE`) |
| `0011_phase12_enterprise.sql` | Multi-tenant enterprise extensions (`companies`, `organization_members`, team roles) |

---

## Core SQL Table Definitions

### 1. `projects` Table
```sql
CREATE TABLE public.projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    framework TEXT DEFAULT 'react',
    visibility TEXT DEFAULT 'private',
    status TEXT DEFAULT 'active',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 2. `files` Table
```sql
CREATE TABLE public.files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    file_path TEXT NOT NULL,
    content TEXT NOT NULL,
    language TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, file_path)
);
```

---

[Next: API Documentation ➔](file:///c:/Mini-project_/AutoGenesis/docs/API.md)
