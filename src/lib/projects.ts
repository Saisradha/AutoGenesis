import type { SupabaseClient } from "@supabase/supabase-js";
import type { Project } from "@/types/project";

export interface NewProjectInput {
  name: string;
  framework: string;
  prompt: string;
}

export async function listProjects(
  supabase: SupabaseClient
): Promise<Project[]> {
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .order("updated_at", { ascending: false });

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
