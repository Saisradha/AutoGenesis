import { NextResponse } from "next/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { prompt, prdContent, projectId } = body;

    if (!prompt || !prdContent) {
      return NextResponse.json(
        { error: "Prompt and prdContent are required" },
        { status: 400 }
      );
    }

    const response = await backendFetch("/api/plan/implementation-plan", {
      method: "POST",
      body: { prompt, prdContent, projectId },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      if (errorData && typeof errorData === "object") {
        return NextResponse.json(errorData, { status: response.status });
      }
      const errorMsg = await response.text().catch(() => "Implementation plan generation failed at backend");
      return NextResponse.json(
        { success: false, error: errorMsg },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error("API proxy /api/plan/implementation-plan error:", error);
    return handleBackendError(error);
  }
}
