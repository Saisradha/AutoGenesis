const fs = require("fs");
const path = require("path");
const { execSync, execFileSync } = require("child_process");

const { githubRemote, runRemoteGit } = require("./gitTransport");
const { getWorkspacePath, workspaceFile } = require("./gitWorkspace");

let _gitAvailable = null;
function isGitAvailable() {
  if (_gitAvailable !== null) return _gitAvailable;
  try {
    execSync("git --version", { stdio: "ignore" });
    _gitAvailable = true;
  } catch (e) {
    _gitAvailable = false;
  }
  return _gitAvailable;
}

/**
 * Sanitize escaped string literals (literal \n, \", \t, \r) into valid source text
 */
function sanitizeFileContent(content) {
  if (typeof content !== "string") return "";
  let clean = content.trim();

  // Strip wrapping outer quotes if string was wrapped in JSON string quotes
  if (clean.startsWith('"') && clean.endsWith('"') && clean.length >= 2) {
    try {
      clean = JSON.parse(clean);
    } catch (e) {
      clean = clean.slice(1, -1);
    }
  }

  // Unescape literal backslash sequences
  if (clean.includes("\\n") || clean.includes('\\"') || clean.includes("\\t") || clean.includes("\\r")) {
    clean = clean
      .replace(/\\r\\n/g, "\n")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\\\\/g, "\\");
  }

  return clean;
}

/**
 * Run a command in a specific workspace directory
 */
function runGitCommand(workspacePath, ...args) {
  if (!isGitAvailable()) {
    return "";
  }
  try {
    return execFileSync("git", args, {
      cwd: workspacePath,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trimEnd();
  } catch (error) {
    throw new Error(error.stderr ? error.stderr.trim() : error.message);
  }
}

/**
 * Mirror the virtual Supabase files to local disk
 */
function syncFilesToWorkspace(projectId, files) {
  const workspacePath = getWorkspacePath(projectId);

  // 1. Create workspace directory if not exists
  if (!fs.existsSync(workspacePath)) {
    fs.mkdirSync(workspacePath, { recursive: true });
  }

  // 2. Build list of files that should exist
  const existingFiles = new Set();

  const destinations = files.map(file => workspaceFile(workspacePath, file.path));
  const gitignorePath = workspaceFile(workspacePath, ".gitignore");
  files.forEach((file, index) => {
    const fullPath = destinations[index];
    const dirPath = path.dirname(fullPath);

    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }

    let content = file.content;
    // Defensive sanitization for API call crashes and null dereferences
    if (typeof content === "string") {
      content = sanitizeFileContent(content);
      content = content.replace(/\bdata\[(\d+)\]\.Search\.filter\b/g, "(data[$1]?.Search || []).filter");
      content = content.replace(/featuredMovie\.poster_path/g, "(featuredMovie?.poster_path || featuredMovie?.Poster || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&q=80')");
    }

    fs.writeFileSync(fullPath, content, "utf8");
    existingFiles.add(fullPath);
  });

  // 3. Write a default .gitignore to prevent committing secrets/env
  if (!fs.existsSync(gitignorePath)) {
    const defaultGitignore = `.env\n.env.*\nnode_modules/\n.next/\ndist/\nbuild/\n*.log\n`;
    fs.writeFileSync(gitignorePath, defaultGitignore, "utf8");
  }
  existingFiles.add(gitignorePath);

  // 4. Clean up deleted files from disk
  function cleanDir(dir) {
    if (!fs.existsSync(dir)) return;
    const items = fs.readdirSync(dir);
    items.forEach((item) => {
      const fullPath = path.join(dir, item);
      const stat = fs.lstatSync(fullPath);

      if (stat.isDirectory()) {
        // Skip .git directory
        if (item.toLowerCase() === ".git") return;
        cleanDir(fullPath);
        // Remove dir if empty
        if (fs.readdirSync(fullPath).length === 0) {
          fs.rmdirSync(fullPath);
        }
      } else {
        if (!existingFiles.has(fullPath)) {
          fs.unlinkSync(fullPath);
        }
      }
    });
  }

  cleanDir(workspacePath);
}

/**
 * Initialize a local git repository
 */
function gitInit(projectId) {
  if (!isGitAvailable()) return;
  const workspacePath = getWorkspacePath(projectId);

  // Check if already initialized
  const gitPath = path.join(workspacePath, ".git");
  if (!fs.existsSync(gitPath)) {
    fs.mkdirSync(workspacePath, { recursive: true });
    runGitCommand(workspacePath, "init", "-b", "main");
    runGitCommand(workspacePath, "config", "user.name", "AutoGenesis");
    runGitCommand(workspacePath, "config", "user.email", "bot@autogenesis.ai");
  }
}

/**
 * Stage and commit changes safely
 */
function gitCommit(projectId, message) {
  if (!isGitAvailable()) {
    return false;
  }
  const workspacePath = getWorkspacePath(projectId);
  gitInit(projectId);

  // Check if there are any pending changes
  const status = runGitCommand(workspacePath, "status", "--porcelain");
  if (!status) {
    return false; // No changes to commit
  }

  // 1. Stage all changes
  runGitCommand(workspacePath, "add", ".");

  // 2. Format & sanitize commit message (single line title, max 120 chars)
  let cleanMsg = (message || "chore: update workspace files").trim();
  cleanMsg = cleanMsg.split("\n")[0].trim();
  if (cleanMsg.length > 120) {
    cleanMsg = cleanMsg.slice(0, 117) + "...";
  }
  if (!cleanMsg) {
    cleanMsg = "chore: update workspace files";
  }

  try {
    execFileSync("git", ["commit", "-m", cleanMsg], {
      cwd: workspacePath,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    return true;
  } catch (error) {
    console.warn("gitCommit warning:", error.stderr || error.message);
    return false;
  }
}

/**
 * Set remote URL and push to GitHub
 */
function gitPush(projectId, remoteUrl, token = null) {
  const workspacePath = getWorkspacePath(projectId);
  gitInit(projectId);

  if (!remoteUrl) {
    throw new Error("Remote repository URL is required for push.");
  }

  const remote = githubRemote(remoteUrl);
  const branch = runGitCommand(workspacePath, "symbolic-ref", "--short", "HEAD");
  const remotes = runGitCommand(workspacePath, "remote").split("\n");
  if (remotes.includes("origin")) {
    runGitCommand(workspacePath, "config", "--replace-all", "remote.origin.url", remote);
    if (runGitCommand(workspacePath, "config", "--name-only", "--list").split("\n").includes("remote.origin.pushurl")) {
      runGitCommand(workspacePath, "config", "--unset-all", "remote.origin.pushurl");
    }
  } else {
    runGitCommand(workspacePath, "remote", "add", "origin", remote);
  }
  runRemoteGit(workspacePath, ["push", "-u", "origin", branch], token);
  return "success";
}

/**
 * Get current Git status
 */
function gitStatus(projectId) {
  const workspacePath = getWorkspacePath(projectId);
  
  if (!isGitAvailable() || !fs.existsSync(workspacePath)) {
    return {
      connected: false,
      branch: "main",
      lastCommit: null,
      syncStatus: "error",
      error: "Git or the project working directory is unavailable. Save project files and check the Git backend.",
      pendingChanges: [],
    };
  }

  gitInit(projectId);

  try {
    const branch = runGitCommand(workspacePath, "branch", "--show-current") || "main";
    
    // Get last commit details
    let lastCommit = null;
    try {
      const logOutput = runGitCommand(workspacePath, "log", "-1", "--format=%h%x00%s%x00%ar");
      if (logOutput) {
        const [hash, msg, date] = logOutput.split("\0");
        lastCommit = { hash, message: msg, time: date };
      }
    } catch (e) {
      // New repo, no commits yet
    }

    // Get changes
    const changesOutput = runGitCommand(workspacePath, "status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=all");
    const pendingChanges = [];
    if (changesOutput) {
      changesOutput.split("\0").forEach((line) => {
        if (!line.trim()) return;
        const status = line.slice(0, 2).trim();
        const filePath = line.slice(3);
        pendingChanges.push({ path: filePath, status, index: line[0], worktree: line[1] });
      });
    }

    // Remote origin check
    let remoteConnected = false;
    try {
      const remotes = runGitCommand(workspacePath, "remote", "-v");
      remoteConnected = remotes.includes("origin");
    } catch (e) {
      // no remote
    }

    return {
      connected: remoteConnected,
      branch,
      lastCommit,
      syncStatus: pendingChanges.length > 0 ? "changes" : "synced",
      pendingChanges,
    };
  } catch (error) {
    console.error("gitStatus failed:", error.message);
    return {
      connected: false,
      branch: "main",
      lastCommit: null,
      syncStatus: "error",
      pendingChanges: [],
      error: error.message,
    };
  }
}

/**
 * Pull latest changes from remote branch
 */
function gitPull(projectId, remoteUrl, branch = "main", token = null) {
  const workspacePath = getWorkspacePath(projectId);
  gitInit(projectId);
  try {
    const remote = githubRemote(remoteUrl || runGitCommand(workspacePath, "remote", "get-url", "origin"));
    runGitCommand(workspacePath, "check-ref-format", "--branch", branch);
    const output = runRemoteGit(workspacePath, ["pull", "--", remote, branch], token);
    return { success: true, message: output };
  } catch (error) {
    throw new Error(`Git pull failed: ${error.message}`);
  }
}

/**
 * Create a new local Git branch
 */
function gitBranchCreate(projectId, branchName) {
  const workspacePath = getWorkspacePath(projectId);
  gitInit(projectId);
  const cleanBranch = branchName.trim().replace(/[^a-zA-Z0-9_\-\/]/g, "-");
  try {
    runGitCommand(workspacePath, "check-ref-format", "--branch", cleanBranch);
    runGitCommand(workspacePath, "checkout", "-b", cleanBranch);
    return { success: true, branch: cleanBranch };
  } catch (error) {
    throw new Error(`Branch creation failed: ${error.message}`);
  }
}

/**
 * Switch active Git branch
 */
function gitBranchSwitch(projectId, branchName) {
  const workspacePath = getWorkspacePath(projectId);
  gitInit(projectId);
  try {
    runGitCommand(workspacePath, "check-ref-format", "--branch", branchName);
    runGitCommand(workspacePath, "switch", "--", branchName);
    return { success: true, branch: branchName };
  } catch (error) {
    throw new Error(`Branch switch failed: ${error.message}`);
  }
}

/**
 * Merge a branch into the current branch
 */
function gitMerge(projectId, targetBranch) {
  const workspacePath = getWorkspacePath(projectId);
  gitInit(projectId);
  try {
    runGitCommand(workspacePath, "check-ref-format", "--branch", targetBranch);
    const output = runGitCommand(workspacePath, "merge", "--", targetBranch);
    return { success: true, output };
  } catch (error) {
    throw new Error(`Git merge failed: ${error.message}`);
  }
}

/**
 * Get detailed Git Commit History
 */
function gitHistory(projectId, limit = 20) {
  const workspacePath = getWorkspacePath(projectId);
  if (!fs.existsSync(workspacePath)) return [];
  gitInit(projectId);
  try {
    const raw = runGitCommand(workspacePath, "log", "-n", String(Math.min(1000, Math.max(1, Number.parseInt(limit, 10) || 20))), "--format=%h%x00%an%x00%ae%x00%ar%x00%s");
    if (!raw) return [];
    return raw.split("\n").map((line) => {
      const [hash, author, email, date, message] = line.split("\0");
      return { hash, author, email, date, message };
    });
  } catch (e) {
    return [];
  }
}

/**
 * View Diff for local workspace or specific commit
 */
function gitDiff(projectId, commitHash = null) {
  const workspacePath = getWorkspacePath(projectId);
  if (!fs.existsSync(workspacePath)) return "";
  gitInit(projectId);
  try {
    if (commitHash) {
      if (!/^[0-9a-f]{4,64}$/i.test(commitHash)) return "";
      return runGitCommand(workspacePath, "show", commitHash, "--");
    }
    return runGitCommand(workspacePath, "diff", "HEAD");
  } catch (e) {
    return "";
  }
}

/**
 * Resolve Merge Conflicts
 */
function gitResolveConflicts(projectId, fileResolutions) {
  const workspacePath = getWorkspacePath(projectId);
  if (!fs.existsSync(workspacePath)) return { success: false };
  gitInit(projectId);
  try {
    const paths = fileResolutions.map(file => workspaceFile(workspacePath, file.path));
    fileResolutions.forEach(({ path: filePath, content }, index) => {
      const fullPath = paths[index];
      fs.writeFileSync(fullPath, content, "utf8");
      runGitCommand(workspacePath, "--literal-pathspecs", "add", "--", filePath);
    });
    runGitCommand(workspacePath, "commit", "-m", "fix: resolve merge conflicts");
    return { success: true };
  } catch (error) {
    throw new Error(`Conflict resolution failed: ${error.message}`);
  }
}

/**
 * Auto-Commit and Push after AI code generation completes
 */
function autoCommitAndPush(projectId, promptSummary, remoteUrl, token) {
  const workspacePath = getWorkspacePath(projectId);
  gitInit(projectId);
  
  const status = runGitCommand(workspacePath, "status", "--porcelain");
  const commitMsg = promptSummary 
    ? `feat: generate ${promptSummary.slice(0, 70)}` 
    : "feat: auto-generate production features via AutoGenesis AI";

  const committed = Boolean(status) && gitCommit(projectId, commitMsg);

  let hash = "HEAD";
  try {
    hash = runGitCommand(workspacePath, "log", "-1", "--format=%h");
  } catch (e) {}

  const currentBranch = runGitCommand(workspacePath, "branch", "--show-current") || "main";

  let pushed = false;
  if (remoteUrl && (committed || !status)) {
    try {
      gitPush(projectId, remoteUrl, token);
      pushed = true;
    } catch (e) {
      console.warn("Auto-push warning:", e.message);
    }
  }

  return {
    committed,
    pushed,
    hash,
    branch: currentBranch,
    repoUrl: remoteUrl || "",
    message: commitMsg,
  };
}

module.exports = {
  syncFilesToWorkspace,
  gitInit,
  gitCommit,
  fileDiff(projectId, file, staged) {
    const cwd = getWorkspacePath(projectId);
    workspaceFile(cwd, file);
    return runGitCommand(cwd, "--literal-pathspecs", "diff", ...(staged ? ["--cached"] : []), "--", file);
  },
  updateIndex(projectId, file, stage) {
    const cwd = getWorkspacePath(projectId);
    workspaceFile(cwd, file);
    if (stage) runGitCommand(cwd, "--literal-pathspecs", "add", "--", file);
    else if (gitStatus(projectId).lastCommit) runGitCommand(cwd, "--literal-pathspecs", "restore", "--staged", "--", file);
    else runGitCommand(cwd, "--literal-pathspecs", "rm", "--cached", "--", file);
  },
  commitIndex(projectId, message) {
    if (!message?.trim()) throw new Error("Enter a commit message.");
    return runGitCommand(getWorkspacePath(projectId), "commit", "-m", message.trim());
  },
  gitPush,
  gitStatus,
  gitPull,
  gitBranchCreate,
  gitBranchSwitch,
  gitMerge,
  gitHistory,
  gitDiff,
  gitResolveConflicts,
  autoCommitAndPush,
};

