const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const git = require("../services/gitService");

test("the index commits selected files and keeps unstaged edits in the working tree", t => {
  const root = path.resolve(__dirname, "../workspaces");
  const workspace = fs.mkdtempSync(path.join(root, "git-index-test-"));
  const projectId = path.basename(workspace);
  t.after(() => {
    if (path.dirname(workspace) === root && projectId.startsWith("git-index-test-"))
      fs.rmSync(workspace, { recursive: true, force: true });
  });

  git.gitInit(projectId);
  const file = "entry with spaces.txt";
  fs.writeFileSync(path.join(workspace, file), "first version\n");
  fs.writeFileSync(path.join(workspace, "other.txt"), "separate change\n");
  git.updateIndex(projectId, file, true);
  const status = () => git.gitStatus(projectId).pendingChanges.find(change => change.path === file);
  assert.equal(status().index, "A");
  git.updateIndex(projectId, file, false);
  assert.equal(status().worktree, "?");
  git.updateIndex(projectId, file, true);
  fs.appendFileSync(path.join(workspace, file), "second version\n");
  assert.equal(status().worktree, "M");
  assert.match(git.fileDiff(projectId, file, true), /first version/);
  assert.match(git.fileDiff(projectId, file, false), /second version/);
  git.commitIndex(projectId, "feat: first version");
  assert.equal(git.gitHistory(projectId)[0].message, "feat: first version");
  assert.equal(status().index, " ");
  assert.equal(git.gitStatus(projectId).pendingChanges.length, 2);
});
