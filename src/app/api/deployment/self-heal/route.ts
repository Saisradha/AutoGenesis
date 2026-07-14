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

    const { projectId, errorLog, affectedFiles = [], provider = "docker" } = await request.json();
    if (!projectId || !errorLog) {
      return NextResponse.json({ error: "projectId and errorLog are required" }, { status: 400 });
    }

    const response = await backendFetch("/api/deployment/self-heal", {
      method: "POST",
      body: { projectId, errorLog, affectedFiles, provider },
    });

    if (!response.ok) {
      const errorMsg = await response.text();
      return NextResponse.json({ error: errorMsg }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error("API proxy /api/deployment/self-heal error:", error);
    return handleBackendError(error);
  }
}
