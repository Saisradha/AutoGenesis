-- AutoGenesis: chats table
-- Stores AI conversation history per project
-- Run in Supabase SQL Editor

create table if not exists public.chats (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  role        text not null check (role in ('user', 'assistant', 'system')),
  content     text not null check (char_length(content) > 0),
  created_at  timestamptz not null default now()
);

create index if not exists chats_project_id_idx on public.chats (project_id, created_at);

-- Row Level Security
alter table public.chats enable row level security;

drop policy if exists "Users can view chats in own projects" on public.chats;
create policy "Users can view chats in own projects"
  on public.chats for select
  using (
    exists (
      select 1 from public.projects
      where projects.id = chats.project_id
        and projects.user_id = auth.uid()
    )
  );

drop policy if exists "Users can insert chats in own projects" on public.chats;
create policy "Users can insert chats in own projects"
  on public.chats for insert
  with check (
    exists (
      select 1 from public.projects
      where projects.id = chats.project_id
        and projects.user_id = auth.uid()
    )
  );

drop policy if exists "Users can delete chats in own projects" on public.chats;
create policy "Users can delete chats in own projects"
  on public.chats for delete
  using (
    exists (
      select 1 from public.projects
      where projects.id = chats.project_id
        and projects.user_id = auth.uid()
    )
  );
