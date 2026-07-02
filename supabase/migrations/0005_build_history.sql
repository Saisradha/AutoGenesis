-- AutoGenesis: build_history table
-- Tracks generation, build, and deploy events
-- Run in Supabase SQL Editor

create table if not exists public.build_history (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  event       text not null check (event in ('generate', 'build', 'deploy', 'error')),
  status      text not null default 'running' check (status in ('running', 'completed', 'failed')),
  metadata    jsonb not null default '{}',
  created_at  timestamptz not null default now()
);

create index if not exists build_history_project_id_idx on public.build_history (project_id, created_at desc);

-- Row Level Security
alter table public.build_history enable row level security;

drop policy if exists "Users can view build history in own projects" on public.build_history;
create policy "Users can view build history in own projects"
  on public.build_history for select
  using (
    exists (
      select 1 from public.projects
      where projects.id = build_history.project_id
        and projects.user_id = auth.uid()
    )
  );

drop policy if exists "Users can insert build history in own projects" on public.build_history;
create policy "Users can insert build history in own projects"
  on public.build_history for insert
  with check (
    exists (
      select 1 from public.projects
      where projects.id = build_history.project_id
        and projects.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update build history in own projects" on public.build_history;
create policy "Users can update build history in own projects"
  on public.build_history for update
  using (
    exists (
      select 1 from public.projects
      where projects.id = build_history.project_id
        and projects.user_id = auth.uid()
    )
  );
