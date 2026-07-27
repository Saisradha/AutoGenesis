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

export async function fetchGitHubOAuthUrl(): Promise<string> {
  const res = await fetch("/api/github/oauth/url");
  const data = await res.json();
  return data.url;
}

export async function exchangeGitHubCode(code: string, userId?: string) {
  const res = await fetch("/api/github/oauth/callback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, userId }),
  });
  return res.json();
}

export async function fetchGitHubProfile() {
  const res = await fetch("/api/github/user");
  const data = await res.json();
  return data.profile;
}

export async function fetchGitHubRepos() {
  const res = await fetch("/api/github/repos");
  const data = await res.json();
  return data.repos || [];
}

export async function createGitHubRepo(name: string, description?: string, isPrivate = false) {
  const res = await fetch("/api/github/repos/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description, isPrivate }),
  });
  return res.json();
}

export async function cloneGitHubRepo(cloneUrl: string, projectId: string) {
  const res = await fetch("/api/github/clone", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cloneUrl, projectId }),
  });
  return res.json();
}

export async function commitGitWorkspace(projectId: string, message: string) {
  const res = await fetch("/api/git/commit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, message }),
  });
  return res.json();
}

export async function pushGitWorkspace(projectId: string, remoteUrl: string) {
  const res = await fetch("/api/git/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, remoteUrl }),
  });
  return res.json();
}

export async function pullGitWorkspace(projectId: string, remoteUrl?: string, branch = "main") {
  const res = await fetch("/api/git/pull", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, remoteUrl, branch }),
  });
  return res.json();
}

export async function createGitBranch(projectId: string, branchName: string) {
  const res = await fetch("/api/git/branch/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, branchName }),
  });
  return res.json();
}

export async function switchGitBranch(projectId: string, branchName: string) {
  const res = await fetch("/api/git/branch/switch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, branchName }),
  });
  return res.json();
}

export async function mergeGitBranch(projectId: string, targetBranch: string) {
  const res = await fetch("/api/git/merge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, targetBranch }),
  });
  return res.json();
}

export async function fetchGitHistory(projectId: string, limit = 20) {
  const res = await fetch(`/api/git/history?projectId=${encodeURIComponent(projectId)}&limit=${limit}`);
  const data = await res.json();
  return data.history || [];
}

export async function fetchGitDiff(projectId: string, commitHash?: string) {
  const res = await fetch(`/api/git/diff?projectId=${encodeURIComponent(projectId)}${commitHash ? `&commitHash=${commitHash}` : ""}`);
  const data = await res.json();
  return data.diff || "";
}

