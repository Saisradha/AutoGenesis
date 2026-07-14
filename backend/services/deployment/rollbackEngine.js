const fs = require("fs");
const path = require("path");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "..", "workspaces");

function getSnapshotsDir(projectId) {
  const dir = path.join(WORKSPACES_DIR, projectId, ".autogenesis", "snapshots");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Copy directory recursively excluding node_modules, .git, and snapshots.
 */
function copyDirRecursive(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const items = fs.readdirSync(src);
  items.forEach(item => {
    // Exclude system files and heavy dependency directories from the snapshot backup
    if (item === "node_modules" || item === ".git" || item === ".next" || item === ".autogenesis") {
      return;
    }

    const srcPath = path.join(src, item);
    const destPath = path.join(dest, item);
    const stat = fs.statSync(srcPath);

    if (stat.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  });
}

/**
 * Delete workspace contents except .git and .autogenesis.
 */
function cleanWorkspace(workspacePath) {
  const items = fs.readdirSync(workspacePath);
  items.forEach(item => {
    if (item === ".git" || item === ".autogenesis" || item === "node_modules") {
      return;
    }

    const itemPath = path.join(workspacePath, item);
    const stat = fs.statSync(itemPath);

    if (stat.isDirectory()) {
      fs.rmSync(itemPath, { recursive: true, force: true });
    } else {
      fs.unlinkSync(itemPath);
    }
  });
}

/**
 * Create a new backup snapshot before deploying.
 */
function createSnapshot(projectId, deploymentId) {
  try {
    const workspacePath = path.join(WORKSPACES_DIR, projectId);
    const snapshotDest = path.join(getSnapshotsDir(projectId), deploymentId);
    
    if (fs.existsSync(snapshotDest)) {
      fs.rmSync(snapshotDest, { recursive: true, force: true });
    }
    fs.mkdirSync(snapshotDest, { recursive: true });

    // 1. Copy project files
    copyDirRecursive(workspacePath, snapshotDest);

    // 2. Backup environment variables and domain settings if they exist
    const envFile = path.join(workspacePath, ".autogenesis", "env.json");
    if (fs.existsSync(envFile)) {
      fs.copyFileSync(envFile, path.join(snapshotDest, "_env.json"));
    }

    const domainsFile = path.join(workspacePath, ".autogenesis", "domains.json");
    if (fs.existsSync(domainsFile)) {
      fs.copyFileSync(domainsFile, path.join(snapshotDest, "_domains.json"));
    }

    return { success: true, deploymentId };
  } catch (err) {
    console.error("Failed to create snapshot backup:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Rollback workspace files and configs to a target deployment snapshot.
 */
function rollbackToSnapshot(projectId, deploymentId) {
  try {
    const workspacePath = path.join(WORKSPACES_DIR, projectId);
    const snapshotSrc = path.join(getSnapshotsDir(projectId), deploymentId);

    if (!fs.existsSync(snapshotSrc)) {
      throw new Error(`Snapshot backup for deployment ID ${deploymentId} does not exist.`);
    }

    // 1. Clean workspace directory
    cleanWorkspace(workspacePath);

    // 2. Restore project files
    copyDirRecursive(snapshotSrc, workspacePath);

    // 3. Restore configs
    const envFile = path.join(snapshotSrc, "_env.json");
    if (fs.existsSync(envFile)) {
      fs.copyFileSync(envFile, path.join(workspacePath, ".autogenesis", "env.json"));
    }

    const domainsFile = path.join(snapshotSrc, "_domains.json");
    if (fs.existsSync(domainsFile)) {
      fs.copyFileSync(domainsFile, path.join(workspacePath, ".autogenesis", "domains.json"));
    }

    return { success: true, rolledBackTo: deploymentId };
  } catch (err) {
    console.error("Rollback failed:", err);
    return { success: false, error: err.message };
  }
}

module.exports = {
  createSnapshot,
  rollbackToSnapshot,
};
