import { describe, it, expect } from "vitest";
import { generateAutonomousFallback, generateAutonomousPRD, generateAutonomousImplementationPlan } from "./autonomousFallback";
import { runAutonomousOrchestration } from "./autonomousOrchestrator";

describe("Autonomous Fallback & Kids Game Engine", () => {
  it("synthesizes WonderPlay playground when prompt mentions daughter / bored / simple game", () => {
    const prompt = "I want to create a simple game for my daughter to play when she feel bored,so generate a simple webpage with colorful designs and animations for my daughter to play";
    const project = generateAutonomousFallback(prompt);

    expect(project.projectName).toBe("WonderPlay-Game-Land");
    expect(project.description).toContain("kids");
    expect(project.files.length).toBe(3);

    const htmlFile = project.files.find((f) => f.path === "index.html");
    const cssFile = project.files.find((f) => f.path === "style.css");
    const jsFile = project.files.find((f) => f.path === "script.js");

    expect(htmlFile).toBeDefined();
    expect(cssFile).toBeDefined();
    expect(jsFile).toBeDefined();

    // Verify key game components in HTML
    expect(htmlFile?.content).toContain("WonderPlay");
    expect(htmlFile?.content).toContain("Balloon Pop");
    expect(htmlFile?.content).toContain("Star Catcher");
    expect(htmlFile?.content).toContain("Animal Match");
    expect(htmlFile?.content).toContain("Rainbow Doodle");

    // Verify key styling
    expect(cssFile?.content).toContain("--candy-pink");
    expect(cssFile?.content).toContain("@media (max-width: 640px)");

    // Verify interactive audio and game loop in script
    expect(jsFile?.content).toContain("AudioContext");
    expect(jsFile?.content).toContain("playPopTone");
    expect(jsFile?.content).toContain("playChimeTone");
    expect(jsFile?.content).toContain("launchConfetti");
  });

  it("generates kids PRD and technical implementation plan", () => {
    const prompt = "simple game for kids";
    const prd = generateAutonomousPRD(prompt);
    const plan = generateAutonomousImplementationPlan(prompt, prd);

    expect(prd).toContain("WonderPlay");
    expect(prd).toContain("Balloon Popper");
    expect(plan).toContain("WonderPlay Kids Playground");
  });

  it("orchestrates modifications autonomously on existing project files", async () => {
    const existing = [
      { path: "index.html", content: "<html><body><main>Game</main></body></html>" },
      { path: "style.css", content: ":root { --candy-pink: #ff5398; }\nbody { margin: 0; }" },
      { path: "script.js", content: "console.log('init');" },
    ];

    const result = await runAutonomousOrchestration("make the background pink and add more sparkle", existing);
    expect(result.mode).toBe("edit");
    expect(result.files.length).toBeGreaterThan(0);

    const modifiedCss = result.files.find((f) => f.path === "style.css");
    expect(modifiedCss).toBeDefined();
    expect(modifiedCss?.content).toContain("Pink theme boost");
  });
});
