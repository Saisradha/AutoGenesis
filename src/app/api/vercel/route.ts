import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { POST as deployWorkspace } from "../deployment/workspace/route";
import { adapters } from "../../../../backend/services/deployment/adapters/index";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "projects";
  const deploymentId = searchParams.get("deploymentId");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: creds } = await supabase
    .from("user_credentials")
    .select("vercel_token, vercel_team_id")
    .eq("user_id", user.id)
    .single();

  const token = creds?.vercel_token;
  if (!token) return NextResponse.json({ error: "Connect Vercel to manage deployments." }, { status: 409 });
  const teamId = creds?.vercel_team_id;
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
  if (!user || user.is_anonymous) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: creds } = await supabase
    .from("user_credentials")
    .select("vercel_token, vercel_team_id")
    .eq("user_id", user.id)
    .single();

  const token = creds?.vercel_token;
  if (!token) return NextResponse.json({ error: "Connect Vercel to manage deployments." }, { status: 409 });
  const teamId = creds?.vercel_team_id;
  const vercelAdapter = adapters.vercel as any;

  try {
    const body = await request.json();
    const { action, projectId, name, gitRepo, framework, deploymentId, environment } = body;

    if (action === "create_project") {
      const project = await vercelAdapter.createProject(name, gitRepo, framework, token, teamId);
      return NextResponse.json({ project });
    }

    if (action === "deploy" && projectId) {
      const url = new URL("/api/deployment/workspace", request.url);
      url.searchParams.set("projectId", projectId);
      return deployWorkspace(new Request(url, { method: "POST", body: JSON.stringify({
        environment: environment || "production", buildCommand: "", outputDirectory: "",
      }) }));
    }

    if (action === "rollback" && projectId && deploymentId) {
      return NextResponse.json({ error: "Use the connected Vercel project dashboard to roll back a deployment." }, { status: 501 });
    }

    return NextResponse.json({ error: "Invalid POST action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
