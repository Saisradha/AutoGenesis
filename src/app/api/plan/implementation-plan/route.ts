import { NextResponse } from "next/server";
import { backendFetch, handleBackendError } from "@/utils/backendFetch";
import { generateAutonomousImplementationPlan } from "@/lib/autonomousFallback";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { prompt, prdContent, projectId, framework } = body;

    if (!prompt || !prdContent) {
      return NextResponse.json(
        { error: "Prompt and prdContent are required" },
        { status: 400 }
      );
    }

    let response: Response | null = null;
    try {
      response = await backendFetch("/api/plan/implementation-plan", {
        method: "POST",
        body: { prompt, prdContent, projectId },
      });
    } catch (fetchErr) {
      console.warn("Backend fetch failed for plan, using autonomous plan generator:", fetchErr);
      const plan = generateAutonomousImplementationPlan(prompt, prdContent, framework);
      return NextResponse.json({ success: true, plan });
    }

    if (!response || !response.ok) {
      console.warn("Backend plan returned non-ok, using autonomous plan generator");
      const plan = generateAutonomousImplementationPlan(prompt, prdContent, framework);
      return NextResponse.json({ success: true, plan });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error("API proxy /api/plan/implementation-plan error:", error);
    return handleBackendError(error);
  }
}
