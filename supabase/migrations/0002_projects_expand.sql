-- AutoGenesis: expanded projects table
-- Adds starred, archived, description, deployed_url, last_generated_at columns
-- Run this in Supabase SQL Editor after 0001_projects.sql

-- Add new columns
alter table public.projects add column if not exists is_starred boolean not null default false;
alter table public.projects add column if not exists is_archived boolean not null default false;
alter table public.projects add column if not exists description text;
alter table public.projects add column if not exists deployed_url text;
alter table public.projects add column if not exists last_generated_at timestamptz;

-- Index for filtering
create index if not exists projects_starred_idx on public.projects (user_id, is_starred) where is_starred = true;
create index if not exists projects_archived_idx on public.projects (user_id, is_archived) where is_archived = true;
