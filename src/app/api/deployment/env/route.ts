import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { projectId, action, key, value, isSecret = true, scope = "project" } = body;
    if (!projectId || !action) {
      return NextResponse.json({ error: "projectId and action are required" }, { status: 400 });
    }

    const response = await backendFetch("/api/deployment/env", {
      method: "POST",
      body: { projectId, action, key, value, isSecret, scope },
    });

    if (!response.ok) {
      const errorMsg = await response.text();
      return NextResponse.json({ error: errorMsg }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error("API proxy /api/deployment/env error:", error);
    return handleBackendError(error);
  }
}
