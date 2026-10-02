/**
 * AutoGenesis — Backend Stack Detection & Requirements Extraction Engine
 *
 * Implements Non-Negotiable Rules #6 and #7 on the backend.
 */

function extractRequirements(prompt, frameworkHint) {
  const p = (prompt || "").toLowerCase();
  const hint = (frameworkHint || "").toLowerCase();

  // 1. Language Detection
  let language = "JavaScript";
  if (p.includes("python") || p.includes("fastapi") || p.includes("django") || p.includes("flask")) {
    language = "Python";
  } else if (p.includes("java ") || p.includes("java\n") || p.includes("spring boot") || p.includes("spring-boot")) {
    language = "Java";
  } else if (p.includes("typescript") || p.includes("next.js") || p.includes("nextjs") || p.includes("nest.js") || p.includes("nestjs") || hint.includes("next") || hint.includes("typescript")) {
    language = "TypeScript";
  } else if (p.includes("golang") || p.includes("go lang") || (/\bgo\b/.test(p) && (p.includes("gin") || p.includes("fiber") || p.includes("backend") || p.includes("api")))) {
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
  let backend = undefined;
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
  let frontend = undefined;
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
  let database = undefined;
  if (p.includes("postgres") || p.includes("postgresql")) database = "PostgreSQL";
  else if (p.includes("mysql")) database = "MySQL";
  else if (p.includes("sqlite")) database = "SQLite";
  else if (p.includes("mongo") || p.includes("mongodb")) database = "MongoDB";
  else if (p.includes("redis")) database = "Redis";
  else if (p.includes("supabase")) database = "Supabase";

  // 5. Authentication Detection
  let authentication = undefined;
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
  const features = [];
  if (authentication) features.push(`Authentication & Authorization (${authentication})`);
  if (database) features.push(`Database Persistence (${database})`);
  if (p.includes("crud") || p.includes("create") || p.includes("manage")) features.push("CRUD Operations");
  if (p.includes("analytics") || p.includes("chart") || p.includes("stats")) features.push("Analytics & Metrics");
  if (p.includes("search") || p.includes("filter")) features.push("Search & Filtering");
  if (p.includes("api") || backend) features.push("REST API Endpoints");

  return {
    language,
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
    isWebFrontendOnly: !backend && (language === "JavaScript" || language === "TypeScript") && !language.includes("Python") && !language.includes("Java"),
  };
}

function validateStackFidelity(spec, files) {
  const issues = [];
  if (!files || files.length === 0) {
    return { valid: false, issues: ["No files were generated."] };
  }

  const filePaths = files.map((f) => f.path.toLowerCase());
  const allContent = files.map((f) => f.content).join("\n");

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

  // Template Hijacking detection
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

module.exports = {
  extractRequirements,
  validateStackFidelity,
};
