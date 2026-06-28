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
  const project = await getProject(supabase, id).catch(() => null);

  if (!project) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-4 text-center px-6"
        style={{ background: "#020e08" }}>
        <Folder className="w-10 h-10 text-white/20" />
        <h1 className="text-2xl font-bold text-white">Project not found</h1>
        <p className="text-white/40 max-w-sm">
          This project doesn&apos;t exist, or you don&apos;t have access to it.
        </p>
        <Link href="/dashboard" className="btn-aurora-primary px-5 py-2.5 rounded-xl font-semibold mt-2">
          Back to dashboard
        </Link>
      </main>
    );
  }

  return <LiveWorkspace project={project} />;
}
