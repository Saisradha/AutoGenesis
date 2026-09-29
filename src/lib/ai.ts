import type { PlanInfo, MemoryItem } from "@/components/workspace/AIChat";

// Re-export original interfaces for compatibility
export interface ExecutionResultFile {
  path: string;
  content: string;
  action: "create" | "edit" | "delete";
  diff: Array<{ type: "added" | "removed" | "unchanged"; content: string }>;
  stats?: {
    linesAdded: number;
    linesRemoved: number;
    linesUnchanged: number;
  };
  beforeContent?: string;
  afterContent?: string;
}

export interface ExecutionResult {
  status: "success" | "failed";
  explanation?: string;
  files?: ExecutionResultFile[];
  error?: string;
}

export interface ActiveOrchestrationInfo {
  active: boolean;
  executionId?: string;
  status?: string;
  currentStep?: string;
  currentMessage?: string;
  prompt?: string;
  agentMode?: string;
  startTime?: number;
}

export async function checkActiveOrchestration(projectId: string): Promise<ActiveOrchestrationInfo> {
  try {
    const res = await fetch(`/api/ai/orchestrate?projectId=${encodeURIComponent(projectId)}`);
    if (!res.ok) return { active: false };
    return await res.json();
  } catch {
    return { active: false };
  }
}

// Phase 5 Orchestrator & Undo APIs
export async function streamOrchestrate(
  projectId: string,
  prompt: string,
  onProgress: (step: string, message: string) => void,
  memoryItems?: MemoryItem[],
  agentMode?: string,
  executionId?: string,
  currentFiles?: Array<{ path: string; content: string }>
): Promise<{ mode: string; goal: string; explanation: string; files: ExecutionResultFile[]; taskId?: string; executionId?: string }> {
  const correlationId = `corr_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const response = await fetch("/api/ai/orchestrate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Correlation-Id": correlationId,
    },
    body: JSON.stringify({ projectId, prompt, memoryItems, agentMode, executionId, currentFiles }),
  });

  if (!response.ok) {
    const errorMsg = await response.text();
    throw new Error(errorMsg || "Failed to start orchestration");
  }

  const reader = response.body?.getReader();
  const decoder = new TextDecoder();
  let lineBuffer = "";
  let currentData = "";
  let finalResult: any = null;
  let taskId: string | undefined = undefined;
  let currentExecutionId: string | undefined = executionId;
  let serverError: string | null = null;

  const handleDataString = (rawJson: string) => {
    const jsonStr = rawJson.trim();
    if (!jsonStr || jsonStr === "[DONE]") return;
    let event: any = null;
    try {
      event = JSON.parse(jsonStr);
    } catch {
      // Incomplete JSON fragment, will continue accumulating
      return;
    }

    if (event) {
      if (event.type === "init" && event.executionId) {
        currentExecutionId = event.executionId;
      } else if (event.type === "progress") {
        if (event.executionId) currentExecutionId = event.executionId;
        onProgress(event.step, event.message);
      } else if (event.type === "complete" && event.result) {
        finalResult = event.result;
      } else if (event.type === "meta" && event.taskId) {
        taskId = event.taskId;
      } else if (event.type === "error") {
        serverError = event.message || "Orchestration service returned an error";
      }
      currentData = "";
    }
  };

  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      lineBuffer += decoder.decode(value, { stream: true });
      const rawLines = lineBuffer.split("\n");
      lineBuffer = rawLines.pop() || "";

      for (const line of rawLines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("data: ")) {
          if (currentData) {
            handleDataString(currentData);
          }
          currentData = trimmed.slice(6);
          handleDataString(currentData);
        } else if (currentData) {
          currentData += "\n" + line;
          handleDataString(currentData);
        }
        if (serverError) {
          throw new Error(serverError);
        }
      }
    }

    // Flush any remaining buffer sitting in lineBuffer / currentData
    if (lineBuffer) {
      const trimmed = lineBuffer.trim();
      if (trimmed.startsWith("data: ")) {
        if (currentData) handleDataString(currentData);
        currentData = trimmed.slice(6);
      } else if (currentData) {
        currentData += "\n" + lineBuffer;
      }
    }
    if (currentData) {
      handleDataString(currentData);
    }
    if (serverError) {
      throw new Error(serverError);
    }
  }

  if (!finalResult) {
    if (serverError) {
      throw new Error(serverError);
    }
    // Graceful recovery query in case stream connection dropped right near completion
    try {
      const activeRes = await fetch(`/api/ai/orchestrate?projectId=${encodeURIComponent(projectId)}`);
      if (activeRes.ok) {
        const activeData = await activeRes.json();
        if (activeData?.result) {
          return { ...activeData.result, taskId: activeData.taskId || taskId, executionId: activeData.executionId || currentExecutionId };
        }
      }
    } catch {}

    throw new Error("Orchestration stream completed without result payload. Click Retry to run again.");
  }

  return { ...finalResult, taskId, executionId: currentExecutionId };
}

export async function applyChanges(
  projectId: string,
  taskId: string | null,
  changes: any[],
  commitMessage?: string,
  remoteUrl?: string
): Promise<any> {
  const response = await fetch("/api/ai/apply-changes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, taskId, changes, commitMessage, remoteUrl }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Failed to apply changes");
  }

  return response.json();
}

export async function undoLastChange(
  projectId: string,
  taskId: string,
  remoteUrl?: string
): Promise<any> {
  const response = await fetch("/api/ai/undo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, taskId, remoteUrl }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Failed to undo last change");
  }

  return response.json();
}

export async function fetchTaskHistory(projectId: string): Promise<any[]> {
  const response = await fetch(`/api/ai/task-history?projectId=${projectId}`);

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Failed to load task history");
  }

  return response.json();
}

// ── Legacy Functions (kept for backward compatibility) ────────────────
export async function generatePlan(projectId: string, prompt: string): Promise<PlanInfo> {
  const response = await fetch("/api/ai/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, prompt }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Failed to generate plan");
  }

  return response.json();
}

export async function executeTask(projectId: string, task: any): Promise<ExecutionResult> {
  const response = await fetch("/api/ai/execute-task", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, task }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Failed to execute task");
  }

  return response.json();
}

export async function fetchMemory(projectId: string): Promise<MemoryItem[]> {
  try {
    const response = await fetch(`/api/ai/memory?projectId=${projectId}`);

    if (!response.ok) {
      return [];
    }

    return await response.json();
  } catch (err) {
    console.warn("fetchMemory error:", err);
    return [];
  }
}

export async function addMemory(projectId: string, key: string, value: string): Promise<MemoryItem> {
  const response = await fetch("/api/ai/memory", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, key, value }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Failed to add memory");
  }

  return response.json();
}

export async function indexWorkspace(projectId: string): Promise<any> {
  const response = await fetch("/api/workspace/index", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Failed to index workspace");
  }

  return response.json();
}
