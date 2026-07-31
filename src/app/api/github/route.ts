import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import githubService from "../../../../backend/services/githubService";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "repos";
  const owner = searchParams.get("owner");
  const repo = searchParams.get("repo");
  const pathStr = searchParams.get("path") || "";
  const branch = searchParams.get("branch") || "main";

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Fetch token from user_credentials
  const { data: creds } = await supabase
    .from("user_credentials")
    .select("github_token")
    .eq("user_id", user.id)
    .single();

  const token = creds?.github_token || process.env.GITHUB_TOKEN;

  try {
    if (action === "repos") {
      const repos = await githubService.getUserRepositories(token);
      return NextResponse.json({ repos });
    }

    if (action === "profile") {
      const profile = await githubService.getUserProfile(token);
      return NextResponse.json({ profile });
    }

    if (action === "contents" && owner && repo) {
      const contents = await githubService.listRepoContents(owner, repo, pathStr, branch, token);
      return NextResponse.json({ contents });
    }

    if (action === "read" && owner && repo && pathStr) {
      const content = await githubService.readRepoFile(owner, repo, pathStr, branch, token);
      return NextResponse.json({ content });
    }

    return NextResponse.json({ error: "Invalid action or parameters" }, { status: 400 });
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
    .select("github_token")
    .eq("user_id", user.id)
    .single();

  const token = creds?.github_token || process.env.GITHUB_TOKEN;

  try {
    const body = await request.json();
    const { action, name, description, isPrivate, cloneUrl, projectId, owner, repo, branchName, fromBranch, title, prBody, headBranch, baseBranch } = body;

    if (action === "create_repo") {
      const repoData = await githubService.createRepository(name, description, isPrivate, token);
      return NextResponse.json({ repo: repoData });
    }

    if (action === "clone") {
      const result = githubService.cloneRepository(cloneUrl, projectId, token);
      return NextResponse.json(result);
    }

    if (action === "create_branch" && owner && repo && branchName) {
      const result = await githubService.createBranch(owner, repo, branchName, fromBranch || "main", token);
      return NextResponse.json({ branch: result });
    }

    if (action === "create_pr" && owner && repo && title && headBranch) {
      const pr = await githubService.createPullRequest(owner, repo, title, prBody, headBranch, baseBranch || "main", token);
      return NextResponse.json({ pr });
    }

    return NextResponse.json({ error: "Invalid POST action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
