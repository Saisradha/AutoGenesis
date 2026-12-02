import { createClient } from "@/utils/supabase/server";

export async function POST(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || user.is_anonymous) return Response.json({ error: "Sign in to send feedback." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  if (!title || title.length > 200 || !description || description.length > 5000 ||
      !["general", "ux", "bug", "feature"].includes(body?.type) ||
      !Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) {
    return Response.json({ error: "Check the subject, details, category and rating." }, { status: 400 });
  }
  if (body.projectId !== undefined) {
    const { data: project, error } = await db.from("projects").select("id")
      .eq("id", body.projectId).eq("user_id", user.id).maybeSingle();
    if (error || !project) return Response.json({ error: "Project unavailable." }, { status: 403 });
  }
  const { error } = await db.from("beta_feedback").insert({
    user_id: user.id, project_id: body.projectId ?? null, type: body.type, rating: body.rating, title, description,
  });
  if (error) return Response.json({ error: "Feedback could not be saved. Your draft is still here." }, { status: 503 });
  return Response.json({ saved: true }, { status: 201 });
}
