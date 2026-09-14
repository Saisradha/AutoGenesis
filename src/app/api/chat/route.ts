import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";
import { runAutonomousOrchestration } from "@/lib/autonomousOrchestrator";

export async function POST(request: Request) {
  try {
    // 1. Authenticate user (support local anonymous mode)
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

    // 2. Parse request body
    const body = await request.json();
    const { messages, currentFiles } = body;

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json(
        { error: "Messages array is required" },
        { status: 400 }
      );
    }

    // 3. Try Express backend chat completions
    let response: Response | null = null;
    try {
      response = await backendFetch("/api/chat", {
        method: "POST",
        body: { messages, currentFiles },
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
      currentFiles || [],
      "software-engineer"
    );

    const updatedFiles = (currentFiles || []).map((cf: any) => {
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
