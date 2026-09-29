import { describe, it, expect } from "vitest";
import { validateProjectRelevance } from "./semanticValidator";
import { synthesizeDomainProject } from "./domainEngine";

describe("Semantic Quality & Relevance Validator", () => {
  it("approves genuine car showcase project synthesized from prompt", () => {
    const prompt = "Generate me a cars website for the cars showcase.";
    const project = synthesizeDomainProject(prompt);

    const validation = validateProjectRelevance(prompt, project);

    expect(validation.valid).toBe(true);
    expect(validation.score).toBeGreaterThanOrEqual(90);
    expect(validation.domain).toBe("automotive");
    expect(validation.issues.length).toBe(0);
  });

  it("detects and rejects project contaminated with Module Alpha or Telemetry", () => {
    const prompt = "Generate me a cars website for the cars showcase.";
    const contaminatedProject = {
      projectName: "Cars-Website-Cars",
      description: "Cars Website Cars Module Alpha and Telemetry & Performance Monitor",
      steps: ["Step 1"],
      files: [
        {
          path: "index.html",
          content: "<!DOCTYPE html><html><body><h1>Cars Website Cars Module Alpha</h1><p>Interactive Control Center</p></body></html>",
        },
        {
          path: "style.css",
          content: "body { background: #000; }",
        },
        {
          path: "script.js",
          content: "console.log('Telemetry & Performance Monitor');",
        },
      ],
    };

    const validation = validateProjectRelevance(prompt, contaminatedProject);

    expect(validation.valid).toBe(false);
    expect(validation.issues.some((i) => i.code === "GENERIC_PLACEHOLDER_CONTAMINATION")).toBe(true);
  });

  it("detects domain mismatch when a car website prompt returns unrelated non-car content", () => {
    const prompt = "Generate me a cars website for the cars showcase.";
    const unrelatedProject = {
      projectName: "Generic-Notes",
      description: "Simple note taking app",
      steps: ["Step 1"],
      files: [
        {
          path: "index.html",
          content: "<!DOCTYPE html><html><body><h1>Notes App</h1><textarea></textarea></body></html>",
        },
      ],
    };

    const validation = validateProjectRelevance(prompt, unrelatedProject);

    expect(validation.valid).toBe(false);
    expect(validation.issues.some((i) => i.code === "DOMAIN_MISMATCH")).toBe(true);
  });
});
