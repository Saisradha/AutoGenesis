import { describe, it, expect } from "vitest";
import { extractRequirements, validateStackFidelity } from "@/lib/ai/stackDetector";

describe("Stack Detection & Requirements Extraction", () => {
  it("extracts Python FastAPI with PostgreSQL, JWT, React", () => {
    const spec = extractRequirements("Build a Python FastAPI backend with PostgreSQL, JWT authentication and a React frontend");
    expect(spec.language).toBe("Python");
    expect(spec.backend).toBe("FastAPI");
    expect(spec.database).toBe("PostgreSQL");
    expect(spec.authentication).toBe("JWT");
    expect(spec.frontend).toBe("React");
  });

  it("extracts Django with PostgreSQL", () => {
    const spec = extractRequirements("Build a Django e-commerce application with PostgreSQL");
    expect(spec.language).toBe("Python");
    expect(spec.backend).toBe("Django");
    expect(spec.database).toBe("PostgreSQL");
    expect(spec.domain).toBe("e-commerce");
  });

  it("extracts Flask REST API", () => {
    const spec = extractRequirements("Build a Flask REST API for weather");
    expect(spec.language).toBe("Python");
    expect(spec.backend).toBe("Flask");
  });

  it("extracts Next.js SaaS dashboard", () => {
    const spec = extractRequirements("Build a Next.js SaaS dashboard");
    expect(spec.language).toBe("TypeScript");
    expect(spec.frontend).toBe("Next.js");
  });

  it("extracts Java Spring Boot application", () => {
    const spec = extractRequirements("Build a Java Spring Boot application");
    expect(spec.language).toBe("Java");
    expect(spec.backend).toBe("Spring Boot");
  });

  it("fails stack fidelity when HTML/CSS/JS is returned for Python request", () => {
    const spec = extractRequirements("Build a Python FastAPI task manager");
    const fakeHtmlFiles = [
      { path: "index.html", content: "<!DOCTYPE html><html><body>Task Manager</body></html>" },
      { path: "style.css", content: "body { background: #000; }" },
      { path: "script.js", content: "console.log('init');" },
    ];
    const validation = validateStackFidelity(spec, fakeHtmlFiles);
    expect(validation.valid).toBe(false);
    expect(validation.issues.some((i) => i.includes("NO .py files"))).toBe(true);
  });

  it("detects template hijacking when Apex Motors is returned for weather prompt", () => {
    const spec = extractRequirements("Build a Python weather API");
    const hijackedFiles = [
      { path: "app.py", content: "from fastapi import FastAPI\n# Apex Motors Showcase" },
    ];
    const validation = validateStackFidelity(spec, hijackedFiles);
    expect(validation.valid).toBe(false);
    expect(validation.issues.some((i) => i.includes("Apex Motors"))).toBe(true);
  });

  it("passes stack fidelity when valid Python FastAPI files are provided", () => {
    const spec = extractRequirements("Build a Python FastAPI task manager with PostgreSQL");
    const validFiles = [
      { path: "main.py", content: "from fastapi import FastAPI\napp = FastAPI()\n# postgresql asyncpg" },
      { path: "requirements.txt", content: "fastapi>=0.100.0\nuvicorn>=0.23.0\nasyncpg\nsqlalchemy" },
    ];
    const validation = validateStackFidelity(spec, validFiles);
    expect(validation.valid).toBe(true);
    expect(validation.issues.length).toBe(0);
  });
});
