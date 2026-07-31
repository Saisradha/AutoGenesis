import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { adapters } from "../../../../backend/services/deployment/adapters/index";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "projects";
  const deploymentId = searchParams.get("deploymentId");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: creds } = await supabase
    .from("user_credentials")
    .select("vercel_token, vercel_team_id")
    .eq("user_id", user.id)
    .single();

  const token = creds?.vercel_token || process.env.VERCEL_TOKEN;
  const teamId = creds?.vercel_team_id || process.env.VERCEL_TEAM_ID;
  const vercelAdapter = adapters.vercel as any;

  try {
    if (action === "projects") {
      const projects = await vercelAdapter.listProjects(token, teamId);
      return NextResponse.json({ projects });
    }

    if (action === "logs" && deploymentId) {
      const logs = await vercelAdapter.getDeploymentLogs(deploymentId, token, teamId);
      return NextResponse.json({ logs });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: creds } = await supabase
    .from("user_credentials")
    .select("vercel_token, vercel_team_id")
    .eq("user_id", user.id)
    .single();

  const token = creds?.vercel_token || process.env.VERCEL_TOKEN;
  const teamId = creds?.vercel_team_id || process.env.VERCEL_TEAM_ID;
  const vercelAdapter = adapters.vercel as any;

  try {
    const body = await request.json();
    const { action, projectId, name, gitRepo, framework, deploymentId, environment } = body;

    if (action === "create_project") {
      const project = await vercelAdapter.createProject(name, gitRepo, framework, token, teamId);
      return NextResponse.json({ project });
    }

    if (action === "deploy" && projectId) {
      const result = await vercelAdapter.deploy(projectId, environment || "production");
      return NextResponse.json(result);
    }

    if (action === "rollback" && projectId && deploymentId) {
      const result = await vercelAdapter.rollback(projectId, deploymentId, token, teamId);
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Invalid POST action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
