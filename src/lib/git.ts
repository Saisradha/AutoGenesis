import type { ProjectFile } from "@/types/file";

export interface GitCommitInfo {
  hash: string;
  message: string;
  time: string;
}

export interface GitChange {
  path: string;
  status: string; // "M", "A", "D", "??", etc.
}

export interface GitStatus {
  connected: boolean;
  branch: string;
  lastCommit: GitCommitInfo | null;
  syncStatus: "synced" | "changes" | "error" | "unknown";
  pendingChanges: GitChange[];
  error?: string;
}

export interface GitSyncResponse {
  committed: boolean;
  pushStatus: "success" | "failed" | "idle";
  pushError: string | null;
  status: GitStatus;
}

/**
 * Fetch the current Git status of a project from the API
 */
export async function fetchGitStatus(
  projectId: string,
  files?: Array<{ path: string; content: string }>
): Promise<GitStatus> {
  try {
    const response = await fetch("/api/git/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, files }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        connected: false,
        branch: "main",
        lastCommit: null,
        syncStatus: "error",
        pendingChanges: [],
        error: errData.error || `HTTP error ${response.status}`,
      };
    }

    return await response.json();
  } catch (err) {
    return {
      connected: false,
      branch: "main",
      lastCommit: null,
      syncStatus: "error",
      pendingChanges: [],
      error: err instanceof Error ? err.message : "Git status unavailable",
    };
  }
}

/**
 * Sync files, auto-commit, and push to GitHub remote
 */
export async function syncGitRepository(
  projectId: string,
  files: Array<{ path: string; content: string }>,
  remoteUrl?: string,
  commitMessage?: string
): Promise<GitSyncResponse> {
  const response = await fetch("/api/git/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, files, remoteUrl, commitMessage }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || `HTTP error ${response.status}`);
  }

  return response.json();
}
