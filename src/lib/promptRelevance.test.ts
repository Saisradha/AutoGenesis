import { describe, it, expect } from "vitest";
import {
  analyzePromptDomain,
  type DomainSpecification,
} from "./domainSpec";

describe("Prompt Relevance & Domain Understanding Regression Tests", () => {
  describe("Automotive Showcase Regression (Problem 1)", () => {
    it("correctly identifies automotive domain from 'Generate me a cars website for the cars showcase'", () => {
      const prompt = "Generate me a cars website for the cars showcase.";
      const spec: DomainSpecification = analyzePromptDomain(prompt);

      expect(spec.domain).toBe("automotive");
      expect(spec.appName.toLowerCase()).toMatch(/car|auto|vehicle|motor|showcase/);
      expect(spec.entityName).toBe("Vehicle");
      expect(spec.entityPlural).toBe("Vehicles");

      // Required sections and attributes for cars
      expect(spec.features).toContain("gallery");
      expect(spec.features).toContain("specifications");
      expect(spec.features).toContain("filtering");

      // Verify that generic CRUD dashboard labels are NOT present
      const specString = JSON.stringify(spec).toLowerCase();
      expect(specString).not.toContain("cars website cars module alpha");
      expect(specString).not.toContain("interactive control center");
      expect(specString).not.toContain("state persistence engine");
      expect(specString).not.toContain("telemetry & performance monitor");
    });
  });

  describe("Cross-Domain Prompt Analysis", () => {
    it("analyzes online bookstore prompt", () => {
      const prompt = "Build an online bookstore with search, categories, and a shopping cart.";
      const spec = analyzePromptDomain(prompt);

      expect(spec.domain).toBe("bookstore");
      expect(spec.entityName).toBe("Book");
      expect(spec.features).toContain("cart");
      expect(spec.features).toContain("search");
    });

    it("analyzes restaurant website prompt", () => {
      const prompt = "Create a restaurant website with a menu and table reservation system.";
      const spec = analyzePromptDomain(prompt);

      expect(spec.domain).toBe("restaurant");
      expect(spec.entityName).toBe("Dish");
      expect(spec.features).toContain("menu");
      expect(spec.features).toContain("reservation");
    });

    it("analyzes personal portfolio prompt", () => {
      const prompt = "Build a personal portfolio website with projects and contact information.";
      const spec = analyzePromptDomain(prompt);

      expect(spec.domain).toBe("portfolio");
      expect(spec.entityName).toBe("Project");
      expect(spec.features).toContain("projects");
      expect(spec.features).toContain("contact");
    });

    it("analyzes real estate website prompt", () => {
      const prompt = "Create a real estate website to browse and compare properties.";
      const spec = analyzePromptDomain(prompt);

      expect(spec.domain).toBe("real_estate");
      expect(spec.entityName).toBe("Property");
      expect(spec.features).toContain("compare");
      expect(spec.features).toContain("filter");
    });

    it("analyzes task management application prompt", () => {
      const prompt = "Build a task management application with projects and deadlines.";
      const spec = analyzePromptDomain(prompt);

      expect(spec.domain).toBe("task_management");
      expect(spec.entityName).toBe("Task");
      expect(spec.features).toContain("deadlines");
    });
  });
});
