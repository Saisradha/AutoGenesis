import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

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

    const body = await request.json();
    const { projectId, title, snippet, category, tags } = body;

    if (!projectId || !title || !snippet || !category) {
      return NextResponse.json(
        { error: "projectId, title, snippet, and category are required in request body" },
        { status: 400 }
      );
    }

    const response = await backendFetch("/api/company/learn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, title, snippet, category, tags }),
    });

    if (!response.ok) {
      const errorMsg = await response.text();
      return NextResponse.json(
        { error: errorMsg || "Failed to add shared learning template" },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error("API proxy /api/company/learn error:", error);
    return handleBackendError(error);
  }
}
