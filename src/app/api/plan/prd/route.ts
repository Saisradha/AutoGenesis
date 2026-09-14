import { NextResponse } from "next/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";
import { generateAutonomousPRD } from "@/lib/autonomousFallback";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { prompt, framework, projectId } = body;

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    let response: Response | null = null;
    try {
      response = await backendFetch("/api/plan/prd", {
        method: "POST",
        body: { prompt, framework, projectId },
      });
    } catch (fetchErr) {
      console.warn("Backend fetch failed for PRD, using autonomous PRD generator:", fetchErr);
      const prd = generateAutonomousPRD(prompt, framework);
      return NextResponse.json({ success: true, prd });
    }

    if (!response || !response.ok) {
      console.warn("Backend PRD returned non-ok, using autonomous PRD generator");
      const prd = generateAutonomousPRD(prompt, framework);
      return NextResponse.json({ success: true, prd });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error("API proxy /api/plan/prd error:", error);
    return handleBackendError(error);
  }
}
