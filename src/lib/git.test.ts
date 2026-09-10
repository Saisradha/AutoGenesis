import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  fetchGitStatus,
  syncGitRepository,
  fetchGitHubOAuthUrl,
  exchangeGitHubCode,
  fetchGitHubProfile,
  fetchGitHubRepos,
  createGitHubRepo,
  commitGitWorkspace,
  pushGitWorkspace,
  createGitBranch,
  switchGitBranch,
  fetchGitHistory,
  fetchGitDiff,
} from "./git";

describe("git client lib", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetchGitStatus returns status object on 200 OK", async () => {
    const mockStatus = {
      connected: true,
      branch: "main",
      lastCommit: { hash: "abc1234", message: "initial commit", time: "2026-09-10T00:00:00Z" },
      syncStatus: "synced",
      pendingChanges: [],
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(mockStatus), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchGitStatus("proj-1");
    expect(result.connected).toBe(true);
    expect(result.branch).toBe("main");
    expect(result.syncStatus).toBe("synced");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/git/status",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ projectId: "proj-1", files: undefined }),
      })
    );
  });

  it("fetchGitStatus handles HTTP errors gracefully without throwing", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: "Repository locked" }), { status: 500 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchGitStatus("proj-locked");
    expect(result.connected).toBe(false);
    expect(result.syncStatus).toBe("error");
    expect(result.error).toBe("Repository locked");
  });

  it("syncGitRepository sends commit and remote details and returns response", async () => {
    const mockSyncRes = {
      committed: true,
      pushStatus: "success",
      pushError: null,
      status: { connected: true, branch: "main", lastCommit: null, syncStatus: "synced", pendingChanges: [] },
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(mockSyncRes), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const files = [{ path: "README.md", content: "# Hello" }];
    const result = await syncGitRepository("proj-1", files, "https://github.com/user/repo", "feat: init");

    expect(result.committed).toBe(true);
    expect(result.pushStatus).toBe("success");
  });

  it("syncGitRepository throws error if endpoint returns non-200", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: "Push rejected: non-fast-forward" }), { status: 400 })
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      syncGitRepository("proj-1", [], "remote", "msg")
    ).rejects.toThrow("Push rejected: non-fast-forward");
  });

  it("fetchGitHubOAuthUrl returns string url", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ url: "https://github.com/login/oauth/authorize?client_id=123" }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const url = await fetchGitHubOAuthUrl();
    expect(url).toContain("https://github.com/login/oauth/authorize");
  });

  it("exchangeGitHubCode sends code and optional userId", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, token: "gho_xxx" }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await exchangeGitHubCode("oauth-code-123", "user-456");
    expect(res.success).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/github/oauth/callback",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ code: "oauth-code-123", userId: "user-456" }),
      })
    );
  });

  it("commitGitWorkspace and pushGitWorkspace call correct endpoints", async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ success: true }), { status: 200 }))
    );
    vi.stubGlobal("fetch", fetchMock);

    await commitGitWorkspace("p1", "fix: bug");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/git/commit",
      expect.objectContaining({
        body: JSON.stringify({ projectId: "p1", message: "fix: bug" }),
      })
    );

    await pushGitWorkspace("p1", "https://github.com/user/repo.git");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/git/push",
      expect.objectContaining({
        body: JSON.stringify({ projectId: "p1", remoteUrl: "https://github.com/user/repo.git" }),
      })
    );
  });

  it("createGitBranch and switchGitBranch call branch endpoints", async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ success: true }), { status: 200 }))
    );
    vi.stubGlobal("fetch", fetchMock);

    await createGitBranch("p1", "feature/auth");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/git/branch/create",
      expect.objectContaining({
        body: JSON.stringify({ projectId: "p1", branchName: "feature/auth" }),
      })
    );

    await switchGitBranch("p1", "feature/auth");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/git/branch/switch",
      expect.objectContaining({
        body: JSON.stringify({ projectId: "p1", branchName: "feature/auth" }),
      })
    );
  });

  it("fetchGitHistory and fetchGitDiff pass formatted query parameters", async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ history: [{ hash: "1" }], diff: "diff --git" }), { status: 200 }))
    );
    vi.stubGlobal("fetch", fetchMock);

    const history = await fetchGitHistory("proj-a", 10);
    expect(fetchMock).toHaveBeenCalledWith("/api/git/history?projectId=proj-a&limit=10");
    expect(history.length).toBe(1);

    const diff = await fetchGitDiff("proj-a", "abc123");
    expect(fetchMock).toHaveBeenCalledWith("/api/git/diff?projectId=proj-a&commitHash=abc123");
    expect(diff).toBe("diff --git");
  });
});
