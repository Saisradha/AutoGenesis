import { NextResponse } from "next/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { prompt, framework, projectId } = body;

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    const response = await backendFetch("/api/plan/prd", {
      method: "POST",
      body: { prompt, framework, projectId },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      if (errorData && typeof errorData === "object") {
        return NextResponse.json(errorData, { status: response.status });
      }
      const errorMsg = await response.text().catch(() => "PRD generation failed at backend");
      return NextResponse.json(
        { success: false, error: errorMsg },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error("API proxy /api/plan/prd error:", error);
    return handleBackendError(error);
  }
}
