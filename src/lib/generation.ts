import type { UnsavedFile } from "@/types/file";

export interface GenerationEvent {
  type: "status" | "token" | "complete" | "error";
  stage?: string;
  message?: string;
  content?: string;
  files?: UnsavedFile[];
  steps?: string[];
  projectName?: string;
  description?: string;
  model?: string;
}

/**
 * Generate a project by calling the Next.js API route.
 * Returns an async iterator of generation events.
 */
export async function* generateProject(
  prompt: string,
  framework?: string
): AsyncGenerator<GenerationEvent> {
  const response = await fetch("http://127.0.0.1:5000/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, framework }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: "Generation failed" }));
    yield { type: "error", message: errorData.error || `Server returned ${response.status}` };
    return;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    yield { type: "error", message: "No response body" };
    return;
  }

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6).trim();
      if (data === "[DONE]") return;

      try {
        const event = JSON.parse(data) as GenerationEvent;
        yield event;
      } catch {
        // Skip malformed lines
      }
    }
  }
}

/**
 * Send a chat message to the Next.js API route and get file changes back.
 */
export async function chatWithAI(
  messages: Array<{ role: string; content: unknown }>,
  currentFiles: UnsavedFile[]
): Promise<{ message: string; files: UnsavedFile[] }> {
  const response = await fetch("http://127.0.0.1:5000/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, currentFiles }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: "Chat failed" }));
    throw new Error(errorData.error || `Server returned ${response.status}`);
  }

  return response.json();
}
