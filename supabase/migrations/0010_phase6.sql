-- AutoGenesis Phase 6: Autonomous AI Software Engineer
-- Extend tables for project memory and terminal command execution logs

-- 1. Add memory column to projects
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS memory jsonb NOT null DEFAULT '{}'::jsonb;

-- 2. Add columns to ai_task_history
ALTER TABLE public.ai_task_history
  ADD COLUMN IF NOT EXISTS agent_mode text,
  ADD COLUMN IF NOT EXISTS terminal_commands jsonb NOT null DEFAULT '[]'::jsonb;
