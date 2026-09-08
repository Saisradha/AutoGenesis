import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatMessage } from "@/types/chat";

export async function listChats(
  supabase: SupabaseClient,
  projectId: string
): Promise<ChatMessage[]> {
  try {
    const { data, error } = await supabase
      .from("chats")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: true });

    if (error) throw error;
    return data ?? [];
  } catch (err) {
    if (typeof localStorage !== "undefined") {
      try {
        const stored = localStorage.getItem(`autogenesis_chats_${projectId}`);
        if (stored) return JSON.parse(stored);
      } catch {}
    }
    return [];
  }
}

export async function addChat(
  supabase: SupabaseClient,
  projectId: string,
  role: ChatMessage["role"],
  content: string
): Promise<ChatMessage> {
  const localMsg: ChatMessage = {
    id: `local-chat-${Date.now()}`,
    project_id: projectId,
    role,
    content,
    created_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await supabase
      .from("chats")
      .insert({ project_id: projectId, role, content })
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    if (typeof localStorage !== "undefined") {
      try {
        const key = `autogenesis_chats_${projectId}`;
        const existing: ChatMessage[] = JSON.parse(localStorage.getItem(key) || "[]");
        localStorage.setItem(key, JSON.stringify([...existing, localMsg]));
      } catch {}
    }
    return localMsg;
  }
}

export async function clearChats(
  supabase: SupabaseClient,
  projectId: string
): Promise<void> {
  try {
    const { error } = await supabase
      .from("chats")
      .delete()
      .eq("project_id", projectId);
    if (error) throw error;
  } catch (err) {
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.removeItem(`autogenesis_chats_${projectId}`);
      } catch {}
    }
  }
}
