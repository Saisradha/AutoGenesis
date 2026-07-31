import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import aiMemory from "../../../../backend/ai/memory";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get("projectId");

  if (!projectId) {
    return NextResponse.json({ error: "projectId is required" }, { status: 400 });
  }

  try {
    const memories = await aiMemory.getSupabaseMemories(projectId);
    return NextResponse.json({ memories });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  try {
    const body = await request.json();
    const { projectId, agentRole, memoryType, key, value } = body;

    if (!projectId || !agentRole || !key) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    await aiMemory.saveSupabaseMemory(projectId, agentRole, memoryType || "preference", key, value, (user?.id || null) as any);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
