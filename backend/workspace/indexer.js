const fs = require("fs");
const path = require("path");
const { parseSourceFile } = require("./parser");

// In-memory cache for project workspace indices
const workspaceIndices = new Map();

function getProjectIndex(projectId) {
  return workspaceIndices.get(projectId) || null;
}

/**
 * Indexes the files in the workspace directory.
 */
function indexWorkspace(projectId, workspacePath) {
  if (!fs.existsSync(workspacePath)) {
    return null;
  }

  const index = {
    projectId,
    indexedAt: Date.now(),
    files: {}, // path -> parsed details
    allSymbols: [],
  };

  function walk(dir) {
    const items = fs.readdirSync(dir);
    
    items.forEach((item) => {
      const fullPath = path.join(dir, item);
      const relativePath = path.relative(workspacePath, fullPath).replace(/\\/g, "/");
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {
        if (item === ".git" || item === "node_modules" || item === ".next" || item === "workspaces") return;
        walk(fullPath);
      } else {
        // Skip large binaries/ZIPs
        if (item.endsWith(".zip") || item.endsWith(".png") || item.endsWith(".jpg") || item.endsWith(".ico")) return;
        
        try {
          const content = fs.readFileSync(fullPath, "utf8");
          const parsed = parseSourceFile(relativePath, content);
          
          index.files[relativePath] = {
            summary: parsed.summary,
            symbolsCount: parsed.symbols.length,
            linesCount: parsed.lines.length,
            sizeBytes: Buffer.byteLength(content, "utf8"),
            symbols: parsed.symbols,
          };

          parsed.symbols.forEach((sym) => {
            index.allSymbols.push({
              ...sym,
              filePath: relativePath,
            });
          });
        } catch (e) {
          console.error(`Failed to index file ${relativePath}:`, e.message);
        }
      }
    });
  }

  walk(workspacePath);
  workspaceIndices.set(projectId, index);
  return index;
}

module.exports = {
  indexWorkspace,
  getProjectIndex,
};
