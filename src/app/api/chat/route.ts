import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";
import { runAutonomousOrchestration } from "@/lib/autonomousOrchestrator";

export async function POST(request: Request) {
  try {
    // 1. Authenticate user safely (support local anonymous mode)
    let supabase: any = null;
    let user: any = null;
    try {
      supabase = await createClient();
      const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
      user = data?.user || null;
    } catch (e) {
      console.warn("Supabase client unavailable in chat:", e);
    }

    // 2. Parse request body
    const body = await request.json();
    const { messages, currentFiles, projectId, conversationId } = body;

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json(
        { error: "Messages array is required" },
        { status: 400 }
      );
    }

    // 2b. Project ownership and isolation validation safely
    if (projectId && user && supabase && !projectId.startsWith("local-") && !projectId.startsWith("demo-")) {
      try {
        const { data: project } = await supabase
          .from("projects")
          .select("id, user_id")
          .eq("id", projectId)
          .maybeSingle();
        if (project && project.user_id && project.user_id !== user.id) {
          return NextResponse.json(
            { error: "Forbidden: You do not have access to this project." },
            { status: 403 }
          );
        }
      } catch {}
    }

    // Retrieve active project files if not supplied directly in the request
    let activeFiles = currentFiles || [];
    if (projectId && activeFiles.length === 0 && supabase) {
      try {
        const { data: dbFiles } = await supabase
          .from("files")
          .select("path, content")
          .eq("project_id", projectId);
        if (dbFiles && Array.isArray(dbFiles)) {
          activeFiles = dbFiles;
        }
      } catch {}
    }

    // 3. Try Express backend chat completions
    let response: Response | null = null;
    try {
      response = await backendFetch("/api/chat", {
        method: "POST",
        body: { messages, currentFiles: activeFiles, projectId, conversationId },
      });
    } catch (fetchErr) {
      console.warn("Backend chat unavailable, engaging autonomous cloud editor:", fetchErr);
    }

    if (response && response.ok) {
      const data = await response.json();
      return NextResponse.json(data);
    }

    // 4. Standalone Cloud Fallback (OpenRouter API or Autonomous Synthesizer)
    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "modify code";
    const promptText = typeof lastUserMsg === "string" ? lastUserMsg : JSON.stringify(lastUserMsg);

    const result = await runAutonomousOrchestration(
      promptText,
      activeFiles,
      "software-engineer"
    );

    const updatedFiles = activeFiles.map((cf: any) => {
      const mod = result.files.find((rf) => rf.path === cf.path);
      return mod ? { ...cf, content: mod.content } : cf;
    });

    result.files.forEach((rf) => {
      if (!updatedFiles.some((uf: any) => uf.path === rf.path)) {
        updatedFiles.push({ path: rf.path, content: rf.content });
      }
    });

    return NextResponse.json({
      message: result.explanation || "Code updated successfully.",
      files: updatedFiles,
    });
  } catch (error: unknown) {
    console.error("API proxy /api/chat error:", error);
    return handleBackendError(error);
  }
}
