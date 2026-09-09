import { NextResponse } from "next/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { originalPrd, prompt, issues, assumptions, framework, projectId } = body;

    if (!originalPrd || !prompt) {
      return NextResponse.json(
        { error: "originalPrd and prompt are required" },
        { status: 400 }
      );
    }

    const response = await backendFetch("/api/plan/revise-prd", {
      method: "POST",
      body: { originalPrd, prompt, issues, assumptions, framework, projectId },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      if (errorData && typeof errorData === "object") {
        return NextResponse.json(errorData, { status: response.status });
      }
      const errorMsg = await response.text().catch(() => "PRD revision failed at backend");
      return NextResponse.json(
        { success: false, error: errorMsg },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error("API proxy /api/plan/revise-prd error:", error);
    return handleBackendError(error);
  }
}
