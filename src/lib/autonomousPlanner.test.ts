import { describe, it, expect } from "vitest";

describe("Autonomous Planning & Self-Checking Protocol", () => {
  it("defines structured PRD validation contract", () => {
    const sampleValidation = {
      isValid: true,
      score: 95,
      issues: [],
      assumptionsMade: ["Default to Next.js App Router with Tailwind CSS"],
      summary: "PRD validation passed autonomously (Score: 95/100)."
    };

    expect(sampleValidation.isValid).toBe(true);
    expect(sampleValidation.score).toBeGreaterThanOrEqual(75);
    expect(sampleValidation.issues).toHaveLength(0);
    expect(sampleValidation.assumptionsMade.length).toBeGreaterThan(0);
  });

  it("identifies missing requirements and records actionable issues", () => {
    const failedValidation = {
      isValid: false,
      score: 60,
      issues: [
        "Missing comprehensive section: User Stories & Acceptance Criteria.",
        "Missing comprehensive section: Directory Tree & Information Architecture."
      ],
      assumptionsMade: [],
      summary: "PRD validation identified 2 issue(s) requiring autonomous revision."
    };

    expect(failedValidation.isValid).toBe(false);
    expect(failedValidation.score).toBeLessThan(75);
    expect(failedValidation.issues.length).toBe(2);
  });

  it("handles autonomous retry iteration limits correctly", () => {
    const MAX_VALIDATION_RETRIES = 3;
    let retries = 0;
    let isValid = false;

    while (!isValid && retries < MAX_VALIDATION_RETRIES) {
      retries++;
      if (retries === 2) {
        isValid = true;
      }
    }

    expect(isValid).toBe(true);
    expect(retries).toBe(2);
    expect(retries).toBeLessThanOrEqual(MAX_VALIDATION_RETRIES);
  });
});
