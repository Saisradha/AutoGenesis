const fs = require("fs");
const path = require("path");

/**
 * Handles creation of new project files and directories on disk.
 */
function createNewFile(workspacePath, filePath, content) {
  // Normalize path to prevent directory traversal
  const safePath = path.normalize(filePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(workspacePath, safePath);
  const dirPath = path.dirname(fullPath);

  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }

  fs.writeFileSync(fullPath, content, "utf8");
  return {
    path: safePath,
    fullPath,
    status: "created",
  };
}

module.exports = {
  createNewFile,
};
