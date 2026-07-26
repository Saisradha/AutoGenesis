import type { Project } from "@/types/project";
import Link from "next/link";
import { Folder } from "lucide-react";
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
  const fetchedProject = await getProject(supabase, id).catch(() => null);

  const project: Project = fetchedProject || {
    id,
    user_id: "anonymous",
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
