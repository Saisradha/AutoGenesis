import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://127.0.0.1:5000";

function getLanguageFromPath(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "js":
    case "jsx":
      return "javascript";
    case "ts":
    case "tsx":
      return "typescript";
    case "html":
      return "html";
    case "css":
      return "css";
    case "json":
      return "json";
    case "md":
      return "markdown";
    default:
      return "plaintext";
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { projectId, taskId, changes, commitMessage, remoteUrl } = await request.json();
    if (!projectId || !Array.isArray(changes)) {
      return NextResponse.json({ error: "projectId and changes are required" }, { status: 400 });
    }

    // 1. Call Express to apply changes on local disk and run git commit
    const response = await fetch(`${BACKEND_URL}/api/ai/apply-changes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, changes, commitMessage, remoteUrl }),
    });

    if (!response.ok) {
      const errorMsg = await response.text();
      return NextResponse.json({ error: errorMsg }, { status: response.status });
    }

    const resData = await response.json();

    if (resData.success === false && resData.error === "validation_failed") {
      return NextResponse.json(resData);
    }

    // 2. Persist to Supabase Virtual Filesystem (files table)
    for (const change of changes) {
      if (change.action === "delete") {
        await supabase
          .from("files")
          .delete()
          .eq("project_id", projectId)
          .eq("path", change.path);
      } else {
        await supabase
          .from("files")
          .upsert(
            {
              project_id: projectId,
              path: change.path,
              content: change.afterContent || "",
              language: getLanguageFromPath(change.path),
            },
            { onConflict: "project_id,path" }
          );
      }
    }

    // 3. Update the task history status in Supabase
    if (taskId) {
      const gitCommitHash = resData.committed ? "git_commit_placeholder" : null; // Git SHA will be set or parsed
      await supabase
        .from("ai_task_history")
        .update({
          status: "completed",
          commit_hash: gitCommitHash,
          updated_at: new Date().toISOString(),
        })
        .eq("id", taskId);
    }

    return NextResponse.json({ success: true, ...resData });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
