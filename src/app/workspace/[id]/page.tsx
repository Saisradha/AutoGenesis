import type { Project } from "@/types/project";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { getProject } from "@/lib/projects";
import LiveWorkspace from "@/components/LiveWorkspace";

export const metadata = {
  title: "Workspace | AutoGenesis AI",
};

export default async function ProjectWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  // Validate server-side session
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

  const cookieStore = await cookies();
  const isGuest = cookieStore.get("autogenesis_guest_session")?.value === "true";

  // If unauthenticated and not guest, redirect to login
  if (!user && !isGuest) {
    redirect(`/login?next=/workspace/${encodeURIComponent(id)}`);
  }

  const fetchedProject = await getProject(supabase, id).catch(() => null);

  // If project exists in database, verify the authenticated user is the owner
  if (fetchedProject) {
    if (user && fetchedProject.user_id !== user.id && !isGuest) {
      redirect("/dashboard?error=unauthorized_project_access");
    }
  }

  const currentUserId = user?.id || (isGuest ? "guest-dev-user" : "unauthenticated");

  const project: Project = fetchedProject || {
    id,
    user_id: currentUserId,
    name: "Project Workspace",
    framework: "HTML/CSS/JS",
    prompt: "Local workspace project",
    description: "Local workspace project",
    status: "completed",
    is_starred: false,
    is_archived: false,
    deployed_url: null,
    last_generated_at: new Date().toISOString(),
    last_opened_at: new Date().toISOString(),
    tags: ["Local"],
    template_id: null,
    deleted_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return <LiveWorkspace project={project} />;
}
