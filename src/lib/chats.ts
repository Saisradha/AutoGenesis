import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatMessage } from "@/types/chat";

function getChatStorageKeys(projectId: string, userId?: string): string[] {
  if (userId) {
    return [`autogenesis_chats_${userId}_${projectId}`, `autogenesis_chats_${projectId}`];
  }
  return [`autogenesis_chats_${projectId}`];
}

export async function listChats(
  supabase: SupabaseClient,
  projectId: string,
  userId?: string
): Promise<ChatMessage[]> {
  try {
    const { data, error } = await supabase
      .from("chats")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: true });

    if (error) throw error;
    return data ?? [];
  } catch {
    if (typeof localStorage !== "undefined") {
      try {
        const keys = getChatStorageKeys(projectId, userId);
        for (const key of keys) {
          const stored = localStorage.getItem(key);
          if (stored) return JSON.parse(stored);
        }
      } catch {}
    }
    return [];
  }
}

export async function addChat(
  supabase: SupabaseClient,
  projectId: string,
  role: ChatMessage["role"],
  content: string,
  userId?: string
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
  } catch {
    if (typeof localStorage !== "undefined") {
      try {
        const key = userId ? `autogenesis_chats_${userId}_${projectId}` : `autogenesis_chats_${projectId}`;
        const existing: ChatMessage[] = JSON.parse(localStorage.getItem(key) || "[]");
        localStorage.setItem(key, JSON.stringify([...existing, localMsg]));
      } catch {}
    }
    return localMsg;
  }
}

export async function clearChats(
  supabase: SupabaseClient,
  projectId: string,
  userId?: string
): Promise<void> {
  try {
    const { error } = await supabase
      .from("chats")
      .delete()
      .eq("project_id", projectId);
    if (error) throw error;
  } catch {
    if (typeof localStorage !== "undefined") {
      try {
        if (userId) {
          localStorage.removeItem(`autogenesis_chats_${userId}_${projectId}`);
        }
        localStorage.removeItem(`autogenesis_chats_${projectId}`);
      } catch {}
    }
  }
}

