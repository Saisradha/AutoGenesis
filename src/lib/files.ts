import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProjectFile, UnsavedFile } from "@/types/file";

export async function listFiles(
  supabase: SupabaseClient,
  projectId: string
): Promise<ProjectFile[]> {
  const { data, error } = await supabase
    .from("files")
    .select("*")
    .eq("project_id", projectId)
    .order("path", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function getFile(
  supabase: SupabaseClient,
  projectId: string,
  path: string
): Promise<ProjectFile | null> {
  const { data, error } = await supabase
    .from("files")
    .select("*")
    .eq("project_id", projectId)
    .eq("path", path)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function upsertFile(
  supabase: SupabaseClient,
  projectId: string,
  path: string,
  content: string,
  language?: string
): Promise<ProjectFile> {
  const { data, error } = await supabase
    .from("files")
    .upsert(
      {
        project_id: projectId,
        path,
        content,
        language: language || getLanguageFromPath(path),
      },
      { onConflict: "project_id,path" }
    )
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function batchUpsertFiles(
  supabase: SupabaseClient,
  projectId: string,
  files: UnsavedFile[]
): Promise<ProjectFile[]> {
  const records = files.map((f) => ({
    project_id: projectId,
    path: f.path,
    content: f.content,
    language: f.language || getLanguageFromPath(f.path),
  }));

  const { data, error } = await supabase
    .from("files")
    .upsert(records, { onConflict: "project_id,path" })
    .select();

  if (error) throw error;
  return data ?? [];
}

export async function deleteFile(
  supabase: SupabaseClient,
  fileId: string
): Promise<void> {
  const { error } = await supabase.from("files").delete().eq("id", fileId);
  if (error) throw error;
}

export async function renameFile(
  supabase: SupabaseClient,
  fileId: string,
  newPath: string
): Promise<void> {
  const { error } = await supabase
    .from("files")
    .update({ path: newPath, language: getLanguageFromPath(newPath) })
    .eq("id", fileId);
  if (error) throw error;
}

export async function deleteAllProjectFiles(
  supabase: SupabaseClient,
  projectId: string
): Promise<void> {
  const { error } = await supabase
    .from("files")
    .delete()
    .eq("project_id", projectId);
  if (error) throw error;
}

export async function duplicateFile(
  supabase: SupabaseClient,
  projectId: string,
  sourceFile: ProjectFile
): Promise<ProjectFile> {
  const ext = sourceFile.path.lastIndexOf(".");
  const newPath =
    ext > 0
      ? `${sourceFile.path.slice(0, ext)} (copy)${sourceFile.path.slice(ext)}`
      : `${sourceFile.path} (copy)`;
  return upsertFile(supabase, projectId, newPath, sourceFile.content, sourceFile.language || undefined);
}

export async function moveFile(
  supabase: SupabaseClient,
  fileId: string,
  newPath: string
): Promise<void> {
  const { error } = await supabase
    .from("files")
    .update({ path: newPath, language: getLanguageFromPath(newPath) })
    .eq("id", fileId);
  if (error) throw error;
}

export function getLanguageFromPath(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase();
  const map: Record<string, string> = {
    ts: "typescript",
    tsx: "typescriptreact",
    js: "javascript",
    jsx: "javascriptreact",
    css: "css",
    scss: "css",
    html: "html",
    json: "json",
    md: "markdown",
    svg: "xml",
    xml: "xml",
    yaml: "yaml",
    yml: "yaml",
    py: "python",
    java: "java",
    go: "go",
    php: "php",
    sql: "sql",
    env: "plaintext",
    txt: "plaintext",
    gitignore: "plaintext",
  };
  return map[ext ?? ""] || "plaintext";
}
