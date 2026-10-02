/**
 * AutoGenesis — Backend Multi-Stack Automated Code Validator
 *
 * Implements Non-Negotiable Rules #12 and #16 on the backend.
 */

const { validateStackFidelity } = require("./stackDetector");

function validateGeneratedProject(spec, files) {
  const issues = [];
  const passedChecks = [];

  if (!files || files.length === 0) {
    return {
      valid: false,
      issues: [{ severity: "error", code: "EMPTY_PROJECT", message: "No files generated." }],
      passedChecks: [],
    };
  }
  passedChecks.push("Non-empty project files generated");

  // Stack Fidelity Check
  const stackVal = validateStackFidelity(spec, files);
  if (!stackVal.valid) {
    stackVal.issues.forEach((issue) => {
      issues.push({
        severity: "error",
        code: "STACK_FIDELITY_MISMATCH",
        message: issue,
      });
    });
  } else {
    passedChecks.push(`Stack fidelity confirmed for ${spec.language} (${spec.backend || spec.frontend || "Core"})`);
  }

  // Detect Empty / Stub Files
  for (const f of files) {
    const trimmed = (f.content || "").trim();
    if (trimmed.length === 0) {
      issues.push({
        severity: "error",
        code: "EMPTY_FILE",
        message: `File ${f.path} is completely empty.`,
        filePath: f.path,
      });
    } else if (trimmed.length < 25 && (trimmed.includes("TODO") || trimmed.includes("pass") || trimmed.includes("..."))) {
      issues.push({
        severity: "warning",
        code: "STUB_FILE",
        message: `File ${f.path} appears to be an unfulfilled stub.`,
        filePath: f.path,
      });
    }
  }

  const filePaths = files.map((f) => f.path.toLowerCase());
  const allContent = files.map((f) => f.content).join("\n");

  if (spec.language === "Python") {
    const hasReqs = filePaths.some((p) => p.includes("requirements.txt") || p.includes("pyproject.toml") || p.includes("pipfile"));
    if (!hasReqs) {
      issues.push({
        severity: "warning",
        code: "MISSING_PYTHON_DEPENDENCY_FILE",
        message: "Python projects should include a requirements.txt or pyproject.toml specifying dependencies.",
      });
    }

    const hasEntrypoint = filePaths.some((p) => p.endsWith("main.py") || p.endsWith("app.py") || p.endsWith("manage.py") || p.endsWith("__init__.py"));
    if (!hasEntrypoint) {
      issues.push({
        severity: "error",
        code: "MISSING_PYTHON_ENTRYPOINT",
        message: "Python project missing standard entrypoint (main.py, app.py, or manage.py).",
      });
    }
  }

  if (spec.language === "Java") {
    const hasBuildFile = filePaths.some((p) => p.endsWith("pom.xml") || p.endsWith("build.gradle"));
    if (!hasBuildFile) {
      issues.push({
        severity: "error",
        code: "MISSING_JAVA_BUILD_FILE",
        message: "Java project missing build manifest (pom.xml or build.gradle).",
      });
    }
  }

  // Template Reuse Detection
  const suspiciousTemplates = [
    { name: "Apex Motors", regex: /Apex Motors|Apex-Motors/i },
    { name: "Mirchi Movies", regex: /Mirchi Movies|Movie Screening/i },
    { name: "Bookstore Generic", regex: /Novels & Literature Corner/i },
  ];

  for (const t of suspiciousTemplates) {
    if (t.regex.test(allContent) && !spec.domain.includes(t.name.toLowerCase().split(" ")[0])) {
      issues.push({
        severity: "error",
        code: "TEMPLATE_REUSE_DETECTED",
        message: `Accidental template reuse detected: "${t.name}" content found in unrelated project for domain "${spec.domain}".`,
      });
    }
  }

  const hasErrors = issues.some((i) => i.severity === "error");
  return {
    valid: !hasErrors,
    issues,
    passedChecks,
  };
}

module.exports = {
  validateGeneratedProject,
};
