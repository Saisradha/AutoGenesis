-- AutoGenesis Phase 16: Supabase Production Security Hardening Migration
-- Idempotent, least-privilege security remediation addressing all Supabase linter findings.

-- ============================================================================
-- 1. HARDEN CORE FUNCTION SEARCH PATHS & SECURITY DEFINER EXPOSURE
-- ============================================================================

-- 1.1 Fix mutable search_path on public.set_updated_at()
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  new.updated_at = now();
  RETURN new;
END;
$$;

-- 1.2 Fix mutable search_path on public.handle_new_user() and restrict execution privileges
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1), new.phone, 'User'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  );
  RETURN new;
END;
$$;

-- Revoke public / anonymous / authenticated execute on handle_new_user to prevent public RPC invocation
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO postgres;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;

-- Ensure trigger is active
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();


-- ============================================================================
-- 2. ENABLE RLS ON ALL PUBLIC APPLICATION TABLES
-- ============================================================================

ALTER TABLE IF EXISTS public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.usage_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.beta_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.user_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.team_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.agent_task_graphs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.agent_memories ENABLE ROW LEVEL SECURITY;

-- Ensure agent_logs table exists and has RLS enabled
CREATE TABLE IF NOT EXISTS public.agent_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id TEXT,
    user_id TEXT,
    role TEXT,
    message TEXT NOT NULL,
    level TEXT DEFAULT 'info',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.agent_logs ADD COLUMN IF NOT EXISTS project_id TEXT;
ALTER TABLE public.agent_logs ADD COLUMN IF NOT EXISTS user_id TEXT;
ALTER TABLE public.agent_logs ENABLE ROW LEVEL SECURITY;


-- ============================================================================
-- 3. USER CREDITS & BILLING RLS POLICIES (Least Privilege)
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own credits" ON public.user_credits;
CREATE POLICY "Users can view own credits"
  ON public.user_credits
  FOR SELECT
  TO authenticated
  USING (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can manage own credits" ON public.user_credits;
CREATE POLICY "Users can manage own credits"
  ON public.user_credits
  FOR ALL
  TO authenticated
  USING (auth.uid()::text = user_id)
  WITH CHECK (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can view own invoices" ON public.usage_invoices;
CREATE POLICY "Users can view own invoices"
  ON public.usage_invoices
  FOR SELECT
  TO authenticated
  USING (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can insert own invoices" ON public.usage_invoices;
CREATE POLICY "Users can insert own invoices"
  ON public.usage_invoices
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = user_id);


-- ============================================================================
-- 4. BETA FEEDBACK RLS POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own feedback" ON public.beta_feedback;
CREATE POLICY "Users can view own feedback"
  ON public.beta_feedback
  FOR SELECT
  TO authenticated
  USING (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can submit feedback" ON public.beta_feedback;
CREATE POLICY "Users can submit feedback"
  ON public.beta_feedback
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can update own open feedback" ON public.beta_feedback;
CREATE POLICY "Users can update own open feedback"
  ON public.beta_feedback
  FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = user_id AND status = 'open')
  WITH CHECK (auth.uid()::text = user_id);


-- ============================================================================
-- 5. PROJECT MEMBERS & RBAC RLS POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Project owners and members can view team members" ON public.project_members;
CREATE POLICY "Project owners and members can view team members"
  ON public.project_members
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id::text = project_members.project_id
        AND projects.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.project_members pm
      WHERE pm.project_id = project_members.project_id
        AND pm.user_id = auth.uid()::text
    )
  );

DROP POLICY IF EXISTS "Project owners and admins can manage team members" ON public.project_members;
CREATE POLICY "Project owners and admins can manage team members"
  ON public.project_members
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id::text = project_members.project_id
        AND projects.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.project_members pm
      WHERE pm.project_id = project_members.project_id
        AND pm.user_id = auth.uid()::text
        AND pm.role IN ('owner', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id::text = project_members.project_id
        AND projects.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.project_members pm
      WHERE pm.project_id = project_members.project_id
        AND pm.user_id = auth.uid()::text
        AND pm.role IN ('owner', 'admin')
    )
  );


-- ============================================================================
-- 6. TEAM INVITES RLS & SENSITIVE TOKEN PROTECTION
-- ============================================================================

-- Restrict raw table access to project owners and admins only (prevents token scraping)
DROP POLICY IF EXISTS "Project owners and admins can manage team invites" ON public.team_invites;
CREATE POLICY "Project owners and admins can manage team invites"
  ON public.team_invites
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id::text = team_invites.project_id
        AND projects.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.project_members pm
      WHERE pm.project_id = team_invites.project_id
        AND pm.user_id = auth.uid()::text
        AND pm.role IN ('owner', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id::text = team_invites.project_id
        AND projects.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.project_members pm
      WHERE pm.project_id = team_invites.project_id
        AND pm.user_id = auth.uid()::text
        AND pm.role IN ('owner', 'admin')
    )
  );

-- Secure RPC for invite verification without exposing token table
CREATE OR REPLACE FUNCTION public.verify_team_invite(lookup_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  invite_record RECORD;
  project_record RECORD;
BEGIN
  IF lookup_token IS NULL OR trim(lookup_token) = '' THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Invalid token provided');
  END IF;

  SELECT * INTO invite_record
  FROM public.team_invites
  WHERE token = lookup_token
    AND expires_at > now();

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Invitation expired or not found');
  END IF;

  SELECT id, name INTO project_record
  FROM public.projects
  WHERE id::text = invite_record.project_id;

  RETURN jsonb_build_object(
    'valid', true,
    'projectId', invite_record.project_id,
    'projectName', coalesce(project_record.name, 'AutoGenesis Project'),
    'email', invite_record.email,
    'role', invite_record.role,
    'expiresAt', invite_record.expires_at
  );
END;
$$;

-- Secure RPC for accepting an invite
CREATE OR REPLACE FUNCTION public.accept_team_invite(lookup_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  invite_record RECORD;
  current_user_id UUID;
  current_user_email TEXT;
BEGIN
  current_user_id := auth.uid();
  IF current_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Authentication required to accept invite');
  END IF;

  SELECT * INTO invite_record
  FROM public.team_invites
  WHERE token = lookup_token
    AND expires_at > now();

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invitation expired or not found');
  END IF;

  -- Add member record
  INSERT INTO public.project_members (project_id, user_id, email, role)
  VALUES (invite_record.project_id, current_user_id::text, invite_record.email, invite_record.role)
  ON CONFLICT (project_id, user_id)
  DO UPDATE SET role = EXCLUDED.role;

  -- Remove consumed invite
  DELETE FROM public.team_invites WHERE id = invite_record.id;

  RETURN jsonb_build_object('success', true, 'projectId', invite_record.project_id, 'role', invite_record.role);
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_team_invite(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_team_invite(TEXT) TO authenticated;


-- ============================================================================
-- 7. FEATURE FLAGS & ANNOUNCEMENTS RLS POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Feature flags are readable by all" ON public.feature_flags;
CREATE POLICY "Feature flags are readable by all"
  ON public.feature_flags
  FOR SELECT
  TO public
  USING (true);

DROP POLICY IF EXISTS "Active announcements are readable by all" ON public.announcements;
CREATE POLICY "Active announcements are readable by all"
  ON public.announcements
  FOR SELECT
  TO public
  USING (active = true);


-- ============================================================================
-- 8. AUDIT LOGS RLS POLICIES (Scoped & Append-Only)
-- ============================================================================

DROP POLICY IF EXISTS "Users can view relevant audit logs" ON public.audit_logs;
CREATE POLICY "Users can view relevant audit logs"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()::text
    OR (
      project_id IS NOT NULL
      AND (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.id::text = audit_logs.project_id
            AND projects.user_id = auth.uid()
        )
        OR EXISTS (
          SELECT 1 FROM public.project_members
          WHERE project_members.project_id = audit_logs.project_id
            AND project_members.user_id = auth.uid()::text
        )
      )
    )
  );

DROP POLICY IF EXISTS "Users can insert own audit logs" ON public.audit_logs;
CREATE POLICY "Users can insert own audit logs"
  ON public.audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()::text
    OR (
      user_id IS NULL
      AND EXISTS (
        SELECT 1 FROM public.projects
        WHERE projects.id::text = audit_logs.project_id
          AND projects.user_id = auth.uid()
      )
    )
  );


-- ============================================================================
-- 9. REMEDIATE OVERLY PERMISSIVE RLS (Agent Task Graphs & Agent Logs)
-- ============================================================================

-- Drop overly permissive USING (true) policy on agent_task_graphs
DROP POLICY IF EXISTS "Users can view task graph status" ON public.agent_task_graphs;
DROP POLICY IF EXISTS "Users can view task graph in own projects" ON public.agent_task_graphs;
DROP POLICY IF EXISTS "Users can manage task graph in own projects" ON public.agent_task_graphs;

CREATE POLICY "Users can view task graph in own projects"
  ON public.agent_task_graphs
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id::text = agent_task_graphs.project_id
        AND (
          projects.user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.project_members
            WHERE project_members.project_id = agent_task_graphs.project_id
              AND project_members.user_id = auth.uid()::text
          )
        )
    )
  );

CREATE POLICY "Users can manage task graph in own projects"
  ON public.agent_task_graphs
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id::text = agent_task_graphs.project_id
        AND projects.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_members.project_id = agent_task_graphs.project_id
        AND project_members.user_id = auth.uid()::text
        AND project_members.role IN ('owner', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id::text = agent_task_graphs.project_id
        AND projects.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_members.project_id = agent_task_graphs.project_id
        AND project_members.user_id = auth.uid()::text
        AND project_members.role IN ('owner', 'admin')
    )
  );

-- Remediate agent_logs policies (Drop "Allow public inserts" if present)
DROP POLICY IF EXISTS "Allow public inserts" ON public.agent_logs;
DROP POLICY IF EXISTS "Users can view agent logs in own projects" ON public.agent_logs;
DROP POLICY IF EXISTS "Users can insert agent logs in own projects" ON public.agent_logs;
DROP POLICY IF EXISTS "Users can view agent logs" ON public.agent_logs;
DROP POLICY IF EXISTS "Users can insert agent logs" ON public.agent_logs;

CREATE POLICY "Users can view agent logs in own projects"
  ON public.agent_logs
  FOR SELECT
  TO authenticated
  USING (
    (user_id IS NOT NULL AND auth.uid()::text = user_id)
    OR (
      project_id IS NOT NULL
      AND (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.id::text = agent_logs.project_id
            AND (
              projects.user_id = auth.uid()
              OR EXISTS (
                SELECT 1 FROM public.project_members
                WHERE project_members.project_id = agent_logs.project_id
                  AND project_members.user_id = auth.uid()::text
              )
            )
        )
      )
    )
  );

CREATE POLICY "Users can insert agent logs in own projects"
  ON public.agent_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (user_id IS NOT NULL AND auth.uid()::text = user_id)
    OR (
      project_id IS NOT NULL
      AND (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.id::text = agent_logs.project_id
            AND (
              projects.user_id = auth.uid()
              OR EXISTS (
                SELECT 1 FROM public.project_members
                WHERE project_members.project_id = agent_logs.project_id
                  AND project_members.user_id = auth.uid()::text
              )
            )
        )
      )
    )
  );


-- ============================================================================
-- 10. AGENT MEMORIES RLS POLICIES (Remediate user_id IS NULL loophole)
-- ============================================================================

DROP POLICY IF EXISTS "Users can read/write their agent memories" ON public.agent_memories;
DROP POLICY IF EXISTS "Users can manage agent memories in own projects" ON public.agent_memories;

CREATE POLICY "Users can manage agent memories in own projects"
  ON public.agent_memories
  FOR ALL
  TO authenticated
  USING (
    auth.uid()::text = user_id
    OR EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id::text = agent_memories.project_id
        AND (
          projects.user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.project_members
            WHERE project_members.project_id = agent_memories.project_id
              AND project_members.user_id = auth.uid()::text
          )
        )
    )
  )
  WITH CHECK (
    auth.uid()::text = user_id
    OR EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id::text = agent_memories.project_id
        AND (
          projects.user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.project_members
            WHERE project_members.project_id = agent_memories.project_id
              AND project_members.user_id = auth.uid()::text
          )
        )
    )
  );

