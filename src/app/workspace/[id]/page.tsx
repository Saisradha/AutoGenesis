import type { Project } from "@/types/project";
import { notFound, redirect } from "next/navigation";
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
  const isLocalProject = /^(local|demo)-[a-z0-9-]+$/i.test(id);
  if (!user && !(isGuest && isLocalProject)) {
    redirect(`/login?next=/workspace/${encodeURIComponent(id)}`);
  }

  if (!isLocalProject) {
    const project = await getProject(supabase, id);
    if (!user || !project || project.user_id !== user.id) notFound();
    return <LiveWorkspace project={project} />;
  }

  const currentUserId = user?.id || (isGuest ? "guest-dev-user" : "unauthenticated");

  const project: Project = {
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
