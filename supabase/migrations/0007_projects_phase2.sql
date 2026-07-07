-- Migration: Add Phase 2 columns to projects table
alter table public.projects 
  add column if not exists last_opened_at timestamptz not null default now(),
  add column if not exists tags text[] not null default '{}',
  add column if not exists template_id text,
  add column if not exists deleted_at timestamptz;

-- Indices for optimized queries
create index if not exists projects_last_opened_idx on public.projects (user_id, last_opened_at desc);
create index if not exists projects_tags_idx on public.projects using gin (tags);
create index if not exists projects_deleted_idx on public.projects (user_id) where deleted_at is null;
