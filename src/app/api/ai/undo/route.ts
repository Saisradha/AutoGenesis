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

    const { projectId, taskId, remoteUrl } = await request.json();
    if (!projectId || !taskId) {
      return NextResponse.json({ error: "projectId and taskId are required" }, { status: 400 });
    }

    // 1. Fetch snapshot from Supabase ai_task_history
    const { data: task, error: dbError } = await supabase
      .from("ai_task_history")
      .select("*")
      .eq("id", taskId)
      .single();

    if (dbError || !task) {
      return NextResponse.json({ error: dbError?.message || "Task not found" }, { status: 404 });
    }

    if (task.status === "undone") {
      return NextResponse.json({ error: "Task has already been undone" }, { status: 400 });
    }

    const snapshot = task.snapshot;
    if (!Array.isArray(snapshot)) {
      return NextResponse.json({ error: "No snapshot available for this task" }, { status: 400 });
    }

    // 2. Call Express undo endpoint
    const response = await fetch(`${BACKEND_URL}/api/ai/undo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, snapshot, commitHash: task.commit_hash, remoteUrl }),
    });

    if (!response.ok) {
      const errorMsg = await response.text();
      return NextResponse.json({ error: errorMsg }, { status: response.status });
    }

    const resData = await response.json();

    // 3. Roll back files inside Supabase files table
    for (const entry of snapshot) {
      if (entry.content === null) {
        // File did not exist before — delete it
        await supabase
          .from("files")
          .delete()
          .eq("project_id", projectId)
          .eq("path", entry.path);
      } else {
        // File did exist before — restore previous content
        await supabase
          .from("files")
          .upsert(
            {
              project_id: projectId,
              path: entry.path,
              content: entry.content,
              language: getLanguageFromPath(entry.path),
            },
            { onConflict: "project_id,path" }
          );
      }
    }

    // 4. Update task history status in DB to 'undone'
    await supabase
      .from("ai_task_history")
      .update({
        status: "undone",
        updated_at: new Date().toISOString(),
      })
      .eq("id", taskId);

    return NextResponse.json({ success: true, ...resData });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
