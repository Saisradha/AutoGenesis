import type { PlanInfo, MemoryItem } from "@/components/workspace/AIChat";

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

export interface ExecutionResultFile {
  path: string;
  content: string;
  action: "create" | "edit" | "delete";
  diff: Array<{ type: "added" | "removed" | "unchanged"; content: string }>;
}

export interface ExecutionResult {
  status: "success" | "failed";
  explanation?: string;
  files?: ExecutionResultFile[];
  error?: string;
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
  const response = await fetch(`/api/ai/memory?projectId=${projectId}`);

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Failed to load memory");
  }

  return response.json();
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
