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
    const { projectId, approvalId } = body;

    if (!projectId || !approvalId) {
      return NextResponse.json(
        { error: "projectId and approvalId are required" },
        { status: 400 }
      );
    }

    // 3. Fetch from Express backend
    const response = await backendFetch("/api/company/approve", {
      method: "POST",
      body: { projectId, approvalId },
    });

    if (!response.ok) {
      const errorMsg = await response.text();
      return NextResponse.json(
        { error: errorMsg || "Failed to approve task" },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error("API proxy /api/company/approve error:", error);
    return handleBackendError(error);
  }
}
