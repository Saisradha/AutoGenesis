-- AutoGenesis: files table
-- Stores generated project files with content
-- Run in Supabase SQL Editor after 0001_projects.sql

create table if not exists public.files (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  path        text not null check (char_length(path) between 1 and 500),
  content     text not null default '',
  language    text check (char_length(language) <= 50),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique(project_id, path)
);

create index if not exists files_project_id_idx on public.files (project_id);

-- Reuse the set_updated_at() trigger function from 0001
drop trigger if exists files_set_updated_at on public.files;
create trigger files_set_updated_at
  before update on public.files
  for each row
  execute function public.set_updated_at();

-- Row Level Security
alter table public.files enable row level security;

drop policy if exists "Users can view files in own projects" on public.files;
create policy "Users can view files in own projects"
  on public.files for select
  using (
    exists (
      select 1 from public.projects
      where projects.id = files.project_id
        and projects.user_id = auth.uid()
    )
  );

drop policy if exists "Users can insert files in own projects" on public.files;
create policy "Users can insert files in own projects"
  on public.files for insert
  with check (
    exists (
      select 1 from public.projects
      where projects.id = files.project_id
        and projects.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update files in own projects" on public.files;
create policy "Users can update files in own projects"
  on public.files for update
  using (
    exists (
      select 1 from public.projects
      where projects.id = files.project_id
        and projects.user_id = auth.uid()
    )
  );

drop policy if exists "Users can delete files in own projects" on public.files;
create policy "Users can delete files in own projects"
  on public.files for delete
  using (
    exists (
      select 1 from public.projects
      where projects.id = files.project_id
        and projects.user_id = auth.uid()
    )
  );
