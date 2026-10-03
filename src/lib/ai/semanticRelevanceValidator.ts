/**
 * AutoGenesis — Semantic Relevance & Contamination Detection Engine
 *
 * Implements Non-Negotiable Rules #21, #37, #38:
 * - Validates that the generated project semantically corresponds to the user's current prompt.
 * - Extracts requested domain, technology, entities, and functional concepts.
 * - Inspects generated code content and file structure to ensure high fidelity to the prompt.
 * - Detects cross-project contamination (e.g. an unrelated domain or alien entities appearing in output).
 * - Fails hard if the model hallucinates or outputs an unrelated project.
 */

import { RequirementsSpec } from "./stackDetector";

export interface SemanticRelevanceIssue {
  type: "domain_mismatch" | "technology_mismatch" | "missing_core_entity" | "contamination_detected";
  message: string;
  severity: "error" | "warning";
}

export interface SemanticRelevanceResult {
  valid: boolean;
  score: number; // 0 to 100
  domainIdentified: string;
  detectedEntities: string[];
  issues: SemanticRelevanceIssue[];
}

/**
 * Common domain keywords and distinctive signature terms
 */
const DOMAIN_SIGNATURES: Record<string, { keywords: string[]; forbiddenAcrossDomains?: string[] }> = {
  hospital: {
    keywords: ["patient", "doctor", "appointment", "clinic", "medical", "hospital", "prescription", "consultation"],
    forbiddenAcrossDomains: ["recipe", "dish", "food order", "menu item", "restaurant", "burger", "pizza"],
  },
  restaurant_food: {
    keywords: ["restaurant", "menu", "dish", "food", "order", "cuisine", "cart", "dining", "chef", "table"],
    forbiddenAcrossDomains: ["patient", "doctor", "hospital", "prescription"],
  },
  banking_finance: {
    keywords: ["account", "transaction", "balance", "transfer", "deposit", "bank", "ledger", "currency", "payment"],
  },
  ecommerce: {
    keywords: ["product", "cart", "checkout", "catalog", "price", "order", "inventory", "shipping"],
  },
  cybersecurity_logging: {
    keywords: ["log", "security", "threat", "audit", "incident", "vulnerability", "auth", "firewall", "event"],
  },
  task_management: {
    keywords: ["task", "todo", "kanban", "sprint", "project", "assignee", "priority", "status", "deadline"],
  },
  weather: {
    keywords: ["weather", "temperature", "forecast", "humidity", "wind", "climate", "celsius", "rain"],
  },
  chat_messaging: {
    keywords: ["chat", "message", "conversation", "channel", "recipient", "sender", "inbox", "realtime"],
  },
  inventory_warehouse: {
    keywords: ["inventory", "stock", "warehouse", "sku", "item", "quantity", "supplier", "reorder"],
  },
  url_shortener: {
    keywords: ["url", "shorten", "redirect", "slug", "link", "clicks", "analytics", "destination"],
  },
};

/**
 * Extracts salient technical and business tokens from the prompt.
 */
function extractPromptDomainTokens(prompt: string): string[] {
  const p = prompt.toLowerCase();
  const tokens = p
    .replace(/[^a-z0-9_\-\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !["build", "create", "make", "want", "need", "application", "website", "system", "using", "with", "this", "that", "from"].includes(w));
  return Array.from(new Set(tokens));
}

/**
 * Validates that the generated files correspond semantically to the prompt
 * and do NOT contain contamination from alien/unrelated domains.
 */
export function validateSemanticRelevance(
  prompt: string,
  spec: RequirementsSpec,
  files: Array<{ path: string; content: string }>
): SemanticRelevanceResult {
  const issues: SemanticRelevanceIssue[] = [];
  const p = prompt.toLowerCase();
  const allCodeContent = files.map((f) => `${f.path}\n${f.content}`).join("\n").toLowerCase();

  // 1. Identify primary domain expected from prompt
  let matchedDomain = "custom_software";
  for (const [domainName, signature] of Object.entries(DOMAIN_SIGNATURES)) {
    const hasDomainInPrompt = signature.keywords.some((k) => p.includes(k));
    if (hasDomainInPrompt) {
      matchedDomain = domainName;
      break;
    }
  }

  // 2. Contamination Check against forbidden domain terms
  if (matchedDomain !== "custom_software" && DOMAIN_SIGNATURES[matchedDomain]?.forbiddenAcrossDomains) {
    const forbidden = DOMAIN_SIGNATURES[matchedDomain].forbiddenAcrossDomains || [];
    for (const term of forbidden) {
      if (allCodeContent.includes(term) && !p.includes(term)) {
        issues.push({
          type: "contamination_detected",
          message: `Contamination detected: Code contains alien domain keyword '${term}' which does not belong to requested domain '${matchedDomain}'.`,
          severity: "error",
        });
        break;
      }
    }
  }

  // 3. Technical Stack Verification
  if (spec.language === "Python") {
    const hasPythonFiles = files.some((f) => f.path.endsWith(".py"));
    if (!hasPythonFiles) {
      issues.push({
        type: "technology_mismatch",
        message: `Requested Python architecture, but generated files contain 0 Python (.py) source files.`,
        severity: "error",
      });
    }
  } else if (spec.language === "Java") {
    const hasJavaFiles = files.some((f) => f.path.endsWith(".java") || f.path.includes("pom.xml") || f.path.includes("build.gradle"));
    if (!hasJavaFiles) {
      issues.push({
        type: "technology_mismatch",
        message: `Requested Java architecture, but generated files contain 0 Java files.`,
        severity: "error",
      });
    }
  }

  // 4. Domain Keyword Representation Check
  const promptTokens = extractPromptDomainTokens(prompt);
  const foundTokens = promptTokens.filter((token) => allCodeContent.includes(token));
  const detectedEntities: string[] = [];

  if (matchedDomain !== "custom_software") {
    const expectedKeywords = DOMAIN_SIGNATURES[matchedDomain].keywords;
    const foundDomainKeywords = expectedKeywords.filter((k) => allCodeContent.includes(k));
    detectedEntities.push(...foundDomainKeywords);

    if (foundDomainKeywords.length === 0 && expectedKeywords.some((k) => p.includes(k))) {
      issues.push({
        type: "domain_mismatch",
        message: `Generated code lacks any domain entities or logic for requested '${matchedDomain}' application.`,
        severity: "error",
      });
    }
  }

  // Calculate score
  const errorCount = issues.filter((i) => i.severity === "error").length;
  let score = 100;
  if (errorCount > 0) {
    score = Math.max(0, 100 - errorCount * 50);
  } else if (promptTokens.length > 0 && foundTokens.length === 0) {
    score = 60;
  }

  return {
    valid: errorCount === 0,
    score,
    domainIdentified: matchedDomain,
    detectedEntities,
    issues,
  };
}
