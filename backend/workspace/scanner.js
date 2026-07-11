const fs = require("fs");
const path = require("path");

/**
 * Scan a directory to inspect languages, structure, and configuration files.
 */
function scanWorkspace(workspacePath) {
  if (!fs.existsSync(workspacePath)) {
    return null;
  }

  const result = {
    framework: "Unknown",
    languages: [],
    entryPoints: [],
    dependencies: {},
    fileCount: 0,
    folderCount: 0,
    structure: [],
  };

  const languageExtensions = {
    js: "JavaScript",
    jsx: "JavaScript React",
    ts: "TypeScript",
    tsx: "TypeScript React",
    py: "Python",
    java: "Java",
    c: "C",
    cpp: "C++",
    go: "Go",
    php: "PHP",
    html: "HTML",
    css: "CSS",
    scss: "SCSS",
    json: "JSON",
    yaml: "YAML",
    yml: "YAML",
    sql: "SQL",
    md: "Markdown",
    sh: "Shell Script",
  };

  const languagesFound = new Set();

  function scan(dir, relativePath = "") {
    const items = fs.readdirSync(dir);
    
    items.forEach((item) => {
      const fullPath = path.join(dir, item);
      const relPath = relativePath ? `${relativePath}/${item}` : item;
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {
        if (item === ".git" || item === "node_modules" || item === ".next") return;
        result.folderCount++;
        result.structure.push({ path: relPath, type: "dir" });
        scan(fullPath, relPath);
      } else {
        result.fileCount++;
        result.structure.push({ path: relPath, type: "file" });

        // Language detection
        const ext = item.split(".").pop()?.toLowerCase();
        if (ext && languageExtensions[ext]) {
          languagesFound.add(languageExtensions[ext]);
        }

        // Common Entry points
        const commonEntries = [
          "index.html",
          "src/main.tsx",
          "src/index.tsx",
          "src/App.tsx",
          "src/app/page.tsx",
          "server.js",
          "index.js",
          "app.py",
          "Main.java",
          "main.go",
        ];
        if (commonEntries.includes(relPath)) {
          result.entryPoints.push(relPath);
        }
      }
    });
  }

  scan(workspacePath);
  result.languages = Array.from(languagesFound);

  // Framework & Dependency Detection
  const pkgPath = path.join(workspacePath, "package.json");
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      result.dependencies = allDeps;

      if (allDeps["next"]) {
        result.framework = "Next.js";
      } else if (allDeps["react"]) {
        result.framework = "React";
      } else if (allDeps["express"]) {
        result.framework = "Node.js (Express)";
      } else {
        result.framework = "Node.js";
      }
    } catch (e) {
      console.warn("Failed to parse package.json during scan:", e.message);
    }
  }

  const reqTxtPath = path.join(workspacePath, "requirements.txt");
  if (fs.existsSync(reqTxtPath)) {
    try {
      const lines = fs.readFileSync(reqTxtPath, "utf8").split("\n");
      lines.forEach((line) => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) return;
        const [name, version] = trimmed.split("==");
        result.dependencies[name] = version || "latest";
      });
      result.framework = "Python (pip)";
    } catch (e) {
      console.warn("Failed to parse requirements.txt during scan:", e.message);
    }
  }

  return result;
}

module.exports = {
  scanWorkspace,
};
