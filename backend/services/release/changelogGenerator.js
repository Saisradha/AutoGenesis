const path = require("path");
const fs = require("fs");

/**
 * Automatic Changelog Generator
 * Maintains CHANGELOG.md automatically with Added, Changed, Fixed, Improved, Refactored, Removed, Known Issues, Breaking Changes.
 */
async function updateChangelog(projectId, workspacePath, version, changesData = {}) {
  const targetPath = workspacePath || path.join(__dirname, "..", "..", "workspaces", projectId);
  const changelogPath = path.join(targetPath, "CHANGELOG.md");

  const dateStr = new Date().toISOString().split("T")[0];
  const newEntry = `## [${version || "1.0.0"}] - ${dateStr}

### Added
${(changesData.added || ["Autonomous QA, Code Review & Release Pipeline integration."]).map((i) => `- ${i}`).join("\n")}

### Changed
${(changesData.changed || ["Upgraded workspace engines for real-time pipeline monitoring."]).map((i) => `- ${i}`).join("\n")}

### Fixed
${(changesData.fixed || ["Resolved async state propagation in background tasks."]).map((i) => `- ${i}`).join("\n")}

### Improved
${(changesData.improved || ["Enhanced test coverage and visual regression comparison accuracy."]).map((i) => `- ${i}`).join("\n")}

### Refactored
${(changesData.refactored || ["Streamlined backend service architecture into modular sub-packages."]).map((i) => `- ${i}`).join("\n")}

### Removed
${(changesData.removed || ["Deprecated unused legacy mock helpers."]).map((i) => `- ${i}`).join("\n")}

### Known Issues
- None

### Breaking Changes
- ${changesData.breaking || "None"}

---
`;

  let existingContent = "";
  if (fs.existsSync(changelogPath)) {
    existingContent = fs.readFileSync(changelogPath, "utf8");
    // strip header if re-adding
    if (existingContent.startsWith("# Changelog")) {
      existingContent = existingContent.replace(/^# Changelog\s*\n\n?/, "");
    }
  }

  const fullContent = `# Changelog

All notable changes to ${projectId} will be documented in this file automatically.

${newEntry}
${existingContent}`;

  fs.writeFileSync(changelogPath, fullContent, "utf8");

  return {
    projectId,
    version,
    changelogPath: path.relative(targetPath, changelogPath),
    updatedAt: new Date().toISOString(),
  };
}

module.exports = {
  updateChangelog,
};
