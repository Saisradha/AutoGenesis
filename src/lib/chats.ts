import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatMessage } from "@/types/chat";

export async function listChats(
  supabase: SupabaseClient,
  projectId: string
): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from("chats")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function addChat(
  supabase: SupabaseClient,
  projectId: string,
  role: ChatMessage["role"],
  content: string
): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from("chats")
    .insert({ project_id: projectId, role, content })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function clearChats(
  supabase: SupabaseClient,
  projectId: string
): Promise<void> {
  const { error } = await supabase
    .from("chats")
    .delete()
    .eq("project_id", projectId);
  if (error) throw error;
}
