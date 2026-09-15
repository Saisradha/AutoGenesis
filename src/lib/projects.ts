import type { SupabaseClient } from "@supabase/supabase-js";
import type { Project } from "@/types/project";

export interface NewProjectInput {
  name: string;
  framework: string;
  prompt: string;
  tags?: string[];
  template_id?: string;
}

export interface ListProjectsOptions {
  showArchived?: boolean;
  showDeleted?: boolean;
  includeArchived?: boolean;
  userId?: string;
}

export async function listProjects(
  supabase: SupabaseClient,
  options?: ListProjectsOptions
): Promise<Project[]> {
  let query = supabase.from("projects").select("*");

  if (options?.userId) {
    query = query.eq("user_id", options.userId);
  }

  if (!options?.showDeleted) {
    query = query.is("deleted_at", null);
  }

  if (!options?.includeArchived) {
    if (options?.showArchived) {
      query = query.eq("is_archived", true);
    } else {
      query = query.eq("is_archived", false);
    }
  }

  const { data, error } = await query.order("last_opened_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function getProject(
  supabase: SupabaseClient,
  id: string
): Promise<Project | null> {
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function createProject(
  supabase: SupabaseClient,
  userId: string,
  input: NewProjectInput
): Promise<Project> {
  const { data, error } = await supabase
    .from("projects")
    .insert({
      user_id: userId,
      name: input.name.trim(),
      framework: input.framework,
      prompt: input.prompt.trim() || null,
      status: "planning",
      tags: input.tags || [],
      template_id: input.template_id || null,
      last_opened_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateProjectStatus(
  supabase: SupabaseClient,
  id: string,
  status: Project["status"]
): Promise<void> {
  const { error } = await supabase
    .from("projects")
    .update({ status })
    .eq("id", id);

  if (error) throw error;
}

export async function deleteProject(
  supabase: SupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) throw error;
}

export async function renameProject(
  supabase: SupabaseClient,
  id: string,
  name: string
): Promise<void> {
  const { error } = await supabase
    .from("projects")
    .update({ name: name.trim() })
    .eq("id", id);
  if (error) throw error;
}

export async function starProject(
  supabase: SupabaseClient,
  id: string,
  starred: boolean
): Promise<void> {
  const { error } = await supabase
    .from("projects")
    .update({ is_starred: starred })
    .eq("id", id);
  if (error) throw error;
}

export async function archiveProject(
  supabase: SupabaseClient,
  id: string,
  archived: boolean
): Promise<void> {
  const { error } = await supabase
    .from("projects")
    .update({ is_archived: archived })
    .eq("id", id);
  if (error) throw error;
}

export async function duplicateProject(
  supabase: SupabaseClient,
  userId: string,
  sourceId: string
): Promise<Project> {
  // Get the source project
  const source = await getProject(supabase, sourceId);
  if (!source) throw new Error("Source project not found");

  // Create a copy
  const { data: newProject, error } = await supabase
    .from("projects")
    .insert({
      user_id: userId,
      name: `${source.name} (Copy)`,
      framework: source.framework,
      prompt: source.prompt,
      description: source.description,
      status: source.status === "generating" ? "planning" : source.status,
    })
    .select()
    .single();

  if (error) throw error;

  // Copy files from source project
  const { data: sourceFiles } = await supabase
    .from("files")
    .select("path, content, language")
    .eq("project_id", sourceId);

  if (sourceFiles && sourceFiles.length > 0) {
    const newFiles = sourceFiles.map((f: { path: string; content: string; language: string | null }) => ({
      project_id: newProject.id,
      path: f.path,
      content: f.content,
      language: f.language,
    }));

    await supabase.from("files").insert(newFiles);
  }

  return newProject;
}

export async function updateProjectDescription(
  supabase: SupabaseClient,
  id: string,
  description: string
): Promise<void> {
  const { error } = await supabase
    .from("projects")
    .update({ description })
    .eq("id", id);
  if (error) throw error;
}

export async function setDeployedUrl(
  supabase: SupabaseClient,
  id: string,
  url: string
): Promise<void> {
  const { error } = await supabase
    .from("projects")
    .update({ deployed_url: url })
    .eq("id", id);
  if (error) throw error;
}

export async function touchProject(
  supabase: SupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase
    .from("projects")
    .update({ last_opened_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function softDeleteProject(
  supabase: SupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase
    .from("projects")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function restoreProject(
  supabase: SupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase
    .from("projects")
    .update({ deleted_at: null })
    .eq("id", id);
  if (error) throw error;
}

export async function updateProjectTags(
  supabase: SupabaseClient,
  id: string,
  tags: string[]
): Promise<void> {
  const { error } = await supabase
    .from("projects")
    .update({ tags })
    .eq("id", id);
  if (error) throw error;
}

export interface BuildHistoryItem {
  id: string;
  project_id: string;
  event: "generate" | "build" | "deploy" | "error";
  status: "running" | "completed" | "failed";
  metadata: Record<string, any>;
  created_at: string;
  projects?: {
    name: string;
  } | null;
}

export async function listBuildHistory(
  supabase: SupabaseClient,
  limit = 5
): Promise<BuildHistoryItem[]> {
  const { data, error } = await supabase
    .from("build_history")
    .select(`
      id,
      project_id,
      event,
      status,
      metadata,
      created_at,
      projects:project_id (
        name
      )
    `)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  
  // Cast since Supabase's auto-generated types may not know relation names
  return (data as any) ?? [];
}

