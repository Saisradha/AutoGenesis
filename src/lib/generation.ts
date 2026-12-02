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
  generationId?: string;
  promptHash?: string;
}

/**
 * Generate a project by calling the Next.js API proxy route.
 * Returns an async iterator of generation events.
 *
 * NOTE: Always call the Next.js proxy (/api/generate) — never the backend
 * directly — so auth, CORS, and environment variables are handled server-side.
 */
export async function* generateProject(
  prompt: string,
  framework?: string,
  options?: {
    planning?: { prd: string; plan: string };
    projectId?: string;
    userId?: string;
    generationId?: string;
    promptHash?: string;
    signal?: AbortSignal;
  }
): AsyncGenerator<GenerationEvent> {
  let response: Response;
  try {
    response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      signal: options?.signal,
      body: JSON.stringify({
        prompt,
        planning: options?.planning,
        framework,
        projectId: options?.projectId,
        userId: options?.userId,
        generationId: options?.generationId,
        promptHash: options?.promptHash,
      }),
    });
  } catch (err) {
    yield {
      type: "error",
      message:
        err instanceof Error
          ? `Network error: ${err.message}`
          : "Failed to connect to the generation service.",
    };
    return;
  }

  if (!response.ok) {
    const errorData = await response
      .json()
      .catch(() => ({ error: "Generation failed" }));
    yield {
      type: "error",
      message: errorData.error || `Server returned ${response.status}`,
    };
    return;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    yield { type: "error", message: "No response body from server." };
    return;
  }

  const decoder = new TextDecoder();
  let buffer = "";

  try {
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
          // Skip malformed SSE lines
        }
      }
    }
  } catch (err) {
    yield {
      type: "error",
      message:
        err instanceof Error
          ? `Stream interrupted: ${err.message}`
          : "Stream closed unexpectedly.",
    };
  } finally {
    reader.releaseLock();
  }
}

/**
 * Send a chat message to the Next.js API proxy and get file changes back.
 *
 * NOTE: Always call the Next.js proxy (/api/chat) — never the backend
 * directly — so auth, CORS, and environment variables are handled server-side.
 */
export async function chatWithAI(
  messages: Array<{ role: string; content: unknown }>,
  currentFiles: UnsavedFile[]
): Promise<{ message: string; files: UnsavedFile[] }> {
  let response: Response;
  try {
    response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, currentFiles }),
    });
  } catch (err) {
    throw new Error(
      err instanceof Error
        ? `Network error: ${err.message}`
        : "Failed to connect to the chat service."
    );
  }

  if (!response.ok) {
    const errorData = await response
      .json()
      .catch(() => ({ error: "Chat failed" }));
    throw new Error(
      errorData.error || `Server returned ${response.status}`
    );
  }

  return response.json();
}
