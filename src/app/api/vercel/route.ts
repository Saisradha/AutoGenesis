import { createClient } from "@/utils/supabase/server";
import { POST as deployWorkspace } from "../deployment/workspace/route";

type Project = { id: string; name: string; framework?: string | null; createdAt?: number };
type LogEvent = { created: number; text?: string; payload?: { text?: string } };

function summarizeProject({ id, name, framework, createdAt }: Project) {
  return { id, name, framework, createdAt };
}

async function manageVercel(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || user.is_anonymous) return Response.json({ error: "Sign in to manage deployments." }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const post = request.method === "POST";
  const input = post ? await request.json().catch(() => null) : null;
  const action = post ? input?.action : params.get("action") || "projects";
  if (action === "deploy" && typeof input?.projectId === "string") {
    const url = new URL("/api/deployment/workspace", request.url);
    url.searchParams.set("projectId", input.projectId);
    return deployWorkspace(new Request(url, { method: "POST", signal: request.signal, body: JSON.stringify({
      environment: input.environment || "production", buildCommand: "", outputDirectory: "",
    }) }));
  }
  if (post && action === "rollback") {
    return Response.json({ error: "Use the connected Vercel project dashboard to roll back a deployment." }, { status: 501 });
  }

  let path: string;
  let payload;
  if (!post && action === "projects") {
    path = "/v10/projects";
  } else if (!post && action === "logs") {
    const id = params.get("deploymentId") || "";
    if (!/^[A-Za-z0-9_-]+$/.test(id)) return Response.json({ error: "Select a deployment." }, { status: 400 });
    path = "/v3/deployments/" + id + "/events";
  } else if (post && action === "create_project" && typeof input.name === "string" && input.name.trim()) {
    path = "/v11/projects";
    payload = { name: input.name.trim(), framework: input.framework || "nextjs",
      gitRepository: input.gitRepo ? { type: "github", repo: input.gitRepo } : undefined };
  } else {
    return Response.json({ error: "Invalid Vercel request." }, { status: 400 });
  }

  const { data, error } = await db.from("user_credentials").select("vercel_token,vercel_team_id")
    .eq("user_id", user.id).maybeSingle();
  if (error) return Response.json({ error: "Could not load your Vercel connection." }, { status: 503 });
  if (!data?.vercel_token) return Response.json({ error: "Connect Vercel to manage deployments." }, { status: 409 });
  const url = new URL(path, "https://api.vercel.com");
  if (data.vercel_team_id) url.searchParams.set("teamId", data.vercel_team_id);
  if (action === "logs") url.searchParams.set("follow", "0");
  try {
    const response = await fetch(url, { method: request.method, redirect: "error", cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(15000)]),
      headers: { Authorization: "Bearer " + data.vercel_token, "Content-Type": "application/json" },
      body: payload ? JSON.stringify(payload) : undefined });
    if (!response.ok) {
      const message = response.status === 401 ? "Reconnect your Vercel account." :
        response.status === 403 ? "Your Vercel account does not have access." :
        response.status === 429 ? "Vercel is rate limiting requests. Try again later." : "Vercel declined this request.";
      return Response.json({ error: message }, { status: response.status });
    }
    const result = await response.json();
    const headers = { "Cache-Control": "private, no-store" };
    if (action === "projects") return Response.json({ projects: result.projects.map(summarizeProject) }, { headers });
    if (action === "logs") return Response.json({ logs: result.map((event: LogEvent) =>
      "[" + new Date(event.created).toISOString() + "] " + (event.text || event.payload?.text || "")) }, { headers });
    return Response.json({ project: summarizeProject(result) }, { headers });
  } catch {
    return Response.json({ error: "Could not retrieve a response from Vercel." }, { status: 502 });
  }
}

export const GET = manageVercel;
export const POST = manageVercel;
