export interface ProjectFile {
  id: string;
  project_id: string;
  path: string;
  content: string;
  language: string | null;
  created_at: string;
  updated_at: string;
}

/** A file that hasn't been saved to the database yet */
export interface UnsavedFile {
  path: string;
  content: string;
  language?: string;
}
