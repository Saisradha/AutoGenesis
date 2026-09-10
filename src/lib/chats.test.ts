import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { listChats, addChat, clearChats } from "./chats";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatMessage } from "@/types/chat";

function createMockSupabase(overrides: Record<string, any> = {}) {
  const queryBuilder: any = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: [], error: null }),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    ...overrides,
  };

  const client = {
    from: vi.fn(() => queryBuilder),
  } as unknown as SupabaseClient;

  return { client, queryBuilder };
}

describe("chats lib", () => {
  let storage: Record<string, string> = {};

  beforeEach(() => {
    storage = {};
    const mockStorage = {
      getItem: vi.fn((key: string) => storage[key] ?? null),
      setItem: vi.fn((key: string, value: string) => {
        storage[key] = value;
      }),
      removeItem: vi.fn((key: string) => {
        delete storage[key];
      }),
      clear: vi.fn(() => {
        storage = {};
      }),
    };
    vi.stubGlobal("localStorage", mockStorage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches chat messages from Supabase", async () => {
    const mockMessages: ChatMessage[] = [
      { id: "1", project_id: "p1", role: "user", content: "hello", created_at: "2026-09-10T00:00:00Z" },
      { id: "2", project_id: "p1", role: "assistant", content: "hi there", created_at: "2026-09-10T00:01:00Z" },
    ];

    const { client, queryBuilder } = createMockSupabase();
    queryBuilder.order.mockResolvedValue({ data: mockMessages, error: null });

    const result = await listChats(client, "p1");

    expect(client.from).toHaveBeenCalledWith("chats");
    expect(queryBuilder.select).toHaveBeenCalledWith("*");
    expect(queryBuilder.eq).toHaveBeenCalledWith("project_id", "p1");
    expect(result).toEqual(mockMessages);
  });

  it("falls back to localStorage if Supabase query fails", async () => {
    const localMsgs: ChatMessage[] = [
      { id: "local-1", project_id: "p1", role: "user", content: "offline message", created_at: "2026-09-10T00:00:00Z" },
    ];
    storage["autogenesis_chats_p1"] = JSON.stringify(localMsgs);

    const { client, queryBuilder } = createMockSupabase();
    queryBuilder.order.mockResolvedValue({ data: null, error: new Error("Network error") });

    const result = await listChats(client, "p1");
    expect(result).toEqual(localMsgs);
  });

  it("adds chat to Supabase successfully", async () => {
    const inserted: ChatMessage = {
      id: "chat-remote-1",
      project_id: "p1",
      role: "user",
      content: "Generate a button",
      created_at: "2026-09-10T00:00:00Z",
    };

    const { client, queryBuilder } = createMockSupabase();
    queryBuilder.insert.mockReturnValue(queryBuilder);
    queryBuilder.select.mockReturnValue(queryBuilder);
    queryBuilder.single.mockResolvedValue({ data: inserted, error: null });

    const result = await addChat(client, "p1", "user", "Generate a button");

    expect(client.from).toHaveBeenCalledWith("chats");
    expect(queryBuilder.insert).toHaveBeenCalledWith({
      project_id: "p1",
      role: "user",
      content: "Generate a button",
    });
    expect(result).toEqual(inserted);
  });

  it("falls back to saving in localStorage if Supabase insert fails", async () => {
    const { client, queryBuilder } = createMockSupabase();
    queryBuilder.insert.mockReturnValue(queryBuilder);
    queryBuilder.select.mockReturnValue(queryBuilder);
    queryBuilder.single.mockResolvedValue({ data: null, error: new Error("Supabase insert error") });

    const result = await addChat(client, "p1", "assistant", "Sure, here is the button");

    expect(result.role).toBe("assistant");
    expect(result.content).toBe("Sure, here is the button");
    expect(result.id).toMatch(/^local-chat-/);

    const stored = JSON.parse(storage["autogenesis_chats_p1"] || "[]");
    expect(stored.length).toBe(1);
    expect(stored[0].content).toBe("Sure, here is the button");
  });

  it("clears chats from both Supabase and localStorage fallback", async () => {
    storage["autogenesis_chats_p1"] = JSON.stringify([{ id: "1", content: "test" }]);

    const { client, queryBuilder } = createMockSupabase();
    queryBuilder.eq.mockResolvedValue({ error: null });

    await clearChats(client, "p1");

    expect(client.from).toHaveBeenCalledWith("chats");
    expect(queryBuilder.delete).toHaveBeenCalled();
    expect(queryBuilder.eq).toHaveBeenCalledWith("project_id", "p1");
  });
});
