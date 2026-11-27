import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

export async function POST(request: Request) {
  try {
    // Authenticate before forwarding workspace data.
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

    if (!user || user.is_anonymous) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }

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

    const response = await backendFetch("/api/git/sync", {
      method: "POST",
      body: { projectId, files, remoteUrl, commitMessage },
    });
    return new Response(response.body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("content-type") || "application/json", "Cache-Control": "no-store" },
    });
  } catch (error: unknown) {
    console.error("API proxy /api/git/sync error:", error);
    return handleBackendError(error);
  }
}
