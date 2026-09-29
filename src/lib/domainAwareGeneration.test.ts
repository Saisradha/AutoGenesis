import { describe, it, expect } from "vitest";
import { generateAutonomousFallback } from "./autonomousFallback";
import { validateProjectRelevance } from "./semanticValidator";

describe("Domain-Aware Application Generation (Phase 16)", () => {
  describe("Prompt 1: Cars Showcase Website (Problem 1 Production Regression)", () => {
    const prompt = "Generate me a cars website for the cars showcase.";
    const project = generateAutonomousFallback(prompt);

    it("generates an automotive showcase instead of generic dashboard", () => {
      expect(project.projectName.toLowerCase()).toMatch(/apex|motor|car|vehicle|auto/);
      expect(project.description.toLowerCase()).toContain("vehicle");

      // Verify files generated
      const html = project.files.find((f) => f.path === "index.html");
      const css = project.files.find((f) => f.path === "style.css");
      const js = project.files.find((f) => f.path === "script.js");

      expect(html).toBeDefined();
      expect(css).toBeDefined();
      expect(js).toBeDefined();

      const htmlContent = html!.content;
      const jsContent = js!.content;

      // Verify vehicle entities and specifications
      expect(htmlContent).toContain("Showcase");
      expect(htmlContent).toContain("Specifications");
      expect(jsContent).toContain("Apex GT-V12");
      expect(jsContent).toContain("0-60 mph");
      expect(jsContent).toContain("Top Speed");
      expect(jsContent).toContain("Power");

      // Strict check: ABSOLUTELY NO generic CRUD template placeholders
      expect(htmlContent).not.toContain("Cars Website Cars Module Alpha");
      expect(htmlContent).not.toContain("Interactive Control Center");
      expect(htmlContent).not.toContain("State Persistence Engine");
      expect(htmlContent).not.toContain("Telemetry & Performance Monitor");

      expect(jsContent).not.toContain("Cars Website Cars Module Alpha");
      expect(jsContent).not.toContain("Interactive Control Center");
      expect(jsContent).not.toContain("State Persistence Engine");
      expect(jsContent).not.toContain("Telemetry & Performance Monitor");
    });

    it("passes semantic quality validation with high score", () => {
      const result = validateProjectRelevance(prompt, project);
      expect(result.valid).toBe(true);
      expect(result.domain).toBe("automotive");
      expect(result.score).toBeGreaterThanOrEqual(90);
      expect(result.issues).toEqual([]);
    });
  });

  describe("Prompt 2: Online Bookstore", () => {
    const prompt = "Build an online bookstore with search, categories, and a shopping cart.";
    const project = generateAutonomousFallback(prompt);

    it("generates an authentic bookstore catalog with cart and preview", () => {
      const html = project.files.find((f) => f.path === "index.html")?.content || "";
      const js = project.files.find((f) => f.path === "script.js")?.content || "";

      expect(html.toLowerCase()).toMatch(/book|read|library|story|stories/);
      expect(js).toContain("The Architects of Thought");
      expect(js).toContain("Philosophy");
      expect(js).toContain("Fiction");

      // No generic placeholder
      expect(html).not.toContain("Module Alpha");
      expect(html).not.toContain("Telemetry & Performance Monitor");
    });

    it("passes semantic quality validation", () => {
      const result = validateProjectRelevance(prompt, project);
      expect(result.valid).toBe(true);
      expect(result.domain).toBe("bookstore");
    });
  });

  describe("Prompt 3: Restaurant Website", () => {
    const prompt = "Create a restaurant website with a menu and table reservation system.";
    const project = generateAutonomousFallback(prompt);

    it("generates a culinary menu with dishes and reservation capabilities", () => {
      const html = project.files.find((f) => f.path === "index.html")?.content || "";
      const js = project.files.find((f) => f.path === "script.js")?.content || "";

      expect(html.toLowerCase()).toMatch(/dining|bistro|menu|restaurant|table/);
      expect(js).toContain("Pan-Seared Hokkaido Scallops");
      expect(js).toContain("Starters");
      expect(js).toContain("Main Courses");

      expect(html).not.toContain("Module Alpha");
      expect(html).not.toContain("Telemetry & Performance Monitor");
    });

    it("passes semantic quality validation", () => {
      const result = validateProjectRelevance(prompt, project);
      expect(result.valid).toBe(true);
      expect(result.domain).toBe("restaurant");
    });
  });

  describe("Prompt 4: Personal Portfolio", () => {
    const prompt = "Build a personal portfolio website with projects and contact information.";
    const project = generateAutonomousFallback(prompt);

    it("generates a professional portfolio with engineering projects and CV", () => {
      const html = project.files.find((f) => f.path === "index.html")?.content || "";
      const js = project.files.find((f) => f.path === "script.js")?.content || "";

      expect(html.toLowerCase()).toMatch(/portfolio|engineer|projects|work/);
      expect(js).toContain("AutoGenesis AI IDE");
      expect(js).toContain("Hyperion Distributed Cache");

      expect(html).not.toContain("Module Alpha");
      expect(html).not.toContain("Telemetry & Performance Monitor");
    });

    it("passes semantic quality validation", () => {
      const result = validateProjectRelevance(prompt, project);
      expect(result.valid).toBe(true);
      expect(result.domain).toBe("portfolio");
    });
  });

  describe("Prompt 5: Real Estate Website", () => {
    const prompt = "Create a real estate website to browse and compare properties.";
    const project = generateAutonomousFallback(prompt);

    it("generates a property showcase with specs, square footage, and tour bookings", () => {
      const html = project.files.find((f) => f.path === "index.html")?.content || "";
      const js = project.files.find((f) => f.path === "script.js")?.content || "";

      expect(html.toLowerCase()).toMatch(/estate|property|properties|residence|villa/);
      expect(js).toContain("The Glass Horizon Villa");
      expect(js).toContain("Beds");
      expect(js).toContain("Baths");

      expect(html).not.toContain("Module Alpha");
      expect(html).not.toContain("Telemetry & Performance Monitor");
    });

    it("passes semantic quality validation", () => {
      const result = validateProjectRelevance(prompt, project);
      expect(result.valid).toBe(true);
      expect(result.domain).toBe("real_estate");
    });
  });

  describe("Prompt 6: Task Management Application", () => {
    const prompt = "Build a task management application with projects and deadlines.";
    const project = generateAutonomousFallback(prompt);

    it("generates an agile task board with priority and due date tracking", () => {
      const html = project.files.find((f) => f.path === "index.html")?.content || "";
      const js = project.files.find((f) => f.path === "script.js")?.content || "";

      expect(html.toLowerCase()).toMatch(/task|sprint|project|productivity|todo/);
      expect(js).toContain("renderItems");
      expect(js).toContain("loadItems");

      expect(html).not.toContain("Module Alpha");
      expect(html).not.toContain("Telemetry & Performance Monitor");
    });

    it("passes semantic quality validation", () => {
      const result = validateProjectRelevance(prompt, project);
      expect(result.valid).toBe(true);
      expect(result.domain).toBe("task_management");
    });
  });
});
