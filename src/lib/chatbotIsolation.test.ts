import { describe, it, expect } from "vitest";
import {
  classifyChatbotIntent,
  applyContextAwareEdit,
  validateModificationRelevance,
  computeFileHash,
} from "./chatbotIsolation";

describe("Chatbot Context Isolation & Targeted Code Modification", () => {
  const sampleCarShowcaseFiles = [
    {
      path: "index.html",
      content: `<!DOCTYPE html><html><head><title>Apex Motors</title></head><body><header>Apex Motors</header><main><div class="grid">Car Cards</div></main></body></html>`,
    },
    {
      path: "style.css",
      content: `:root { --color-primary: #e11d48; } body { background: #09090b; }`,
    },
    {
      path: "script.js",
      content: `console.log("Apex Motors loaded");`,
    },
  ];

  describe("Intent Classification", () => {
    it("classifies 'add a contact section' as targeted_edit, NOT rebuild", () => {
      const intent = classifyChatbotIntent("add a contact section to the page", sampleCarShowcaseFiles);
      expect(intent).toBe("targeted_edit");
    });

    it("classifies 'create a dark mode toggle button' as targeted_edit, NOT rebuild", () => {
      const intent = classifyChatbotIntent("create a dark mode toggle button", sampleCarShowcaseFiles);
      expect(intent).toBe("targeted_edit");
    });

    it("classifies questions as explain without modifying files", () => {
      const intent = classifyChatbotIntent("how does the vehicle filtering work?", sampleCarShowcaseFiles);
      expect(intent).toBe("explain");
    });

    it("classifies bug fix requests", () => {
      const intent = classifyChatbotIntent("fix the typo in the car title", sampleCarShowcaseFiles);
      expect(intent).toBe("bug_fix");
    });

    it("only classifies as rebuild when explicitly requested", () => {
      const intent = classifyChatbotIntent("rebuild from scratch please", sampleCarShowcaseFiles);
      expect(intent).toBe("rebuild");
    });
  });

  describe("Targeted Editing Without Contamination", () => {
    it("modifies style.css for dark mode without wiping project or adding kids game tokens", () => {
      const plan = applyContextAwareEdit("add dark mode styles", sampleCarShowcaseFiles);

      expect(plan.intent).toBe("targeted_edit");
      expect(plan.files.length).toBeGreaterThan(0);

      const modifiedCss = plan.files.find((f) => f.path === "style.css");
      expect(modifiedCss).toBeDefined();
      expect(modifiedCss?.content).toContain("/* Dark Mode Override */");
      // Must preserve existing code
      expect(modifiedCss?.content).toContain("--color-primary: #e11d48;");

      // Verify no contaminated code (e.g. Magic Surprise, bonus star, game-card, heartsCanvas)
      const allText = plan.files.map((f) => f.content).join("\n").toLowerCase();
      expect(allText).not.toContain("magic surprise");
      expect(allText).not.toContain("bonus star");
      expect(allText).not.toContain("hearts");
    });

    it("adds contact form to HTML while preserving all car cards and header", () => {
      const plan = applyContextAwareEdit("add a contact form", sampleCarShowcaseFiles);

      const modifiedHtml = plan.files.find((f) => f.path === "index.html");
      expect(modifiedHtml).toBeDefined();
      expect(modifiedHtml?.content).toContain("Apex Motors");
      expect(modifiedHtml?.content).toContain("Car Cards");
      expect(modifiedHtml?.content).toContain("id=\"contact\"");
    });
  });

  describe("Modification Relevance Validation", () => {
    it("approves clean targeted modifications", () => {
      const plan = applyContextAwareEdit("add a contact form", sampleCarShowcaseFiles);
      const validation = validateModificationRelevance("add a contact form", sampleCarShowcaseFiles, plan.files);

      expect(validation.valid).toBe(true);
      expect(validation.issues.length).toBe(0);
    });

    it("detects contamination if a rogue template introduces forbidden phrases", () => {
      const contaminatedFiles = [
        {
          path: "index.html",
          action: "modify" as const,
          content: "<h1>Magic Surprise!</h1>",
        },
      ];
      const validation = validateModificationRelevance("change color", sampleCarShowcaseFiles, contaminatedFiles);

      expect(validation.valid).toBe(false);
      expect(validation.issues.some((i) => i.includes("Contamination detected"))).toBe(true);
    });
  });

  describe("Content Hashing & Concurrency Detection", () => {
    it("generates consistent deterministic content hashes", () => {
      const hash1 = computeFileHash("content A");
      const hash2 = computeFileHash("content A");
      const hash3 = computeFileHash("content B");

      expect(hash1).toBe(hash2);
      expect(hash1).not.toBe(hash3);
    });
  });
});
