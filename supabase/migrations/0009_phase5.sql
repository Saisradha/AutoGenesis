-- AutoGenesis Phase 5: Autonomous AI Development Engine
-- AI Task History table for undo/rollback and task tracking

-- 1. AI Task History Table
create table if not exists public.ai_task_history (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  prompt        text not null,
  mode          text not null default 'edit' check (mode in ('create', 'edit', 'fix', 'explain', 'refactor', 'optimize')),
  status        text not null default 'pending' check (status in ('pending', 'running', 'completed', 'failed', 'undone')),
  files_changed jsonb not null default '[]',
  snapshot      jsonb,  -- file content snapshots before changes (for undo)
  commit_hash   text,
  error_message text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists ai_task_history_project_idx
  on public.ai_task_history (project_id, created_at desc);

alter table public.ai_task_history enable row level security;

create policy "Users can view task history in own projects"
  on public.ai_task_history for select
  using (
    exists (
      select 1 from public.projects
      where projects.id = ai_task_history.project_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can insert task history in own projects"
  on public.ai_task_history for insert
  with check (
    exists (
      select 1 from public.projects
      where projects.id = ai_task_history.project_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can update task history in own projects"
  on public.ai_task_history for update
  using (
    exists (
      select 1 from public.projects
      where projects.id = ai_task_history.project_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can delete task history in own projects"
  on public.ai_task_history for delete
  using (
    exists (
      select 1 from public.projects
      where projects.id = ai_task_history.project_id
        and projects.user_id = auth.uid()
    )
  );
