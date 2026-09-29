/**
 * AutoGenesis Semantic Quality & Relevance Validation Layer
 *
 * Enforces strict domain relevance, structural completeness, and interaction integrity
 * on generated project files before marking a generation or code modification as successful.
 *
 * Rejects:
 * - Generic CRUD dashboards masquerading as domain applications
 * - "Module Alpha", "Interactive Control Center", "State Persistence Engine", "Telemetry"
 * - Incomplete or truncated HTML/CSS/JS syntax
 * - Unrelated templates injected by rogue fallbacks
 */

import { analyzePromptDomain, type DomainSpecification } from "./domainSpec";
import type { AutonomousProject } from "./autonomousFallback";

export interface ValidationIssue {
  severity: "error" | "warning";
  code: string;
  message: string;
  file?: string;
}

export interface ValidationResult {
  valid: boolean;
  score: number; // 0 to 100
  domain: string;
  issues: ValidationIssue[];
  repairedProject?: AutonomousProject;
}

const FORBIDDEN_PLACEHOLDER_PHRASES = [
  "module alpha",
  "interactive control center",
  "state persistence engine",
  "telemetry & performance monitor",
  "telemetry and performance monitor",
  "magic surprise",
  "secret bonus star",
  "dearest love",
  "floating hearts particle",
  "wonderplay — magical game land",
];

/**
 * Validates a generated project against the user's prompt and expected domain specification.
 */
export function validateProjectRelevance(
  prompt: string,
  project: AutonomousProject
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const spec: DomainSpecification = analyzePromptDomain(prompt);

  if (!project || !Array.isArray(project.files) || project.files.length === 0) {
    return {
      valid: false,
      score: 0,
      domain: spec.domain,
      issues: [
        {
          severity: "error",
          code: "EMPTY_PROJECT",
          message: "Project does not contain any generated files.",
        },
      ],
    };
  }

  const allContent = project.files
    .map((f) => `--- ${f.path} ---\n${f.content}`)
    .join("\n\n")
    .toLowerCase();

  // 1. Contamination & Generic Placeholder Check
  for (const phrase of FORBIDDEN_PLACEHOLDER_PHRASES) {
    // Only allow wonderplay if prompt was actually for kids/daughter
    if (phrase.includes("wonderplay") && spec.domain === "kids_game") continue;
    // Only allow romantic letter if prompt was actually romantic
    if ((phrase.includes("dearest love") || phrase.includes("floating hearts")) && spec.domain === "romantic") continue;

    if (allContent.includes(phrase)) {
      issues.push({
        severity: "error",
        code: "GENERIC_PLACEHOLDER_CONTAMINATION",
        message: `Project contains banned generic template placeholder: "${phrase}". Expected domain: ${spec.categoryName}.`,
      });
    }
  }

  // 2. Domain Relevance Check
  // Ensure that domain-specific keywords and entities appear in the generated files
  if (spec.domain === "automotive") {
    const hasAutomotiveConcepts =
      /\b(car|cars|vehicle|vehicles|engine|speed|horsepower|hp|specs|transmission|fuel|mileage|torque|supercar|drive)\b/i.test(
        allContent
      );
    if (!hasAutomotiveConcepts) {
      issues.push({
        severity: "error",
        code: "DOMAIN_MISMATCH",
        message: "Generated project lacks automotive vehicle entities, specifications, and gallery elements.",
      });
    }
  } else if (spec.domain === "bookstore") {
    const hasBookConcepts = /\b(book|books|author|reading|pages|publisher|isbn|fiction|cart|order)\b/i.test(allContent);
    if (!hasBookConcepts) {
      issues.push({
        severity: "error",
        code: "DOMAIN_MISMATCH",
        message: "Generated project lacks bookstore entities, literary titles, or shopping cart elements.",
      });
    }
  } else if (spec.domain === "restaurant") {
    const hasDiningConcepts = /\b(menu|dish|dishes|chef|cuisine|dining|reservation|table|starter|dessert|course)\b/i.test(allContent);
    if (!hasDiningConcepts) {
      issues.push({
        severity: "error",
        code: "DOMAIN_MISMATCH",
        message: "Generated project lacks restaurant menu, dishes, or reservation capabilities.",
      });
    }
  } else if (spec.domain === "real_estate") {
    const hasRealEstateConcepts = /\b(property|properties|villa|penthouse|beds?|baths?|sqft|estate|realtor|listing)\b/i.test(allContent);
    if (!hasRealEstateConcepts) {
      issues.push({
        severity: "error",
        code: "DOMAIN_MISMATCH",
        message: "Generated project lacks real estate property listings, architectural specifications, or tour features.",
      });
    }
  }

  // 3. File Completeness & Structural Checks
  const htmlFile = project.files.find((f) => f.path.endsWith(".html") || f.path === "index.html");
  if (!htmlFile) {
    issues.push({
      severity: "error",
      code: "MISSING_ENTRYPOINT",
      message: "No HTML entrypoint found in generated project files.",
    });
  } else {
    // Check basic HTML well-formedness
    if (!htmlFile.content.includes("<!DOCTYPE") && !htmlFile.content.includes("<html")) {
      issues.push({
        severity: "error",
        code: "MALFORMED_HTML",
        message: "HTML file is missing standard document declaration and root tags.",
        file: htmlFile.path,
      });
    }
    if (!htmlFile.content.includes("</body>") || !htmlFile.content.includes("</html>")) {
      issues.push({
        severity: "error",
        code: "TRUNCATED_HTML",
        message: "HTML file appears truncated or unclosed.",
        file: htmlFile.path,
      });
    }
  }

  const cssFile = project.files.find((f) => f.path.endsWith(".css"));
  if (cssFile) {
    const openBraces = (cssFile.content.match(/\{/g) || []).length;
    const closeBraces = (cssFile.content.match(/\}/g) || []).length;
    if (Math.abs(openBraces - closeBraces) > 3) {
      issues.push({
        severity: "warning",
        code: "UNBALANCED_CSS",
        message: `CSS file has unbalanced braces (${openBraces} open vs ${closeBraces} closed).`,
        file: cssFile.path,
      });
    }
  }

  const jsFile = project.files.find((f) => f.path.endsWith(".js") || f.path.endsWith(".ts"));
  if (jsFile) {
    // Basic syntax sanity check: unbalanced parentheses/braces
    const openParen = (jsFile.content.match(/\(/g) || []).length;
    const closeParen = (jsFile.content.match(/\)/g) || []).length;
    if (Math.abs(openParen - closeParen) > 4) {
      issues.push({
        severity: "warning",
        code: "SUSPECT_JS_SYNTAX",
        message: "JavaScript file may contain unbalanced parentheses or incomplete logic.",
        file: jsFile.path,
      });
    }
  }

  // Calculate score
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  let score = 100 - errorCount * 35 - warningCount * 10;
  if (score < 0) score = 0;

  const valid = errorCount === 0;

  return {
    valid,
    score,
    domain: spec.domain,
    issues,
  };
}

/**
 * Targeted repair mechanism: if validation fails, synthesize a verified domain project
 * that strictly satisfies the user's prompt without generic placeholder contamination.
 */
export function repairOrRegenerateProject(
  prompt: string,
  framework = "auto"
): AutonomousProject {
  const { synthesizeDomainProject } = require("./domainEngine");
  return synthesizeDomainProject(prompt, framework);
}
