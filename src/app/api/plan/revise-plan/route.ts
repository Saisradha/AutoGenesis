import { NextResponse } from "next/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { originalPlan, prdContent, prompt, issues, assumptions, projectId } = body;

    if (!originalPlan || !prdContent || !prompt) {
      return NextResponse.json(
        { error: "originalPlan, prdContent, and prompt are required" },
        { status: 400 }
      );
    }

    const response = await backendFetch("/api/plan/revise-plan", {
      method: "POST",
      body: { originalPlan, prdContent, prompt, issues, assumptions, projectId },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      if (errorData && typeof errorData === "object") {
        return NextResponse.json(errorData, { status: response.status });
      }
      const errorMsg = await response.text().catch(() => "Plan revision failed at backend");
      return NextResponse.json(
        { success: false, error: errorMsg },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error("API proxy /api/plan/revise-plan error:", error);
    return handleBackendError(error);
  }
}
