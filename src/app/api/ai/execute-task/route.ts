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

    const { projectId, task } = await request.json();
    if (!projectId || !task) {
      return NextResponse.json({ error: "projectId and task are required" }, { status: 400 });
    }

    const response = await backendFetch("/api/ai/execute-task", {
      method: "POST",
      body: { projectId, task },
    });

    if (!response.ok) {
      const errorMsg = await response.text();
      return NextResponse.json({ error: errorMsg }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error("API proxy /api/ai/execute-task error:", error);
    return handleBackendError(error);
  }
}
