export type ProjectStatus = "planning" | "generating" | "completed" | "failed";

export interface Project {
  id: string;
  user_id: string;
  name: string;
  framework: string;
  prompt: string | null;
  description: string | null;
  status: ProjectStatus;
  is_starred: boolean;
  is_archived: boolean;
  deployed_url: string | null;
  last_generated_at: string | null;
  last_opened_at: string;
  tags: string[];
  template_id: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}