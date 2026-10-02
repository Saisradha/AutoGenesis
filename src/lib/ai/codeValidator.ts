/**
 * AutoGenesis — Multi-Stack Automated Code & Architecture Validator
 *
 * Implements Non-Negotiable Rule #12: "NEVER TRUST THE LLM BLINDLY"
 * Implements Non-Negotiable Rule #16: "NO HARDCODED LANGUAGE"
 */

import { RequirementsSpec, validateStackFidelity } from "./stackDetector";
import { GeneratedFile } from "./llmProvider";

export interface ValidationIssue {
  severity: "error" | "warning";
  code: string;
  message: string;
  filePath?: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  passedChecks: string[];
}

export function validateGeneratedProject(
  spec: RequirementsSpec,
  files: GeneratedFile[]
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const passedChecks: string[] = [];

  // 1. Minimum files check
  if (!files || files.length === 0) {
    return {
      valid: false,
      issues: [{ severity: "error", code: "EMPTY_PROJECT", message: "No files generated." }],
      passedChecks: [],
    };
  }
  passedChecks.push("Non-empty project files generated");

  // 2. Stack Fidelity Check (Rule #7)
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

  // 3. Detect Empty / Stub Files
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

    // 4. Basic Syntax & Balanced Delimiters Verification
    const syntaxIssue = checkBasicDelimiters(f.path, f.content);
    if (syntaxIssue) {
      issues.push({
        severity: "error",
        code: "SYNTAX_UNBALANCED_DELIMITERS",
        message: `Syntax error in ${f.path}: ${syntaxIssue}`,
        filePath: f.path,
      });
    }
  }

  if (!issues.some((i) => i.code === "EMPTY_FILE")) {
    passedChecks.push("All files contain non-empty substantive source code");
  }

  // 5. Coherent Dependency Check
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
    } else {
      passedChecks.push("Python dependency manifest present");
    }

    // Check entrypoint
    const hasEntrypoint = filePaths.some((p) => p.endsWith("main.py") || p.endsWith("app.py") || p.endsWith("manage.py") || p.endsWith("__init__.py"));
    if (!hasEntrypoint) {
      issues.push({
        severity: "error",
        code: "MISSING_PYTHON_ENTRYPOINT",
        message: "Python project missing standard entrypoint (main.py, app.py, or manage.py).",
      });
    } else {
      passedChecks.push("Python application entrypoint identified");
    }
  }

  if (spec.language === "TypeScript" || spec.language === "JavaScript") {
    const hasPackageJson = filePaths.some((p) => p.endsWith("package.json"));
    if (!hasPackageJson && !spec.isWebFrontendOnly) {
      issues.push({
        severity: "warning",
        code: "MISSING_PACKAGE_JSON",
        message: "Node/TypeScript application should include a package.json file.",
      });
    } else if (hasPackageJson) {
      passedChecks.push("package.json present");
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
    } else {
      passedChecks.push("Java build manifest (pom.xml/gradle) present");
    }
  }

  // 6. Template Reuse Detection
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

/**
 * Basic bracket and delimiter balance verification (non-comment/non-string).
 */
function checkBasicDelimiters(filePath: string, content: string): string | null {
  // Only test C-like and JSON/JS/TS/Python languages
  const ext = filePath.split(".").pop()?.toLowerCase();
  if (!["js", "ts", "jsx", "tsx", "py", "java", "json", "c", "cpp", "rs", "go"].includes(ext || "")) {
    return null;
  }

  // Verify braces in JSON files strictly
  if (ext === "json") {
    try {
      JSON.parse(content);
      return null;
    } catch (e: any) {
      return `Invalid JSON syntax: ${e.message}`;
    }
  }

  // Simple stack counter for non-python braces
  if (ext !== "py") {
    let balanceBrace = 0;
    let balanceParen = 0;
    let inString: string | null = null;
    let escaped = false;

    for (let i = 0; i < content.length; i++) {
      const c = content[i];
      if (escaped) { escaped = false; continue; }
      if (c === "\\") { escaped = true; continue; }

      if (inString) {
        if (c === inString) inString = null;
        continue;
      }

      if (c === '"' || c === "'" || c === "`") {
        inString = c;
        continue;
      }

      if (c === "{") balanceBrace++;
      else if (c === "}") balanceBrace--;
      else if (c === "(") balanceParen++;
      else if (c === ")") balanceParen--;

      if (balanceBrace < 0) return "Unexpected closing brace '}' without opening brace.";
      if (balanceParen < 0) return "Unexpected closing parenthesis ')' without opening parenthesis.";
    }

    if (balanceBrace > 0) return `Unclosed opening brace '{' (missing ${balanceBrace} closing braces).`;
    if (balanceParen > 0) return `Unclosed opening parenthesis '(' (missing ${balanceParen} closing parentheses).`;
  }

  return null;
}
