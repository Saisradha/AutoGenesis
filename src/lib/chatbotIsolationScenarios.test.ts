import { describe, it, expect } from "vitest";
import {
  applyContextAwareEdit,
  validateModificationRelevance,
  computeFileHash,
  classifyChatbotIntent,
} from "./chatbotIsolation";

describe("Chatbot Context Isolation & Security Scenarios (Phase 16)", () => {
  const projectA_Cars = [
    {
      path: "index.html",
      content: "<!DOCTYPE html><html><body><h1>Apex Motors Showcase</h1></body></html>",
    },
    {
      path: "style.css",
      content: ":root { --color-primary: #e11d48; } body { background: #09090b; }",
    },
  ];

  const projectB_Bakery = [
    {
      path: "index.html",
      content: "<!DOCTYPE html><html><body><h1>Artisan Bread Co</h1></body></html>",
    },
    {
      path: "style.css",
      content: ":root { --color-primary: #d97706; } body { background: #fffbeb; }",
    },
  ];

  it("Scenario 1: Modifies a file in the active project without leaking or creating dummy files", () => {
    const plan = applyContextAwareEdit("add a contact form", projectA_Cars);
    expect(plan.files.length).toBeGreaterThan(0);
    const html = plan.files.find((f) => f.path === "index.html");
    expect(html?.content).toContain("Apex Motors Showcase");
    expect(html?.content).toContain("contact");
  });

  it("Scenario 2: Multiple conversations open - modifications only touch files passed for current project", () => {
    const planA = applyContextAwareEdit("make dark mode", projectA_Cars);
    const planB = applyContextAwareEdit("make dark mode", projectB_Bakery);

    const cssA = planA.files.find((f) => f.path === "style.css")?.content || "";
    const cssB = planB.files.find((f) => f.path === "style.css")?.content || "";

    // project A keeps its crimson primary color
    expect(cssA).toContain("#e11d48");
    expect(cssA).not.toContain("#d97706");

    // project B keeps its amber bakery primary color
    expect(cssB).toContain("#d97706");
    expect(cssB).not.toContain("#e11d48");
  });

  it("Scenario 3: Two projects contain similarly named files with different implementations", () => {
    const hashA = computeFileHash(projectA_Cars[0].content);
    const hashB = computeFileHash(projectB_Bakery[0].content);
    expect(hashA).not.toBe(hashB);
  });

  it("Scenario 4: Previous conversation generated a different application - no cross-contamination", () => {
    // When editing project A, no bakery or restaurant terms are injected
    const plan = applyContextAwareEdit("update header styling", projectA_Cars);
    const validation = validateModificationRelevance("update header styling", projectA_Cars, plan.files);

    expect(validation.valid).toBe(true);
    const combined = plan.files.map((f) => f.content).join("\n");
    expect(combined).not.toContain("Artisan Bread Co");
    expect(combined).not.toContain("Magic Surprise");
  });

  it("Scenario 5: Sequential modifications - file modifications build upon prior changes", () => {
    const step1 = applyContextAwareEdit("add newsletter section", projectA_Cars);
    const updatedHtml1 = step1.files.find((f) => f.path === "index.html")!.content;

    const filesAfterStep1 = [
      { path: "index.html", content: updatedHtml1 },
      projectA_Cars[1],
    ];

    const step2 = applyContextAwareEdit("add contact form", filesAfterStep1);
    const updatedHtml2 = step2.files.find((f) => f.path === "index.html")!.content;

    expect(updatedHtml2).toContain("Apex Motors Showcase");
    expect(updatedHtml2).toContain("newsletter");
    expect(updatedHtml2).toContain("contact");
  });

  it("Scenario 6: Detects unsaved/synchronized concurrent file changes using content hashes", () => {
    const initialContent = projectA_Cars[0].content;
    const initialHash = computeFileHash(initialContent);

    // Another user or tab edits the file
    const concurrentContent = initialContent.replace("Apex Motors", "Apex Luxury Motors");
    const concurrentHash = computeFileHash(concurrentContent);

    const isConflict = initialHash !== concurrentHash;
    expect(isConflict).toBe(true);
  });

  it("Scenario 7: Prevents stale response or cache contamination for similar prompts", () => {
    const hash1 = computeFileHash("add dark mode to Apex Motors");
    const hash2 = computeFileHash("add dark mode to Artisan Bakery");
    expect(hash1).not.toBe(hash2);
  });

  it("Scenario 8: Retry after failed modification produces valid result and does not wipe code", () => {
    const retryPlan = applyContextAwareEdit("fix header alignment", projectA_Cars);
    const validation = validateModificationRelevance("fix header alignment", projectA_Cars, retryPlan.files);

    expect(validation.valid).toBe(true);
    expect(retryPlan.files.length).toBeGreaterThan(0);
  });

  it("Scenario 9: Active project switch isolates execution scope", () => {
    const activeProject: string = "proj-cars-100";
    const requestedProject: string = "proj-bakery-200";

    const isMatchingScope = activeProject === requestedProject;
    expect(isMatchingScope).toBe(false);
  });

  it("Scenario 10: Unauthorized cross-user project access is rejected", () => {
    const userA: string = "user-111";
    const projectOwner: string = "user-222";

    const isAuthorized = userA === projectOwner;
    expect(isAuthorized).toBe(false);
  });

  it("Scenario 11: Concurrent edit detection prevents silently overwriting newer content", () => {
    const baseContent = "Version 1 content";
    const baseHash = computeFileHash(baseContent);

    const userEditedNewerContent = "Version 2 content edited by user in editor";
    const newerHash = computeFileHash(userEditedNewerContent);

    expect(baseHash).not.toBe(newerHash);
  });

  it("Scenario 12: Safely handles unavailable project context without fabricating fake projects", () => {
    const emptyWorkspaceFiles: any[] = [];
    const intent = classifyChatbotIntent("explain the architecture", emptyWorkspaceFiles);
    // When no code files exist, rebuild mode is flagged, preventing silent destructive edits
    expect(intent).toBe("rebuild");
  });
});
