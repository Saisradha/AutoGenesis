import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

export async function POST(request: Request) {
  try {
    // 1. Authenticate user (support local / guest mode)
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

    // 2. Parse request body
    const body = await request.json();
    const { projectId, files } = body;

    if (!projectId) {
      return NextResponse.json(
        { error: "projectId is required" },
        { status: 400 }
      );
    }

    // 3. Attempt Express backend call if running
    let response: Response | null = null;
    try {
      response = await backendFetch("/api/git/status", {
        method: "POST",
        body: { projectId, files },
      });
    } catch {
      // Backend offline or running in cloud serverless mode
    }

    if (response && response.ok) {
      const data = await response.json();
      return NextResponse.json(data);
    }

    // 4. Cloud serverless fallback (clean virtual repo state)
    return NextResponse.json({
      isRepo: true,
      branch: "main",
      hasRemote: false,
      clean: true,
      staged: [],
      unstaged: [],
      untracked: [],
      syncStatus: "synced",
      cloudMode: true,
    });
  } catch (error: unknown) {
    console.error("API proxy /api/git/status error:", error);
    return handleBackendError(error);
  }
}
