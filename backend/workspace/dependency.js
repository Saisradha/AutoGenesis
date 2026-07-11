const fs = require("fs");
const path = require("path");

/**
 * Builds a file dependency graph based on import patterns in code.
 */
function buildDependencyGraph(workspacePath) {
  const graph = {
    nodes: [], // File paths
    edges: [], // { source, target }
  };

  if (!fs.existsSync(workspacePath)) {
    return graph;
  }

  const filesList = [];

  function walk(dir) {
    const items = fs.readdirSync(dir);
    items.forEach((item) => {
      const fullPath = path.join(dir, item);
      const relativePath = path.relative(workspacePath, fullPath).replace(/\\/g, "/");
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {
        if (item === ".git" || item === "node_modules" || item === ".next") return;
        walk(fullPath);
      } else {
        const ext = item.split(".").pop()?.toLowerCase();
        if (["js", "jsx", "ts", "tsx", "py"].includes(ext)) {
          filesList.push(relativePath);
        }
      }
    });
  }

  walk(workspacePath);
  graph.nodes = filesList;

  filesList.forEach((filePath) => {
    try {
      const fullPath = path.join(workspacePath, filePath);
      const content = fs.readFileSync(fullPath, "utf8");
      const lines = content.split("\n");

      lines.forEach((line) => {
        const trimmed = line.trim();
        
        // Match JS/TS import statements: import ... from './target'
        const jsMatch = trimmed.match(/from\s+['"]([^'"]+)['"]/);
        if (jsMatch) {
          const importRef = jsMatch[1];
          resolveDependency(filePath, importRef, filesList, graph);
        }

        // Match common require statement: require('./target')
        const reqMatch = trimmed.match(/require\(\s*['"]([^'"]+)['"]\s*\)/);
        if (reqMatch) {
          const importRef = reqMatch[1];
          resolveDependency(filePath, importRef, filesList, graph);
        }
      });
    } catch (e) {
      console.warn(`Dependency check failed for ${filePath}:`, e.message);
    }
  });

  return graph;
}

function resolveDependency(sourcePath, importRef, allFiles, graph) {
  // We only care about relative imports (starting with ./ or ../)
  if (!importRef.startsWith(".") && !importRef.startsWith("..")) return;

  const sourceDir = path.dirname(sourcePath);
  let targetRef = path.normalize(path.join(sourceDir, importRef)).replace(/\\/g, "/");

  // Try to find matching file in nodes list (with extension or index file support)
  const candidateExtensions = ["", ".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.tsx", "/index.js", "/index.jsx"];
  for (const ext of candidateExtensions) {
    const fullTarget = targetRef + ext;
    if (allFiles.includes(fullTarget)) {
      graph.edges.push({ source: sourcePath, target: fullTarget });
      break;
    }
  }
}

module.exports = {
  buildDependencyGraph,
};
