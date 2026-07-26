const fs = require("fs");
const path = require("path");
const { getProjectIndex } = require("../workspace/indexer");
const { buildDependencyGraph } = require("../workspace/dependency");

/**
 * Phase 5 — Enhanced workspace context builder.
 * Reads package.json, configs, builds file tree, and selects relevant files.
 */

/**
 * Read and parse a JSON config file from workspace.
 */
function readConfigFile(workspacePath, filename) {
  const fullPath = path.join(workspacePath, filename);
  if (!fs.existsSync(fullPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(fullPath, "utf8"));
  } catch {
    return null;
  }
}

/**
 * Build a comprehensive project metadata context.
 */
function getProjectMetadata(workspacePath) {
  const pkg = readConfigFile(workspacePath, "package.json");
  const tsConfig = readConfigFile(workspacePath, "tsconfig.json");

  const metadata = {
    framework: "Unknown",
    languages: [],
    dependencies: {},
    devDependencies: {},
    scripts: {},
    typescript: false,
    nextVersion: null,
    reactVersion: null,
    tailwindVersion: null,
  };

  if (pkg) {
    metadata.dependencies = pkg.dependencies || {};
    metadata.devDependencies = pkg.devDependencies || {};
    metadata.scripts = pkg.scripts || {};

    // Detect framework
    if (metadata.dependencies.next || metadata.devDependencies.next) {
      metadata.framework = "Next.js";
      metadata.nextVersion = metadata.dependencies.next || metadata.devDependencies.next;
    } else if (metadata.dependencies.react || metadata.devDependencies.react) {
      metadata.framework = "React";
    } else if (metadata.dependencies.vue || metadata.devDependencies.vue) {
      metadata.framework = "Vue";
    } else if (metadata.dependencies.express || metadata.devDependencies.express) {
      metadata.framework = "Express";
    }

    // Detect React version
    metadata.reactVersion = metadata.dependencies.react || metadata.devDependencies.react || null;

    // Detect Tailwind
    metadata.tailwindVersion =
      metadata.dependencies.tailwindcss ||
      metadata.devDependencies.tailwindcss ||
      null;
  }

  if (tsConfig) {
    metadata.typescript = true;
    metadata.languages.push("TypeScript");
  }

  // Detect languages from file extensions in workspace
  if (fs.existsSync(workspacePath)) {
    const exts = new Set();
    function scanExts(dir, depth = 0) {
      if (depth > 3) return;
      try {
        const items = fs.readdirSync(dir);
        items.forEach((item) => {
          if (item.startsWith(".") || item === "node_modules") return;
          const full = path.join(dir, item);
          try {
            const stat = fs.statSync(full);
            if (stat.isDirectory()) {
              scanExts(full, depth + 1);
            } else {
              const ext = path.extname(item).toLowerCase();
              if (ext) exts.add(ext);
            }
          } catch { /* skip unreadable */ }
        });
      } catch { /* skip unreadable dirs */ }
    }
    scanExts(workspacePath);

    if (exts.has(".tsx") || exts.has(".ts")) metadata.languages.push("TypeScript");
    if (exts.has(".jsx") || exts.has(".js")) metadata.languages.push("JavaScript");
    if (exts.has(".css")) metadata.languages.push("CSS");
    if (exts.has(".html")) metadata.languages.push("HTML");
    if (exts.has(".py")) metadata.languages.push("Python");

    // Deduplicate
    metadata.languages = [...new Set(metadata.languages)];
  }

  return metadata;
}

/**
 * Gather workspace context, identify relevant files, and compress context to avoid token bloat.
 * Phase 5: Enhanced with metadata, config analysis, and smarter file selection.
 */
function getCompressedContext(projectId, workspacePath, userPrompt, limitCount = 12) {
  const index = getProjectIndex(projectId);
  const metadata = getProjectMetadata(workspacePath);

  // Start with project metadata
  let contextText = `=== PROJECT METADATA ===\n`;
  contextText += `Framework: ${metadata.framework}\n`;
  contextText += `Languages: ${metadata.languages.join(", ") || "Unknown"}\n`;
  contextText += `TypeScript: ${metadata.typescript ? "Yes" : "No"}\n`;

  if (metadata.nextVersion) contextText += `Next.js: ${metadata.nextVersion}\n`;
  if (metadata.reactVersion) contextText += `React: ${metadata.reactVersion}\n`;
  if (metadata.tailwindVersion) contextText += `Tailwind: ${metadata.tailwindVersion}\n`;

  const deps = Object.keys(metadata.dependencies).slice(0, 15);
  if (deps.length > 0) {
    contextText += `Dependencies: ${deps.join(", ")}\n`;
  }

  if (!index) return contextText;

  // File tree overview
  const filePaths = Object.keys(index.files);
  contextText += `\n=== FILE TREE (${filePaths.length} files) ===\n`;
  filePaths.forEach((fp) => {
    contextText += `  ${fp}\n`;
  });

  // Identify relevant files based on prompt keywords
  const relevantFiles = new Set();
  const lowerPrompt = userPrompt.toLowerCase();

  // Direct filename mentions
  filePaths.forEach((filePath) => {
    const filename = filePath.split("/").pop().toLowerCase();
    const nameWithoutExt = filename.split(".").slice(0, -1).join(".");

    if (nameWithoutExt.length > 2 && lowerPrompt.includes(nameWithoutExt)) {
      relevantFiles.add(filePath);
    }
  });

  // Keyword-based matching
  const keywords = lowerPrompt
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3);

  filePaths.forEach((filePath) => {
    const lowerPath = filePath.toLowerCase();
    keywords.forEach((kw) => {
      if (lowerPath.includes(kw) && relevantFiles.size < limitCount) {
        relevantFiles.add(filePath);
      }
    });
  });

  // Entry points fallback
  if (relevantFiles.size === 0) {
    const entryPoints = [
      "src/app/page.tsx", "src/app/layout.tsx", "src/main.tsx",
      "src/App.tsx", "App.tsx", "server.js", "app.py", "index.html",
      "src/index.tsx", "src/index.js", "pages/index.tsx",
    ];
    entryPoints.forEach((entry) => {
      if (filePaths.includes(entry)) relevantFiles.add(entry);
    });
  }

  // Dependency expansion
  try {
    const graph = buildDependencyGraph(workspacePath);
    const initial = Array.from(relevantFiles);
    initial.forEach((selected) => {
      graph.edges.forEach((edge) => {
        if (edge.source === selected && relevantFiles.size < limitCount) {
          relevantFiles.add(edge.target);
        }
        if (edge.target === selected && relevantFiles.size < limitCount) {
          relevantFiles.add(edge.source);
        }
      });
    });
  } catch {
    // Ignore dependency graphing errors
  }

  // Fallback to largest files if still empty
  if (relevantFiles.size === 0) {
    const sorted = filePaths
      .map((p) => ({ path: p, lines: index.files[p].linesCount || 0 }))
      .sort((a, b) => b.lines - a.lines)
      .slice(0, Math.min(filePaths.length, limitCount));
    sorted.forEach((item) => relevantFiles.add(item.path));
  }

  // Build file content context
  const selectedPaths = Array.from(relevantFiles).slice(0, limitCount);
  contextText += `\n=== RELEVANT FILE CONTENTS ===\n`;

  selectedPaths.forEach((filePath) => {
    const fullPath = path.join(workspacePath, filePath);
    if (fs.existsSync(fullPath)) {
      try {
        const content = fs.readFileSync(fullPath, "utf8");
        // Truncate very large files to avoid token explosion
        const maxLines = 150;
        const lines = content.split("\n");
        const truncated = lines.length > maxLines
          ? lines.slice(0, maxLines).join("\n") + `\n... (truncated, ${lines.length} total lines)`
          : content;
        contextText += `\n--- File: ${filePath} ---\n${truncated}\n`;
      } catch {
        // file unreadable
      }
    }
  });

  return contextText;
}

/**
 * Read a specific file's content from the workspace.
 */
function readFileContent(workspacePath, filePath) {
  const fullPath = path.join(workspacePath, filePath);
  if (!fs.existsSync(fullPath)) return null;
  try {
    return fs.readFileSync(fullPath, "utf8");
  } catch {
    return null;
  }
}

/**
 * Read multiple files and return a map of path → content.
 */
function readMultipleFiles(workspacePath, filePaths) {
  const result = {};
  filePaths.forEach((fp) => {
    const content = readFileContent(workspacePath, fp);
    if (content !== null) {
      result[fp] = content;
    }
  });
  return result;
}

module.exports = {
  getCompressedContext,
  getProjectMetadata,
  readFileContent,
  readMultipleFiles,
};
