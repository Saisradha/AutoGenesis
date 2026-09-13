const fs = require("fs");
const path = require("path");
const { execSync, execFileSync } = require("child_process");

const WORKSPACES_DIR = path.join(__dirname, "..", "workspaces");

try {
  if (!fs.existsSync(WORKSPACES_DIR)) {
    fs.mkdirSync(WORKSPACES_DIR, { recursive: true });
  }
} catch (e) {}

function getWorkspacePath(projectId) {
  return path.join(WORKSPACES_DIR, projectId);
}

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
function runGitCommand(workspacePath, command) {
  if (!isGitAvailable()) {
    return "";
  }
  try {
    return execSync(command, {
      cwd: workspacePath,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();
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

  files.forEach((file) => {
    // Normalize path to prevent directory traversal
    const safePath = path.normalize(file.path).replace(/^(\.\.(\/|\\|$))+/, "");
    const fullPath = path.join(workspacePath, safePath);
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
  const gitignorePath = path.join(workspacePath, ".gitignore");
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
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {
        // Skip .git directory
        if (item === ".git") return;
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
    try {
      runGitCommand(workspacePath, "git init -b main");
      runGitCommand(workspacePath, 'git config user.name "AutoGenesis"');
      runGitCommand(workspacePath, 'git config user.email "bot@autogenesis.ai"');
    } catch (e) {
      console.warn("Failed to set local git user info:", e.message);
    }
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
  const status = runGitCommand(workspacePath, "git status --porcelain");
  if (!status) {
    return false; // No changes to commit
  }

  // 1. Stage all changes
  runGitCommand(workspacePath, "git add .");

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

  // Retrieve token from githubService if not explicitly passed
  let authToken = token;
  if (!authToken) {
    try {
      const githubService = require("./githubService");
      authToken = githubService.getToken().token;
    } catch (e) {}
  }

  // Embed authentication token into HTTPS origin URL if available
  let targetUrl = remoteUrl;
  if (authToken && targetUrl.startsWith("https://") && !targetUrl.includes("@")) {
    targetUrl = targetUrl.replace("https://", `https://x-access-token:${authToken}@`);
  }

  // Configure remote origin safely
  try {
    execFileSync("git", ["remote", "remove", "origin"], {
      cwd: workspacePath,
      stdio: ["pipe", "pipe", "pipe"],
    });
  } catch (e) {
    // Ignore error if origin didn't exist
  }

  execFileSync("git", ["remote", "add", "origin", targetUrl], {
    cwd: workspacePath,
    stdio: ["pipe", "pipe", "pipe"],
  });

  // Push main branch to origin
  try {
    execFileSync("git", ["push", "-u", "origin", "main"], {
      cwd: workspacePath,
      timeout: 15000,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    return "success";
  } catch (error) {
    const errorMsg = error.stderr ? error.stderr.toString().trim() : error.message;
    throw new Error(`Push failed: ${errorMsg}`);
  }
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
      syncStatus: "clean",
      pendingChanges: [],
    };
  }

  gitInit(projectId);

  try {
    const branch = runGitCommand(workspacePath, "git branch --show-current") || "main";
    
    // Get last commit details
    let lastCommit = null;
    try {
      const logOutput = runGitCommand(workspacePath, 'git log -1 --format="%h|%s|%ar"');
      if (logOutput) {
        const [hash, msg, date] = logOutput.split("|");
        lastCommit = { hash, message: msg, time: date };
      }
    } catch (e) {
      // New repo, no commits yet
    }

    // Get changes
    const changesOutput = runGitCommand(workspacePath, "git status --porcelain");
    const pendingChanges = [];
    if (changesOutput) {
      changesOutput.split("\n").forEach((line) => {
        if (!line.trim()) return;
        const status = line.slice(0, 2).trim();
        const filePath = line.slice(3).trim();
        pendingChanges.push({ path: filePath, status });
      });
    }

    // Remote origin check
    let remoteConnected = false;
    try {
      const remotes = runGitCommand(workspacePath, "git remote -v");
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
function gitPull(projectId, remoteUrl, branch = "main") {
  const workspacePath = getWorkspacePath(projectId);
  gitInit(projectId);
  try {
    const output = runGitCommand(workspacePath, `git pull ${remoteUrl ? `origin ${branch}` : ""}`);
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
    runGitCommand(workspacePath, `git checkout -b ${cleanBranch}`);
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
    runGitCommand(workspacePath, `git checkout ${branchName}`);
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
    const output = runGitCommand(workspacePath, `git merge ${targetBranch}`);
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
    const raw = runGitCommand(workspacePath, `git log -n ${limit} --format="%h|%an|%ae|%ar|%s"`);
    if (!raw) return [];
    return raw.split("\n").map((line) => {
      const [hash, author, email, date, message] = line.split("|");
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
      return runGitCommand(workspacePath, `git show ${commitHash}`);
    }
    return runGitCommand(workspacePath, "git diff HEAD");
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
    fileResolutions.forEach(({ path: filePath, content }) => {
      const fullPath = path.join(workspacePath, filePath);
      fs.writeFileSync(fullPath, content, "utf8");
      runGitCommand(workspacePath, `git add "${filePath}"`);
    });
    runGitCommand(workspacePath, 'git commit -m "fix: resolve merge conflicts"');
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
  
  const status = runGitCommand(workspacePath, "git status --porcelain");
  if (!status) {
    const currentBranch = runGitCommand(workspacePath, "git branch --show-current") || "main";
    let lastHash = "latest";
    try {
      lastHash = runGitCommand(workspacePath, 'git log -1 --format="%h"');
    } catch (e) {}
    return {
      committed: false,
      pushed: false,
      hash: lastHash,
      branch: currentBranch,
      repoUrl: remoteUrl || "",
    };
  }

  const commitMsg = promptSummary 
    ? `feat: generate ${promptSummary.slice(0, 70)}` 
    : "feat: auto-generate production features via AutoGenesis AI";

  gitCommit(projectId, commitMsg);

  let hash = "HEAD";
  try {
    hash = runGitCommand(workspacePath, 'git log -1 --format="%h"');
  } catch (e) {}

  const currentBranch = runGitCommand(workspacePath, "git branch --show-current") || "main";

  let pushed = false;
  if (remoteUrl) {
    try {
      gitPush(projectId, remoteUrl);
      pushed = true;
    } catch (e) {
      console.warn("Auto-push warning:", e.message);
    }
  }

  return {
    committed: true,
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

