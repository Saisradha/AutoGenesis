import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProjectFile, UnsavedFile } from "@/types/file";

function getFilesStorageKeys(projectId: string, userId?: string): string[] {
  if (userId) {
    return [`autogenesis_files_${userId}_${projectId}`, `autogenesis_files_${projectId}`];
  }
  return [`autogenesis_files_${projectId}`];
}

export async function listFiles(
  supabase: SupabaseClient,
  projectId: string,
  userId?: string
): Promise<ProjectFile[]> {
  try {
    const { data, error } = await supabase
      .from("files")
      .select("*")
      .eq("project_id", projectId)
      .order("path", { ascending: true });

    if (error) throw error;
    return data ?? [];
  } catch {
    if (typeof localStorage !== "undefined") {
      try {
        const keys = getFilesStorageKeys(projectId, userId);
        for (const key of keys) {
          const stored = localStorage.getItem(key);
          if (stored) return JSON.parse(stored);
        }
      } catch {}
    }
    return [];
  }
}

export async function getFile(
  supabase: SupabaseClient,
  projectId: string,
  path: string,
  userId?: string
): Promise<ProjectFile | null> {
  try {
    const { data, error } = await supabase
      .from("files")
      .select("*")
      .eq("project_id", projectId)
      .eq("path", path)
      .maybeSingle();

    if (error) throw error;
    return data;
  } catch {
    if (typeof localStorage !== "undefined") {
      try {
        const keys = getFilesStorageKeys(projectId, userId);
        for (const key of keys) {
          const stored: ProjectFile[] = JSON.parse(localStorage.getItem(key) || "[]");
          const found = stored.find((f) => f.path === path);
          if (found) return found;
        }
      } catch {}
    }
    return null;
  }
}

export async function upsertFile(
  supabase: SupabaseClient,
  projectId: string,
  path: string,
  content: string,
  language?: string,
  userId?: string
): Promise<ProjectFile> {
  const localFile: ProjectFile = {
    id: `local-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    project_id: projectId,
    path,
    content,
    language: language || getLanguageFromPath(path),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await supabase
      .from("files")
      .upsert(
        {
          project_id: projectId,
          path,
          content,
          language: localFile.language,
        },
        { onConflict: "project_id,path" }
      )
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch {
    if (typeof localStorage !== "undefined") {
      try {
        const key = userId ? `autogenesis_files_${userId}_${projectId}` : `autogenesis_files_${projectId}`;
        const existing: ProjectFile[] = JSON.parse(localStorage.getItem(key) || "[]");
        const idx = existing.findIndex((f) => f.path === path);
        if (idx >= 0) {
          existing[idx] = { ...existing[idx], content, language: localFile.language, updated_at: localFile.updated_at };
        } else {
          existing.push(localFile);
        }
        localStorage.setItem(key, JSON.stringify(existing));
      } catch {}
    }
    return localFile;
  }
}

export async function batchUpsertFiles(
  supabase: SupabaseClient,
  projectId: string,
  files: UnsavedFile[],
  userId?: string
): Promise<ProjectFile[]> {
  const records: ProjectFile[] = files.map((f, i) => ({
    id: `local-${Date.now()}-${i}`,
    project_id: projectId,
    path: f.path,
    content: f.content,
    language: f.language || getLanguageFromPath(f.path),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }));

  try {
    const { data, error } = await supabase
      .from("files")
      .upsert(
        records.map((r) => ({
          project_id: r.project_id,
          path: r.path,
          content: r.content,
          language: r.language,
        })),
        { onConflict: "project_id,path" }
      )
      .select();

    if (error) throw error;
    return data ?? [];
  } catch {
    if (typeof localStorage !== "undefined") {
      try {
        const key = userId ? `autogenesis_files_${userId}_${projectId}` : `autogenesis_files_${projectId}`;
        const existing: ProjectFile[] = JSON.parse(localStorage.getItem(key) || "[]");
        const map = new Map<string, ProjectFile>();
        existing.forEach((f) => map.set(f.path, f));
        records.forEach((f) => {
          const old = map.get(f.path);
          map.set(f.path, { ...f, id: old?.id || f.id });
        });
        const updated = Array.from(map.values());
        localStorage.setItem(key, JSON.stringify(updated));
        return updated;
      } catch {}
    }
    return records;
  }
}

function editLocalFiles(projectId: string, userId: string, change: (files: ProjectFile[]) => ProjectFile[]) {
  const key = getFilesStorageKeys(projectId, userId).find(key => localStorage.getItem(key) !== null);
  if (!key) throw new Error("Project files are unavailable in this browser.");
  localStorage.setItem(key, JSON.stringify(change(JSON.parse(localStorage.getItem(key)!))));
}

export async function deleteFile(supabase: SupabaseClient, fileId: string, projectId?: string, userId?: string): Promise<void> {
  if (fileId.startsWith("local-") && projectId && userId) {
    editLocalFiles(projectId, userId, files => files.filter(f => f.id !== fileId));
    return;
  }
  let query = supabase.from("files").delete().eq("id", fileId);
  if (projectId) query = query.eq("project_id", projectId);
  const { error } = await query.select("id").single();
  if (error) throw error;
}

export async function renameProjectFiles(supabase: SupabaseClient, projectId: string, userId: string,
  moves: {file: ProjectFile; path: string}[]) {
  const paths = new Map(moves.map(move => [move.file.id, move.path]));
  const renamed = (file: ProjectFile) => {
    const path = paths.get(file.id);
    return path ? { ...file, path, language: getLanguageFromPath(path) } : file;
  };
  if (moves.every(m => m.file.id.startsWith("local-"))) {
    editLocalFiles(projectId, userId, files => files.map(renamed));
    return;
  }
  if (moves.some(m => m.file.id.startsWith("local-") || m.file.project_id !== projectId))
    throw new Error("Synchronize these files before renaming the folder.");
  const { error } = await supabase.from("files").upsert(moves.map(({file}) => renamed(file)), { onConflict:"id" });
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
  sourceFile: ProjectFile,
  userId?: string
): Promise<ProjectFile> {
  const ext = sourceFile.path.lastIndexOf(".");
  const newPath =
    ext > 0
      ? `${sourceFile.path.slice(0, ext)} (copy)${sourceFile.path.slice(ext)}`
      : `${sourceFile.path} (copy)`;
  return upsertFile(supabase, projectId, newPath, sourceFile.content, sourceFile.language || undefined, userId);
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
