const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..", "workspaces");

function inspect(target) {
  const stat = fs.lstatSync(target, { throwIfNoEntry: false });
  if (stat && (stat.isSymbolicLink() || (stat.isFile() && stat.nlink > 1))) {
    throw new Error("Workspace links are unsupported.");
  }
  return stat;
}

function validSegment(part) {
  return part && !/[<>:"|?*\x00-\x1f]/.test(part) &&
    !/[. ]$/.test(part) && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part) &&
    !/^(?:\.git|git~\d+)$/i.test(part);
}

function getWorkspacePath(projectId) {
  if (typeof projectId !== "string" || !/^[\w-][\w.-]*$/.test(projectId) || !validSegment(projectId)) {
    throw new Error("Invalid Git workspace ID.");
  }
  inspect(root);
  const workspace = path.join(root, projectId);
  inspect(workspace);
  const metadata = inspect(path.join(workspace, ".git"));
  if (metadata && !metadata.isDirectory()) throw new Error("Expected local Git metadata.");
  return workspace;
}

function workspaceFile(workspace, name) {
  const parts = typeof name === "string" ? name.split(/[\\/]/) : [];
  if (!parts.length || !parts.every(validSegment)) throw new Error("Invalid workspace file path.");
  let target = workspace;
  for (const part of parts) {
    target = path.join(target, part);
    inspect(target);
  }
  return target;
}

module.exports = { getWorkspacePath, workspaceFile };
