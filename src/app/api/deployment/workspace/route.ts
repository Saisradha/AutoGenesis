import { createClient } from "@/utils/supabase/server";

type Release = {
  uid?: string; id?: string; name: string; url?: string; readyState?: string; state?: string;
  inspectorUrl?: string; target?: string; created?: number; createdAt?: number;
};

function summarize(record: Release) {
  return {
    id: record.uid ?? record.id, status: record.readyState ?? record.state ?? "UNKNOWN",
    url: record.url ? `https://${record.url}` : null,
    logs: record.inspectorUrl?.startsWith("https://vercel.com/") ? record.inspectorUrl : null,
    environment: record.target || "preview", created: record.created ?? record.createdAt,
  };
}

async function workspaceDeployment(request: Request) {
  const projectId = new URL(request.url).searchParams.get("projectId");
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || user.is_anonymous) return Response.json({ error: "Sign in to deploy." }, { status: 401 });
  const { data: project } = await db.from("projects").select("id").eq("id", projectId).eq("user_id", user.id).maybeSingle();
  if (!project) return Response.json({ error: "Project unavailable." }, { status: 403 });
  const { data: credentials } = await db.from("user_credentials").select("vercel_token,vercel_team_id").eq("user_id", user.id).maybeSingle();
  const token = credentials?.vercel_token || process.env.VERCEL_TOKEN;
  if (!token) return Response.json({ error: "Connect Vercel in account integrations or configure VERCEL_TOKEN on the server." }, { status: 503 });
  const params = new URLSearchParams();
  const team = credentials?.vercel_team_id || process.env.VERCEL_TEAM_ID;
  if (team) params.set("teamId", team);
  const name = `autogenesis-${project.id}`;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  try {
    let response: Response;
    if (request.method === "POST") {
      const { environment, buildCommand, outputDirectory } = await request.json();
      if (!["production", "preview"].includes(environment) || typeof buildCommand !== "string" || typeof outputDirectory !== "string")
        return Response.json({ error: "Invalid deployment settings." }, { status: 400 });
      const { data, error, count } = await db.from("files").select("path,content", {count:"exact"}).eq("project_id", project.id);
      if (error || !data || data.length !== count) throw new Error("Could not read the complete saved project.");
      const files = data.filter(f => !/(^|[\\/])(\.\.?|\.env[^/]*|\.git|\.vercel|\.autogenesis|node_modules|\.next|\.npmrc|[^/]+\.(pem|key))([\\/]|$)/i.test(f.path))
        .map(f => ({ file: f.path, data: f.content, encoding: "utf-8" }));
      if (!files.length) return Response.json({error:"Save project files before deploying."}, {status:400});
      response = await fetch(`https://api.vercel.com/v13/deployments?${params}`, {
        method: "POST", headers, body: JSON.stringify({name, files, target: environment === "production" ? "production" : undefined,
          projectSettings: {buildCommand:buildCommand.trim() || undefined, outputDirectory:outputDirectory.trim() || undefined}}),
      });
    } else {
      params.set("app", name);
      params.set("limit", "15");
      response = await fetch(`https://api.vercel.com/v6/deployments?${params}`, {headers, cache:"no-store"});
    }
    const data = await response.json();
    if (!response.ok) return Response.json({error:data.error?.message || "Vercel request failed."}, {status:response.status});
    if (request.method === "POST") return Response.json({deployment:summarize(data)});
    return Response.json({deployments:(data.deployments as Release[]).filter(d => d.name === name).map(summarize)});
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Deployment service unavailable." }, { status: 502 });
  }
}

export const GET = workspaceDeployment;
export const POST = workspaceDeployment;
