-- AutoGenesis Phase 4: AI Software Engineer Core Schema Migrations
-- Run in Supabase SQL Editor

-- 1. AI Sessions Table
create table if not exists public.ai_sessions (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  title       text not null,
  status      text not null default 'active',
  created_at  timestamptz not null default now()
);

create index if not exists ai_sessions_project_idx on public.ai_sessions (project_id, created_at desc);
alter table public.ai_sessions enable row level security;

create policy "Users can view sessions in own projects"
  on public.ai_sessions for select
  using (
    exists (
      select 1 from public.projects
      where projects.id = ai_sessions.project_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can insert sessions in own projects"
  on public.ai_sessions for insert
  with check (
    exists (
      select 1 from public.projects
      where projects.id = ai_sessions.project_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can delete sessions in own projects"
  on public.ai_sessions for delete
  using (
    exists (
      select 1 from public.projects
      where projects.id = ai_sessions.project_id
        and projects.user_id = auth.uid()
    )
  );


-- 2. AI Messages Table
create table if not exists public.ai_messages (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.ai_sessions(id) on delete cascade,
  role        text not null check (role in ('user', 'assistant', 'system')),
  content     text not null check (char_length(content) > 0),
  files_payload jsonb, -- array of file attachments/patches
  token_count integer default 0,
  created_at  timestamptz not null default now()
);

create index if not exists ai_messages_session_idx on public.ai_messages (session_id, created_at);
alter table public.ai_messages enable row level security;

create policy "Users can view messages in own projects"
  on public.ai_messages for select
  using (
    exists (
      select 1 from public.ai_sessions
      join public.projects on projects.id = ai_sessions.project_id
      where ai_sessions.id = ai_messages.session_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can insert messages in own projects"
  on public.ai_messages for insert
  with check (
    exists (
      select 1 from public.ai_sessions
      join public.projects on projects.id = ai_sessions.project_id
      where ai_sessions.id = ai_messages.session_id
        and projects.user_id = auth.uid()
    )
  );


-- 3. AI Plans Table
create table if not exists public.ai_plans (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.ai_sessions(id) on delete cascade,
  goal        text not null,
  status      text not null default 'planning' check (status in ('planning', 'executing', 'completed', 'failed', 'cancelled')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists ai_plans_session_idx on public.ai_plans (session_id);
alter table public.ai_plans enable row level security;

create policy "Users can view plans in own projects"
  on public.ai_plans for select
  using (
    exists (
      select 1 from public.ai_sessions
      join public.projects on projects.id = ai_sessions.project_id
      where ai_sessions.id = ai_plans.session_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can insert plans in own projects"
  on public.ai_plans for insert
  with check (
    exists (
      select 1 from public.ai_sessions
      join public.projects on projects.id = ai_sessions.project_id
      where ai_sessions.id = ai_plans.session_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can update plans in own projects"
  on public.ai_plans for update
  using (
    exists (
      select 1 from public.ai_sessions
      join public.projects on projects.id = ai_sessions.project_id
      where ai_sessions.id = ai_plans.session_id
        and projects.user_id = auth.uid()
    )
  );


-- 4. AI Tasks Table
create table if not exists public.ai_tasks (
  id            uuid primary key default gen_random_uuid(),
  plan_id       uuid not null references public.ai_plans(id) on delete cascade,
  title         text not null,
  description   text,
  status        text not null default 'pending' check (status in ('pending', 'running', 'completed', 'failed', 'cancelled')),
  files_to_edit text[] not null default '{}',
  progress      integer not null default 0,
  error_message text,
  order_index   integer not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists ai_tasks_plan_idx on public.ai_tasks (plan_id, order_index);
alter table public.ai_tasks enable row level security;

create policy "Users can view tasks in own projects"
  on public.ai_tasks for select
  using (
    exists (
      select 1 from public.ai_plans
      join public.ai_sessions on ai_sessions.id = ai_plans.session_id
      join public.projects on projects.id = ai_sessions.project_id
      where ai_plans.id = ai_tasks.plan_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can insert tasks in own projects"
  on public.ai_tasks for insert
  with check (
    exists (
      select 1 from public.ai_plans
      join public.ai_sessions on ai_sessions.id = ai_plans.session_id
      join public.projects on projects.id = ai_sessions.project_id
      where ai_plans.id = ai_tasks.plan_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can update tasks in own projects"
  on public.ai_tasks for update
  using (
    exists (
      select 1 from public.ai_plans
      join public.ai_sessions on ai_sessions.id = ai_plans.session_id
      join public.projects on projects.id = ai_sessions.project_id
      where ai_plans.id = ai_tasks.plan_id
        and projects.user_id = auth.uid()
    )
  );


-- 5. AI Generations Table
create table if not exists public.ai_generations (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  task_id       uuid references public.ai_tasks(id) on delete set null,
  type          text not null check (type in ('create', 'edit', 'delete')),
  file_path     text not null,
  before_content text,
  after_content text,
  status        text not null default 'draft' check (status in ('draft', 'applied', 'rejected')),
  created_at    timestamptz not null default now()
);

create index if not exists ai_generations_project_idx on public.ai_generations (project_id, created_at desc);
alter table public.ai_generations enable row level security;

create policy "Users can view generations in own projects"
  on public.ai_generations for select
  using (
    exists (
      select 1 from public.projects
      where projects.id = ai_generations.project_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can insert generations in own projects"
  on public.ai_generations for insert
  with check (
    exists (
      select 1 from public.projects
      where projects.id = ai_generations.project_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can update generations in own projects"
  on public.ai_generations for update
  using (
    exists (
      select 1 from public.projects
      where projects.id = ai_generations.project_id
        and projects.user_id = auth.uid()
    )
  );


-- 6. Project Memory Table
create table if not exists public.project_memory (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  key         text not null,
  value       text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (project_id, key)
);

create index if not exists project_memory_project_idx on public.project_memory (project_id);
alter table public.project_memory enable row level security;

create policy "Users can view memory in own projects"
  on public.project_memory for select
  using (
    exists (
      select 1 from public.projects
      where projects.id = project_memory.project_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can insert memory in own projects"
  on public.project_memory for insert
  with check (
    exists (
      select 1 from public.projects
      where projects.id = project_memory.project_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can update memory in own projects"
  on public.project_memory for update
  using (
    exists (
      select 1 from public.projects
      where projects.id = project_memory.project_id
        and projects.user_id = auth.uid()
    )
  );


-- 7. Execution Logs Table
create table if not exists public.execution_logs (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  task_id     uuid references public.ai_tasks(id) on delete set null,
  event_type  text not null,
  message     text not null,
  metadata    jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists execution_logs_project_idx on public.execution_logs (project_id, created_at desc);
alter table public.execution_logs enable row level security;

create policy "Users can view logs in own projects"
  on public.execution_logs for select
  using (
    exists (
      select 1 from public.projects
      where projects.id = execution_logs.project_id
        and projects.user_id = auth.uid()
    )
  );

create policy "Users can insert logs in own projects"
  on public.execution_logs for insert
  with check (
    exists (
      select 1 from public.projects
      where projects.id = execution_logs.project_id
        and projects.user_id = auth.uid()
    )
  );
