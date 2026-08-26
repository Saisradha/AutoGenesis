const fs = require("fs");
const { indexWorkspace } = require("./indexer");

const watchers = new Map();

/**
 * Watch a workspace directory and trigger re-indexing on file modifications.
 */
function watchWorkspace(projectId, workspacePath) {
  if (watchers.has(projectId)) {
    return; // Already watching
  }

  if (!fs.existsSync(workspacePath)) {
    return;
  }

  let debounceTimer;

  try {
    const watcher = fs.watch(workspacePath, { recursive: true }, (eventType, filename) => {
      if (filename) {
        // Skip hidden config, logs, or .git changes
        if (filename.includes(".git") || filename.includes("node_modules") || filename.includes(".next")) return;

        // Debounce: trigger reindex 2 seconds after the last change event
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          console.log(`[Workspace Watcher] File changes detected in ${projectId}. Re-indexing...`);
          indexWorkspace(projectId, workspacePath).catch((err) => {
            console.error(`[Workspace Watcher Error] ${projectId}:`, err.message);
          });
        }, 2000);
      }
    });

    watchers.set(projectId, watcher);
  } catch (err) {
    console.error(`Failed to start watcher for project ${projectId}:`, err.message);
  }
}

function unwatchWorkspace(projectId) {
  const watcher = watchers.get(projectId);
  if (watcher) {
    watcher.close();
    watchers.delete(projectId);
  }
}

module.exports = {
  watchWorkspace,
  unwatchWorkspace,
};
