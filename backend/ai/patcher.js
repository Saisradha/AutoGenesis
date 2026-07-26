const fs = require("fs");
const path = require("path");

/**
 * Phase 5 — Patch application engine.
 * Takes approved file changes and applies them to workspace disk.
 */

const WORKSPACES_DIR = path.join(__dirname, "..", "workspaces");

/**
 * Apply a set of approved file changes to the workspace disk.
 * Returns summary of applied changes.
 *
 * @param {string} projectId
 * @param {Array<{ path: string, action: string, afterContent: string }>} changes
 * @returns {{ applied: number, errors: string[] }}
 */
function applyChangesToDisk(projectId, changes) {
  const workspacePath = path.join(WORKSPACES_DIR, projectId);
  const errors = [];
  let applied = 0;

  if (!fs.existsSync(workspacePath)) {
    fs.mkdirSync(workspacePath, { recursive: true });
  }

  changes.forEach((change) => {
    try {
      const safePath = path.normalize(change.path).replace(/^(\.\.([/\\]|$))+/, "");
      const fullPath = path.join(workspacePath, safePath);

      if (change.action === "delete") {
        if (fs.existsSync(fullPath)) {
          fs.unlinkSync(fullPath);
          // Clean up empty parent directories
          cleanEmptyDirs(path.dirname(fullPath), workspacePath);
        }
      } else {
        // create or edit
        const dirPath = path.dirname(fullPath);
        if (!fs.existsSync(dirPath)) {
          fs.mkdirSync(dirPath, { recursive: true });
        }
        const fileContent = change.afterContent !== undefined ? change.afterContent : (change.content !== undefined ? change.content : "");

        // ── Empty Content Guard ──
        // Never overwrite a working file with empty content
        if (fileContent.trim().length === 0 && fs.existsSync(fullPath)) {
          const existingContent = fs.readFileSync(fullPath, "utf8");
          if (existingContent.trim().length > 0) {
            console.warn(`[Patcher] Blocked empty overwrite of "${change.path}" (existing file has ${existingContent.trim().length} chars). Skipping.`);
            errors.push(`Blocked empty overwrite of ${change.path}`);
            return; // skip this change
          }
        }

        fs.writeFileSync(fullPath, fileContent, "utf8");
      }
      applied++;
    } catch (err) {
      errors.push(`Failed to apply ${change.action} to ${change.path}: ${err.message}`);
    }
  });

  return { applied, errors };
}

/**
 * Recursively clean empty parent directories up to the workspace root.
 */
function cleanEmptyDirs(dirPath, rootPath) {
  if (dirPath === rootPath || !fs.existsSync(dirPath)) return;

  try {
    const items = fs.readdirSync(dirPath);
    if (items.length === 0) {
      fs.rmdirSync(dirPath);
      cleanEmptyDirs(path.dirname(dirPath), rootPath);
    }
  } catch {
    // Ignore errors during cleanup
  }
}

/**
 * Create a snapshot of specified files before changes are applied.
 * Used for undo support.
 *
 * @param {string} projectId
 * @param {Array<{ path: string }>} files
 * @returns {Array<{ path: string, content: string | null }>}
 */
function createSnapshot(projectId, files) {
  const workspacePath = path.join(WORKSPACES_DIR, projectId);
  const snapshot = [];

  files.forEach((file) => {
    const safePath = path.normalize(file.path).replace(/^(\.\.([/\\]|$))+/, "");
    const fullPath = path.join(workspacePath, safePath);

    let content = null;
    if (fs.existsSync(fullPath)) {
      try {
        content = fs.readFileSync(fullPath, "utf8");
      } catch {
        // File unreadable
      }
    }

    snapshot.push({ path: file.path, content });
  });

  return snapshot;
}

/**
 * Restore files from a snapshot (undo operation).
 *
 * @param {string} projectId
 * @param {Array<{ path: string, content: string | null }>} snapshot
 * @returns {{ restored: number, errors: string[] }}
 */
function restoreFromSnapshot(projectId, snapshot) {
  const workspacePath = path.join(WORKSPACES_DIR, projectId);
  const errors = [];
  let restored = 0;

  snapshot.forEach((entry) => {
    try {
      const safePath = path.normalize(entry.path).replace(/^(\.\.([/\\]|$))+/, "");
      const fullPath = path.join(workspacePath, safePath);

      if (entry.content === null) {
        // File didn't exist before — delete it
        if (fs.existsSync(fullPath)) {
          fs.unlinkSync(fullPath);
          cleanEmptyDirs(path.dirname(fullPath), workspacePath);
        }
      } else {
        // Restore previous content
        const dirPath = path.dirname(fullPath);
        if (!fs.existsSync(dirPath)) {
          fs.mkdirSync(dirPath, { recursive: true });
        }
        fs.writeFileSync(fullPath, entry.content, "utf8");
      }
      restored++;
    } catch (err) {
      errors.push(`Failed to restore ${entry.path}: ${err.message}`);
    }
  });

  return { restored, errors };
}

/**
 * Generate a meaningful commit message from a set of file changes.
 */
function generateCommitMessage(prompt, mode, filesChanged) {
  const prefix = {
    create: "feat",
    edit: "feat",
    fix: "fix",
    refactor: "refactor",
    optimize: "perf",
    explain: "docs",
  }[mode] || "feat";

  // Summarize files
  const fileCount = filesChanged.length;
  const shortPrompt = prompt.length > 60 ? prompt.slice(0, 57) + "..." : prompt;

  return `${prefix}(ai): ${shortPrompt} (${fileCount} file${fileCount !== 1 ? "s" : ""})`;
}

const { exec } = require("child_process");

/**
 * Validate a specific file inside the workspace using typescript compiler execution.
 * Filters out external dependency resolution warnings.
 */
function validateWorkspaceFile(projectId, filePath) {
  return new Promise((resolve) => {
    const workspacePath = path.join(WORKSPACES_DIR, projectId);
    const targetFileNormalized = path.normalize(filePath).replace(/\\/g, "/");

    // Check if tsconfig exists
    const hasTsconfig = fs.existsSync(path.join(workspacePath, "tsconfig.json"));
    if (!hasTsconfig) {
      return resolve({ valid: true, errors: [] });
    }

    exec("npx tsc --noEmit", { cwd: workspacePath }, (error, stdout, stderr) => {
      const output = (stdout || "") + (stderr || "");
      const lines = output.split("\n");
      
      const fileErrors = lines.filter(line => {
        const normalizedLine = line.replace(/\\/g, "/");
        if (!normalizedLine.includes(targetFileNormalized)) return false;
        if (line.includes("Cannot find module")) return false;
        if (line.includes("has no exported member")) return false;
        return true;
      }).map(l => l.trim()).filter(Boolean);

      if (fileErrors.length > 0) {
        resolve({
          valid: false,
          errors: fileErrors,
        });
      } else {
        resolve({
          valid: true,
          errors: [],
        });
      }
    });
  });
}

module.exports = {
  applyChangesToDisk,
  createSnapshot,
  restoreFromSnapshot,
  generateCommitMessage,
  validateWorkspaceFile,
};

