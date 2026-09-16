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

  it("synthesizes MediaHouse Mirchi ticket booking with exact requested colors and seat selector", () => {
    const prompt =
      'You didnt gent the prompt right , this is what i meant My college club named "MEDIA HOUSE" is conducting a movie screeing show on 18th september 2026 ,so i want to create a webpage for that event to book the tickets for the movie ,the movie is mirchi(prabhas as hero and anushka as heroine) ,so make me a website for audience to book the tickets and the color theme of the website should be #630000 as primary color and #000000 as the secondary color';

    const project = generateAutonomousFallback(prompt);

    expect(project.projectName).toBe("MediaHouse-Mirchi-Tickets");
    expect(project.description).toContain("MEDIA HOUSE");
    expect(project.description.toUpperCase()).toContain("MIRCHI");
    expect(project.files.length).toBe(3);

    const html = project.files.find((f) => f.path === "index.html")?.content || "";
    const css = project.files.find((f) => f.path === "style.css")?.content || "";
    const js = project.files.find((f) => f.path === "script.js")?.content || "";

    // HTML checks
    expect(html).toContain("MEDIA HOUSE");
    expect(html).toContain("MIRCHI");
    expect(html).toContain("Prabhas");
    expect(html).toContain("Anushka");
    expect(html).toContain("18th September 2026");
    expect(html).toContain("Choose Your Auditorium Seats");
    expect(html).toContain("THEATRE SCREEN");
    expect(html).toContain("checkoutModal");
    expect(html).toContain("ticketModal");

    // CSS checks: must use the exact requested colors
    expect(css).toContain("#630000");
    expect(css).toContain("#000000");

    // JS checks: must have interactive seat selection and countdown
    expect(js).toContain("TIER_PRICES");
    expect(js).toContain("selectedSeats");
    expect(js).toContain("renderSeats");
    expect(js).toContain("startCountdown");
    expect(js).toContain("checkoutForm");
    expect(js).toContain("printTicketBtn");

    // PRD and Plan checks
    const prd = generateAutonomousPRD(prompt);
    expect(prd).toContain("MEDIA HOUSE");
    expect(prd).toContain("MIRCHI");
    expect(prd).toContain("#630000");

    const plan = generateAutonomousImplementationPlan(prompt, prd);
    expect(plan).toContain("MEDIA HOUSE");
    expect(plan).toContain("MIRCHI");
  });

  it("orchestrates modifications autonomously on existing project files", async () => {
    const existing = [
      { path: "index.html", content: "<html><body><main>Game</main></body></html>" },
      { path: "style.css", content: ":root { --candy-pink: #ff5398; }\nbody { margin: 0; }" },
      { path: "script.js", content: "console.log('init');" },
    ];

    const originalFetch = globalThis.fetch;
    // Simulate offline to verify deterministic orchestration engine immediately
    globalThis.fetch = () => Promise.reject(new Error("Offline mode for deterministic test"));

    try {
      const result = await runAutonomousOrchestration("make the background pink and add more sparkle", existing);
      expect(result.mode).toBe("edit");
      expect(result.files.length).toBeGreaterThan(0);

      const modifiedCss = result.files.find((f) => f.path === "style.css");
      expect(modifiedCss).toBeDefined();
      expect(modifiedCss?.content).toContain("Pink theme boost");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
