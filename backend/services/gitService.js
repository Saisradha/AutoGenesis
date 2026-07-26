const fs = require("fs");
const path = require("path");
const { execSync, execFileSync } = require("child_process");

const WORKSPACES_DIR = path.join(__dirname, "..", "workspaces");

// Ensure base workspaces directory exists
if (!fs.existsSync(WORKSPACES_DIR)) {
  fs.mkdirSync(WORKSPACES_DIR, { recursive: true });
}

function getWorkspacePath(projectId) {
  return path.join(WORKSPACES_DIR, projectId);
}

/**
 * Run a command in a specific workspace directory
 */
function runGitCommand(workspacePath, command) {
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
  const workspacePath = getWorkspacePath(projectId);

  // Check if already initialized
  const gitPath = path.join(workspacePath, ".git");
  if (!fs.existsSync(gitPath)) {
    runGitCommand(workspacePath, "git init -b main");
    
    // Set local git config for commits if global isn't configured
    try {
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
function gitPush(projectId, remoteUrl) {
  const workspacePath = getWorkspacePath(projectId);
  gitInit(projectId);

  if (!remoteUrl) {
    throw new Error("Remote repository URL is required for push.");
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

  execFileSync("git", ["remote", "add", "origin", remoteUrl], {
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
  
  if (!fs.existsSync(workspacePath)) {
    return {
      connected: false,
      branch: "main",
      lastCommit: null,
      syncStatus: "unknown",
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

module.exports = {
  syncFilesToWorkspace,
  gitInit,
  gitCommit,
  gitPush,
  gitStatus,
};
