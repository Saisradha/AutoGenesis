/**
 * AutoGenesis — Stack Detection & Requirements Extraction Engine
 *
 * Implements Non-Negotiable Rules #6 and #7:
 * - Requirements Extraction Stage: Extracts structured internal spec from user prompt.
 * - Stack Fidelity: Explicit user requirements (Python, Django, FastAPI, Next.js, Spring Boot, etc.)
 *   strictly dictate the project architecture, file extensions, and dependencies.
 */

export interface RequirementsSpec {
  language: string;
  framework?: string;
  backend?: string;
  frontend?: string;
  database?: string;
  authentication?: string;
  domain: string;
  features: string[];
  ui: {
    responsive: boolean;
    dashboard: boolean;
    modernTheme: boolean;
  };
  expectedExtensions: string[];
  requiredKeywords: string[];
  forbiddenExtensions: string[];
  isWebFrontendOnly: boolean;
}

export function extractRequirements(prompt: string, frameworkHint?: string): RequirementsSpec {
  const p = (prompt || "").toLowerCase();
  const hint = (frameworkHint || "").toLowerCase();

  // 1. Language Detection
  let language = "JavaScript"; // Default fallback if unspecified
  if (p.includes("python") || p.includes("fastapi") || p.includes("django") || p.includes("flask")) {
    language = "Python";
  } else if (p.includes("java ") || p.includes("java\n") || p.includes("spring boot") || p.includes("spring-boot")) {
    language = "Java";
  } else if (p.includes("typescript") || p.includes("next.js") || p.includes("nextjs") || p.includes("nest.js") || p.includes("nestjs") || hint.includes("next") || hint.includes("typescript")) {
    language = "TypeScript";
  } else if (p.includes("golang") || p.includes("go lang") || /\bgo\b/.test(p) && (p.includes("gin") || p.includes("fiber") || p.includes("backend") || p.includes("api"))) {
    language = "Go";
  } else if (p.includes("rust") || p.includes("actix") || p.includes("axum") || p.includes("rocket")) {
    language = "Rust";
  } else if (p.includes("c#") || p.includes(".net") || p.includes("asp.net")) {
    language = "C#";
  } else if (p.includes("php") || p.includes("laravel") || p.includes("symfony")) {
    language = "PHP";
  } else if (p.includes("ruby") || p.includes("rails")) {
    language = "Ruby";
  } else if (p.includes("react") || p.includes("vue") || p.includes("angular") || p.includes("node") || p.includes("express")) {
    language = p.includes("typescript") || hint.includes("typescript") ? "TypeScript" : "JavaScript";
  }

  // 2. Backend Detection
  let backend: string | undefined = undefined;
  if (p.includes("fastapi")) backend = "FastAPI";
  else if (p.includes("django")) backend = "Django";
  else if (p.includes("flask")) backend = "Flask";
  else if (p.includes("spring boot") || p.includes("spring-boot")) backend = "Spring Boot";
  else if (p.includes("nestjs") || p.includes("nest.js")) backend = "NestJS";
  else if (p.includes("express")) backend = "Express";
  else if (p.includes("laravel")) backend = "Laravel";
  else if (p.includes("rails")) backend = "Ruby on Rails";
  else if (p.includes("gin")) backend = "Gin";
  else if (p.includes("actix")) backend = "Actix";
  else if (language === "Python" && (p.includes("api") || p.includes("backend") || p.includes("rest"))) {
    backend = "FastAPI";
  }

  // 3. Frontend Detection
  let frontend: string | undefined = undefined;
  if (p.includes("next.js") || p.includes("nextjs") || hint.includes("next")) frontend = "Next.js";
  else if (p.includes("react native")) frontend = "React Native";
  else if (p.includes("react") || hint.includes("react")) frontend = "React";
  else if (p.includes("vue")) frontend = "Vue";
  else if (p.includes("angular")) frontend = "Angular";
  else if (p.includes("svelte")) frontend = "Svelte";
  else if (p.includes("html") || p.includes("vanilla") || (!backend && language === "JavaScript")) {
    frontend = "HTML/CSS/JS";
  }

  // 4. Database Detection
  let database: string | undefined = undefined;
  if (p.includes("postgres") || p.includes("postgresql")) database = "PostgreSQL";
  else if (p.includes("mysql")) database = "MySQL";
  else if (p.includes("sqlite")) database = "SQLite";
  else if (p.includes("mongo") || p.includes("mongodb")) database = "MongoDB";
  else if (p.includes("redis")) database = "Redis";
  else if (p.includes("supabase")) database = "Supabase";

  // 5. Authentication Detection
  let authentication: string | undefined = undefined;
  if (p.includes("jwt") || p.includes("token")) authentication = "JWT";
  else if (p.includes("oauth") || p.includes("google login") || p.includes("github login")) authentication = "OAuth";
  else if (p.includes("session") || p.includes("cookie")) authentication = "Session";
  else if (p.includes("auth") || p.includes("login") || p.includes("signup")) authentication = "Auth";

  // 6. Domain Extraction
  let domain = "general-application";
  if (p.includes("task") || p.includes("todo")) domain = "task-management";
  else if (p.includes("e-commerce") || p.includes("ecommerce") || p.includes("shop") || p.includes("store")) domain = "e-commerce";
  else if (p.includes("blog") || p.includes("article") || p.includes("cms")) domain = "blog-publishing";
  else if (p.includes("expense") || p.includes("budget") || p.includes("finance")) domain = "finance-tracking";
  else if (p.includes("chat") || p.includes("messaging")) domain = "messaging";
  else if (p.includes("weather")) domain = "weather-service";
  else if (p.includes("portfolio")) domain = "portfolio";

  // 7. Features Extraction
  const features: string[] = [];
  if (authentication) features.push("Authentication & Authorization (" + authentication + ")");
  if (database) features.push("Database Persistence (" + database + ")");
  if (p.includes("crud") || p.includes("create") || p.includes("manage")) features.push("CRUD Operations");
  if (p.includes("analytics") || p.includes("chart") || p.includes("stats")) features.push("Analytics & Metrics");
  if (p.includes("search") || p.includes("filter")) features.push("Search & Filtering");
  if (p.includes("api") || backend) features.push("REST API Endpoints");

  // 8. Expected File Extensions and Constraints
  const expectedExtensions: string[] = [];
  const forbiddenExtensions: string[] = [];
  const requiredKeywords: string[] = [];

  if (language === "Python") {
    expectedExtensions.push(".py");
    requiredKeywords.push("def ", "import ");
    if (backend === "FastAPI") requiredKeywords.push("fastapi", "FastAPI");
    if (backend === "Django") requiredKeywords.push("django");
    if (backend === "Flask") requiredKeywords.push("flask", "Flask");
    // If user explicitly asks for a Python project without frontend, plain HTML should not be the sole deliverable
    if (!frontend || frontend === "HTML/CSS/JS") {
      // Must not generate purely HTML without Python files
    }
  } else if (language === "Java") {
    expectedExtensions.push(".java");
    requiredKeywords.push("class ", "public ");
    if (backend === "Spring Boot") requiredKeywords.push("springframework", "SpringBootApplication");
  } else if (language === "Go") {
    expectedExtensions.push(".go");
    requiredKeywords.push("package ", "func ");
  } else if (language === "Rust") {
    expectedExtensions.push(".rs");
    requiredKeywords.push("fn ", "pub ");
  } else if (language === "TypeScript") {
    expectedExtensions.push(".ts", ".tsx");
  } else {
    expectedExtensions.push(".js", ".jsx", ".html");
  }

  const isWebFrontendOnly = !backend && (language === "JavaScript" || language === "TypeScript") && !language.includes("Python") && !language.includes("Java");

  return {
    language,
    framework: backend || frontend || (hint !== "auto" && hint ? hint : undefined),
    backend,
    frontend,
    database,
    authentication,
    domain,
    features,
    ui: {
      responsive: true,
      dashboard: p.includes("dashboard") || p.includes("analytics"),
      modernTheme: true,
    },
    expectedExtensions,
    requiredKeywords,
    forbiddenExtensions,
    isWebFrontendOnly,
  };
}

export function validateStackFidelity(
  spec: RequirementsSpec,
  files: Array<{ path: string; content: string }>
): { valid: boolean; issues: string[] } {
  const issues: string[] = [];

  if (!files || files.length === 0) {
    return { valid: false, issues: ["No files were generated."] };
  }

  const filePaths = files.map((f) => f.path.toLowerCase());
  const allContent = files.map((f) => f.content).join("\n");

  // Rule #7: Language fidelity checks
  if (spec.language === "Python") {
    const hasPythonFiles = files.some((f) => f.path.endsWith(".py"));
    if (!hasPythonFiles) {
      issues.push(`Stack Mismatch: Prompt requested Python (${spec.backend || "Python"}), but NO .py files were generated.`);
    }

    if (spec.backend === "FastAPI") {
      const hasFastApi = /fastapi/i.test(allContent);
      if (!hasFastApi) {
        issues.push("Stack Mismatch: Prompt requested FastAPI, but 'fastapi' was not found in generated code/requirements.");
      }
    } else if (spec.backend === "Django") {
      const hasDjango = /django/i.test(allContent) || filePaths.some((p) => p.includes("manage.py") || p.includes("settings.py"));
      if (!hasDjango) {
        issues.push("Stack Mismatch: Prompt requested Django, but no Django configuration or files were generated.");
      }
    } else if (spec.backend === "Flask") {
      const hasFlask = /flask/i.test(allContent);
      if (!hasFlask) {
        issues.push("Stack Mismatch: Prompt requested Flask, but 'flask' was not found in generated code.");
      }
    }

    // Prohibit HTML-only generation when Python was requested
    const nonMdFiles = files.filter((f) => !f.path.endsWith(".md"));
    const onlyHtmlCssJs = nonMdFiles.every((f) => f.path.endsWith(".html") || f.path.endsWith(".css") || f.path.endsWith(".js"));
    if (onlyHtmlCssJs) {
      issues.push("Stack Mismatch: Plain HTML/CSS/JS was generated instead of requested Python application.");
    }
  }

  if (spec.language === "Java") {
    const hasJavaFiles = files.some((f) => f.path.endsWith(".java"));
    if (!hasJavaFiles) {
      issues.push("Stack Mismatch: Prompt requested Java, but NO .java files were generated.");
    }
    if (spec.backend === "Spring Boot") {
      const hasSpring = /springframework/i.test(allContent) || /springboot/i.test(allContent) || filePaths.some((p) => p.includes("pom.xml") || p.includes("build.gradle"));
      if (!hasSpring) {
        issues.push("Stack Mismatch: Prompt requested Spring Boot, but no Spring dependencies or annotations were found.");
      }
    }
  }

  if (spec.frontend === "Next.js") {
    const hasNextStructure = filePaths.some((p) => p.includes("page.tsx") || p.includes("page.jsx") || p.includes("layout.tsx") || p.includes("app/") || p.includes("pages/"));
    if (!hasNextStructure) {
      issues.push("Stack Mismatch: Prompt requested Next.js, but no Next.js App/Pages Router files were generated.");
    }
  }

  if (spec.frontend === "React") {
    const hasReactFiles = filePaths.some((p) => p.endsWith(".tsx") || p.endsWith(".jsx") || p.includes("app.tsx") || p.includes("app.jsx"));
    const hasReactContent = /from ["']react["']|require\(["']react["']\)/i.test(allContent) || /import React/i.test(allContent) || /useState|useEffect/i.test(allContent);
    if (!hasReactFiles && !hasReactContent) {
      issues.push("Stack Mismatch: Prompt requested React, but no React components (JSX/TSX) or imports were generated.");
    }
  }

  if ((spec.language === "JavaScript" || spec.language === "TypeScript") && !spec.backend) {
    const nonMdFiles = files.filter((f) => !f.path.endsWith(".md"));
    const onlyBackendOther = nonMdFiles.length > 0 && nonMdFiles.every((f) => f.path.endsWith(".py") || f.path.endsWith(".java"));
    if (onlyBackendOther) {
      issues.push(`Stack Mismatch: Prompt requested ${spec.language} (${spec.frontend || "Frontend"}), but received non-JS/TS backend files.`);
    }
  }

  // Database verification
  if (spec.database === "PostgreSQL") {
    const mentionsPostgres = /postgres/i.test(allContent) || /psycopg/i.test(allContent) || /asyncpg/i.test(allContent) || /pg/i.test(allContent) || /sqlalchemy/i.test(allContent);
    if (!mentionsPostgres) {
      issues.push("Requirement Warning: PostgreSQL was requested, but no PostgreSQL driver, connection, or schema references were found.");
    }
  }

  // Check for dummy stubs or template hijacking
  const hasApexCarShowcase = filePaths.some((p) => p.includes("apex")) || /Apex Motors/i.test(allContent);
  if (hasApexCarShowcase && !/car|motors|dealership/i.test(spec.domain)) {
    issues.push("Template Hijack Detected: 'Apex Motors' automotive template was erroneously returned.");
  }

  const hasMovieScreening = /Mirchi Movies|Movie Screening/i.test(allContent);
  if (hasMovieScreening && !/movie|cinema|theatre/i.test(spec.domain)) {
    issues.push("Template Hijack Detected: 'Movie Screening' template was erroneously returned.");
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}
