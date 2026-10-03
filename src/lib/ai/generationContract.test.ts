import { describe, it, expect } from "vitest";
import {
  extractAndRepairJson,
  validateGenerationContract,
} from "./generationContract";
import { extractRequirements } from "./stackDetector";

describe("Canonical Generation Contract & Schema Validator", () => {
  it("extracts clean JSON from markdown code fences", () => {
    const raw = "```json\n{\n  \"project\": {\"name\": \"TestApp\"},\n  \"files\": [{\"path\": \"index.html\", \"content\": \"<h1>Hi</h1>\"}]\n}\n```";
    const parsed = extractAndRepairJson(raw);
    expect(parsed).not.toBeNull();
    expect(parsed.project.name).toBe("TestApp");
  });

  it("repairs trailing commas and comments in JSON", () => {
    const broken = "{\n  // comments here\n  \"files\": [\n    {\"path\": \"app.js\", \"content\": \"console.log(1)\"},\n  ],\n}";
    const parsed = extractAndRepairJson(broken);
    expect(parsed).not.toBeNull();
    expect(parsed.files.length).toBe(1);
  });

  it("rejects path traversal attacks (../)", () => {
    const payload = {
      files: [
        { path: "../../etc/passwd", content: "malicious" },
      ],
    };
    const res = validateGenerationContract(payload);
    expect(res.valid).toBe(false);
    expect(res.issues[0]).toContain("Path traversal");
  });

  it("rejects duplicate file paths", () => {
    const payload = {
      files: [
        { path: "src/index.js", content: "console.log(1)" },
        { path: "src/index.js", content: "console.log(2)" },
      ],
    };
    const res = validateGenerationContract(payload);
    expect(res.valid).toBe(false);
    expect(res.issues[0]).toContain("Duplicate file path");
  });

  it("enforces Python technology stack fidelity", () => {
    const spec = extractRequirements("Build a Python FastAPI microservice for orders", "fastapi");
    const htmlPayload = {
      files: [
        { path: "index.html", content: "<h1>Web</h1>" },
        { path: "style.css", content: "body {}" },
      ],
    };
    const res = validateGenerationContract(htmlPayload, spec);
    expect(res.valid).toBe(false);
    expect(res.issues[0]).toContain("Requested language is Python, but no Python source files");
  });

  it("passes valid Python FastAPI payload", () => {
    const spec = extractRequirements("Build a Python FastAPI microservice for orders", "fastapi");
    const pyPayload = {
      files: [
        { path: "app/main.py", content: "from fastapi import FastAPI\napp = FastAPI()" },
        { path: "requirements.txt", content: "fastapi\nuvicorn" },
      ],
    };
    const res = validateGenerationContract(pyPayload, spec);
    expect(res.valid).toBe(true);
    expect(res.sanitizedProject?.files.length).toBe(2);
  });
});
