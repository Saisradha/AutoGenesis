-- Phase 15: Real SaaS Production Transformation Schema

-- 1. User Integration Credentials & User Profile Settings
CREATE TABLE IF NOT EXISTS public.user_credentials (
    user_id TEXT PRIMARY KEY,
    github_token TEXT,
    github_user JSONB DEFAULT '{}'::jsonb,
    vercel_token TEXT,
    vercel_team_id TEXT,
    preferences JSONB DEFAULT '{
        "theme": "dark",
        "defaultFramework": "Next.js",
        "autoDeploy": false,
        "autoPush": false,
        "aiModel": "google/gemini-2.0-flash-exp:free"
    }'::jsonb,
    avatar_url TEXT,
    full_name TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for user_credentials
ALTER TABLE public.user_credentials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own credentials"
    ON public.user_credentials
    FOR ALL
    USING (auth.uid()::text = user_id)
    WITH CHECK (auth.uid()::text = user_id);

-- 2. Persistent Multi-Agent Memory
CREATE TABLE IF NOT EXISTS public.agent_memories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT,
    project_id TEXT NOT NULL,
    agent_role TEXT NOT NULL, -- 'ceo' | 'pm' | 'architect' | 'frontend' | 'backend' | 'database' | 'ai' | 'qa' | 'security' | 'reviewer' | 'devops' | 'documentation'
    memory_type TEXT NOT NULL, -- 'coding_style' | 'mistake' | 'fix' | 'preference' | 'project_history'
    key TEXT NOT NULL,
    value JSONB NOT NULL,
    confidence_score FLOAT DEFAULT 1.0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_agent_memories_project ON public.agent_memories(project_id);
CREATE INDEX IF NOT EXISTS idx_agent_memories_role ON public.agent_memories(agent_role);
CREATE INDEX IF NOT EXISTS idx_agent_memories_user ON public.agent_memories(user_id);

ALTER TABLE public.agent_memories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read/write their agent memories"
    ON public.agent_memories
    FOR ALL
    USING (user_id IS NULL OR auth.uid()::text = user_id)
    WITH CHECK (user_id IS NULL OR auth.uid()::text = user_id);

-- 3. Live Agent Task Execution Graph
CREATE TABLE IF NOT EXISTS public.agent_task_graphs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id TEXT NOT NULL,
    role TEXT NOT NULL, -- 'ceo', 'pm', etc.
    title TEXT NOT NULL,
    description TEXT,
    dependencies TEXT[] DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed', 'skipped')),
    progress INT DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
    logs JSONB DEFAULT '[]'::jsonb,
    output JSONB DEFAULT '{}'::jsonb,
    error TEXT,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(project_id, role)
);

CREATE INDEX IF NOT EXISTS idx_agent_task_graphs_project ON public.agent_task_graphs(project_id);

ALTER TABLE public.agent_task_graphs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view task graph status"
    ON public.agent_task_graphs
    FOR ALL
    USING (true);
