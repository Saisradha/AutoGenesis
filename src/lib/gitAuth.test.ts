import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { execFile, execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const requireService = createRequire(import.meta.url);
const run = promisify(execFile);
const remote = "https://github.com/example/transport-fixture.git";
const token = "dummy-test-credential";

describe("workspace Git transport", () => {
  let root: string;
  let destination: string;
  let service: string;

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "autogenesis-transport-"));
    destination = path.join(root, "remote.git");
    const services = path.join(root, "services");
    mkdirSync(services);
    for (const name of ["gitService", "gitTransport", "gitWorkspace"]) {
      copyFileSync(path.resolve("backend/services", name + ".js"), path.join(services, name + ".js"));
    }
    service = path.join(services, "gitService.js");
  });

  afterEach(() => {
    if (path.dirname(root) === tmpdir() && path.basename(root).startsWith("autogenesis-transport-")) {
      rmSync(root, { recursive: true, force: true });
    }
  });

  function push(project: string) {
    // Redirect only this fixture URL to a disposable local bare repository.
    return run(process.execPath, [
      "-e", "require(process.argv[1]).gitPush(process.argv[2], process.argv[3], process.env.TEST_TOKEN)",
      service, project, remote,
    ], { env: {
      ...process.env, TEST_TOKEN: token, GIT_CONFIG_COUNT: "1",
      GIT_CONFIG_KEY_0: "url." + pathToFileURL(destination).href + ".insteadOf",
      GIT_CONFIG_VALUE_0: remote,
    } });
  }

  function commit(project: string) {
    const git = requireService(service);
    git.syncFilesToWorkspace(project, [{ path: "index.txt", content: project }]);
    expect(git.gitCommit(project, project)).toBe(true);
    return git.gitHistory(project)[0].hash;
  }

  it("preserves pipes in commit subjects in status and history", () => {
    const git = requireService(service);
    const subject = "docs: explain build | deploy";
    git.syncFilesToWorkspace("metadata", [{ path: "guide.txt", content: "deploy" }]);
    expect(git.gitCommit("metadata", subject)).toBe(true);
    const [entry] = git.gitHistory("metadata");
    expect(entry.message).toBe(subject);
    expect(git.gitStatus("metadata").lastCommit).toEqual({
      hash: entry.hash, message: subject, time: expect.stringMatching(/\S/),
    });
  });

  it("reports the full path of the first unstaged change", () => {
    const git = requireService(service);
    commit("modified");
    git.syncFilesToWorkspace("modified", [{ path: "index.txt", content: "edited" }]);
    expect(git.gitStatus("modified").pendingChanges).toEqual([{ path: "index.txt", status: "M", index: " ", worktree: "M" }]);
  });

  function assertCleanConfig(project: string) {
    const config = readFileSync(path.join(root, "workspaces", project, ".git/config"), "utf8");
    expect(config).toContain(remote);
    expect(config).not.toContain(token);
    expect(config.toLowerCase()).not.toContain("authorization");
  }

  it("retains the commit after a failed push and retries successfully", async () => {
    const hash = commit("owner");
    await expect(push("owner")).rejects.toThrow("Git transport failed");
    assertCleanConfig("owner");
    execFileSync("git", ["init", "--bare", destination]);
    await push("owner");
    expect(execFileSync("git", ["--git-dir", destination, "rev-parse", "main"], { encoding: "utf8" })).toMatch(hash);
    expect(requireService(service).gitHistory("owner")).toHaveLength(1);
    assertCleanConfig("owner");
  });

  it("keeps both histories and workspace contents when concurrent pushes compete", async () => {
    execFileSync("git", ["init", "--bare", destination]);
    const projects = ["first", "second"];
    const hashes = projects.map(commit);
    const results = await Promise.allSettled(projects.map(push));
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    const winner = results.findIndex(result => result.status === "fulfilled");
    const head = execFileSync("git", ["--git-dir", destination, "rev-parse", "main"], { encoding: "utf8" });
    expect(head).toMatch(hashes[winner]);
    for (const [index, project] of projects.entries()) {
      expect(requireService(service).gitHistory(project)[0].hash).toBe(hashes[index]);
      expect(readFileSync(path.join(root, "workspaces", project, "index.txt"), "utf8")).toBe(project);
      assertCleanConfig(project);
    }
  });
});
