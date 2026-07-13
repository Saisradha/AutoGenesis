import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

export async function POST(request: Request) {
  try {
    // 1. Authenticate user
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Parse request body
    const body = await request.json();
    const { projectId, files, remoteUrl, commitMessage } = body;

    if (!projectId) {
      return NextResponse.json(
        { error: "projectId is required" },
        { status: 400 }
      );
    }
    if (!files || !Array.isArray(files)) {
      return NextResponse.json(
        { error: "files array is required" },
        { status: 400 }
      );
    }

    // 3. Call Express backend
    const response = await backendFetch("/api/git/sync", {
      method: "POST",
      body: { projectId, files, remoteUrl, commitMessage },
    });

    if (!response.ok) {
      const errorMsg = await response.text();
      return NextResponse.json(
        { error: errorMsg || "Git sync failed at backend" },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error("API proxy /api/git/sync error:", error);
    return handleBackendError(error);
  }
}
