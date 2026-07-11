const fs = require("fs");
const path = require("path");
const { getProjectIndex } = require("../workspace/indexer");
const { buildDependencyGraph } = require("../workspace/dependency");

/**
 * Gather workspace context, identify relevant files, and compress context to avoid token bloat.
 */
function getCompressedContext(projectId, workspacePath, userPrompt, limitCount = 5) {
  const index = getProjectIndex(projectId);
  if (!index) return "";

  // 1. Identify direct matching files (heuristics: filename mentioned in prompt)
  const relevantFiles = new Set();
  const filePaths = Object.keys(index.files);

  const lowerPrompt = userPrompt.toLowerCase();

  filePaths.forEach((filePath) => {
    const filename = filePath.split("/").pop().toLowerCase();
    const nameWithoutExt = filename.split(".").slice(0, -1).join(".");

    // If file name (like App, page, main, config) is mentioned in prompt
    if (nameWithoutExt.length > 2 && lowerPrompt.includes(nameWithoutExt)) {
      relevantFiles.add(filePath);
    }
  });

  // 2. Add entry points by default if relevant files is empty
  if (relevantFiles.size === 0) {
    const entryPoints = ["src/main.tsx", "src/App.tsx", "src/app/page.tsx", "App.tsx", "server.js", "app.py", "index.html"];
    entryPoints.forEach((entry) => {
      if (filePaths.includes(entry)) {
        relevantFiles.add(entry);
      }
    });
  }

  // 3. Dependency expansion: if A is relevant, A's direct dependencies should also be evaluated
  try {
    const graph = buildDependencyGraph(workspacePath);
    const initialSelection = Array.from(relevantFiles);
    initialSelection.forEach((selected) => {
      graph.edges.forEach((edge) => {
        if (edge.source === selected && relevantFiles.size < limitCount) {
          relevantFiles.add(edge.target);
        }
        if (edge.target === selected && relevantFiles.size < limitCount) {
          relevantFiles.add(edge.source);
        }
      });
    });
  } catch (e) {
    // Ignore dependency graphing errors
  }

  // Fallback to top files by line count if still empty
  if (relevantFiles.size === 0) {
    const sorted = filePaths
      .map((path) => ({ path, lines: index.files[path].linesCount }))
      .sort((a, b) => b.lines - a.lines)
      .slice(0, Math.min(filePaths.length, limitCount));
    sorted.forEach((item) => relevantFiles.add(item.path));
  }

  // 4. Build context payload (limiting to top `limitCount` files to compress context)
  const selectedPaths = Array.from(relevantFiles).slice(0, limitCount);
  let contextText = `=== SELECTED RELEVANT FILES ===\n`;

  selectedPaths.forEach((filePath) => {
    const fullPath = path.join(workspacePath, filePath);
    if (fs.existsSync(fullPath)) {
      try {
        const content = fs.readFileSync(fullPath, "utf8");
        contextText += `\n--- File: ${filePath} ---\n${content}\n`;
      } catch (e) {
        // file unreadable
      }
    }
  });

  return contextText;
}

module.exports = {
  getCompressedContext,
};
