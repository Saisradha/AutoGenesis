import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

describe("Phase 16 — Supabase Security Hardening & Authorization Rules", () => {
  const migrationPath = path.resolve(process.cwd(), "supabase/migrations/0013_security_hardening.sql");
  const migrationSql = fs.readFileSync(migrationPath, "utf-8");

  describe("1. Row Level Security Enforcement", () => {
    const requiredRlsTables = [
      "audit_logs",
      "usage_invoices",
      "beta_feedback",
      "user_credits",
      "project_members",
      "team_invites",
      "feature_flags",
      "announcements",
      "agent_task_graphs",
      "agent_logs"
    ];

    it.each(requiredRlsTables)("enforces RLS on public.%s", (tableName) => {
      const regex = new RegExp(`ALTER TABLE (?:IF EXISTS )?public\\.${tableName} ENABLE ROW LEVEL SECURITY;`, "i");
      expect(migrationSql).toMatch(regex);
    });
  });

  describe("2. Function Search Path & SECURITY DEFINER Lockdown", () => {
    it("sets explicit search_path on set_updated_at", () => {
      expect(migrationSql).toMatch(/CREATE OR REPLACE FUNCTION public\.set_updated_at\(\)/i);
      expect(migrationSql).toMatch(/SET search_path = public, pg_temp/i);
    });

    it("sets explicit search_path on handle_new_user", () => {
      expect(migrationSql).toMatch(/CREATE OR REPLACE FUNCTION public\.handle_new_user\(\)/i);
      expect(migrationSql).toMatch(/SET search_path = public, auth, pg_temp/i);
    });

    it("revokes public RPC execution on handle_new_user", () => {
      expect(migrationSql).toMatch(/REVOKE ALL ON FUNCTION public\.handle_new_user\(\) FROM PUBLIC;/i);
      expect(migrationSql).toMatch(/REVOKE EXECUTE ON FUNCTION public\.handle_new_user\(\) FROM anon;/i);
      expect(migrationSql).toMatch(/REVOKE EXECUTE ON FUNCTION public\.handle_new_user\(\) FROM authenticated;/i);
    });
  });

  describe("3. Sensitive Column & Team Invite Protection", () => {
    it("restricts team_invites access to project owners and admins", () => {
      expect(migrationSql).toMatch(/CREATE POLICY "Project owners and admins can manage team invites"/i);
      expect(migrationSql).toMatch(/ON public\.team_invites/i);
    });

    it("provides secure verify_team_invite and accept_team_invite RPCs", () => {
      expect(migrationSql).toMatch(/CREATE OR REPLACE FUNCTION public\.verify_team_invite/i);
      expect(migrationSql).toMatch(/CREATE OR REPLACE FUNCTION public\.accept_team_invite/i);
      expect(migrationSql).toMatch(/GRANT EXECUTE ON FUNCTION public\.verify_team_invite\(TEXT\) TO anon, authenticated;/i);
      expect(migrationSql).toMatch(/GRANT EXECUTE ON FUNCTION public\.accept_team_invite\(TEXT\) TO authenticated;/i);
    });
  });

  describe("4. Overly Permissive Policy Remediation", () => {
    it("drops permissive USING (true) policy from agent_task_graphs", () => {
      expect(migrationSql).toMatch(/DROP POLICY IF EXISTS "Users can view task graph status" ON public\.agent_task_graphs;/i);
      expect(migrationSql).toMatch(/CREATE POLICY "Users can view task graph in own projects"[\s\S]*?ON public\.agent_task_graphs/i);
    });

    it("drops public insert policy on agent_logs and restricts to authenticated context", () => {
      expect(migrationSql).toMatch(/DROP POLICY IF EXISTS "Allow public inserts" ON public\.agent_logs;/i);
      expect(migrationSql).toMatch(/CREATE POLICY "Authenticated users can insert agent logs"[\s\S]*?ON public\.agent_logs/i);
    });
  });

  describe("5. Role & Authorization Invariant Simulator", () => {
    interface ProjectContext {
      id: string;
      ownerId: string;
      members: { userId: string; role: "owner" | "admin" | "member" | "viewer" }[];
    }

    const testProject: ProjectContext = {
      id: "proj-100",
      ownerId: "user-owner",
      members: [
        { userId: "user-admin", role: "admin" },
        { userId: "user-member", role: "member" },
        { userId: "user-viewer", role: "viewer" }
      ]
    };

    function canManageTeamInvites(userId: string | null, project: ProjectContext): boolean {
      if (!userId) return false;
      if (userId === project.ownerId) return true;
      const membership = project.members.find((m) => m.userId === userId);
      return membership?.role === "owner" || membership?.role === "admin";
    }

    function canViewTaskGraph(userId: string | null, project: ProjectContext): boolean {
      if (!userId) return false;
      if (userId === project.ownerId) return true;
      return project.members.some((m) => m.userId === userId);
    }

    function canModifyFeatureFlags(userId: string | null, isServiceRole: boolean): boolean {
      return isServiceRole;
    }

    it("blocks anonymous users from viewing task graph or managing team invites", () => {
      expect(canViewTaskGraph(null, testProject)).toBe(false);
      expect(canManageTeamInvites(null, testProject)).toBe(false);
      expect(canModifyFeatureFlags(null, false)).toBe(false);
    });

    it("allows project members to view task graph but blocks non-admins from managing invites", () => {
      expect(canViewTaskGraph("user-member", testProject)).toBe(true);
      expect(canManageTeamInvites("user-member", testProject)).toBe(false);
      expect(canViewTaskGraph("user-viewer", testProject)).toBe(true);
      expect(canManageTeamInvites("user-viewer", testProject)).toBe(false);
    });

    it("allows project owner and admin to manage team invites", () => {
      expect(canManageTeamInvites("user-owner", testProject)).toBe(true);
      expect(canManageTeamInvites("user-admin", testProject)).toBe(true);
    });

    it("blocks unrelated authenticated users from accessing project data", () => {
      expect(canViewTaskGraph("unrelated-user", testProject)).toBe(false);
      expect(canManageTeamInvites("unrelated-user", testProject)).toBe(false);
    });

    it("restricts feature flag modifications strictly to service role", () => {
      expect(canModifyFeatureFlags("user-owner", false)).toBe(false);
      expect(canModifyFeatureFlags(null, true)).toBe(true);
    });
  });
});
