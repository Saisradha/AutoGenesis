import { describe, it, expect } from "vitest";
import { validateSemanticRelevance } from "./semanticRelevanceValidator";
import { extractRequirements } from "./stackDetector";

describe("Semantic Relevance & Contamination Detection Engine", () => {
  it("validates code that correctly implements a restaurant ordering system", () => {
    const prompt = "Build a restaurant food ordering platform with cart and checkout";
    const spec = extractRequirements(prompt);
    const files = [
      { path: "index.html", content: "<h1>Restaurant Menu</h1><div id='dishes'></div><div id='cart'></div>" },
      { path: "style.css", content: "/* food styling */" },
      { path: "script.js", content: "function orderFood(dishId) { cart.push(dishId); }" },
    ];

    const result = validateSemanticRelevance(prompt, spec, files);
    expect(result.valid).toBe(true);
    expect(result.domainIdentified).toBe("restaurant_food");
    expect(result.detectedEntities.length).toBeGreaterThan(0);
    expect(result.issues).toHaveLength(0);
  });

  it("detects contamination when restaurant code leaks into a hospital system", () => {
    const prompt = "Build a hospital appointment system for patients and doctors";
    const spec = extractRequirements(prompt);
    // Alien restaurant code injected
    const files = [
      { path: "index.html", content: "<h1>Hospital Appointments</h1>" },
      { path: "menu.js", content: "const dishes = ['pizza', 'burger']; function foodOrder() {}" },
    ];

    const result = validateSemanticRelevance(prompt, spec, files);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.type === "contamination_detected")).toBe(true);
  });

  it("fails when Python backend request produces 0 Python files", () => {
    const prompt = "Build a Python FastAPI hospital appointment API";
    const spec = extractRequirements(prompt);
    const files = [
      { path: "index.html", content: "<h1>Hospital</h1>" },
      { path: "style.css", content: "body { margin: 0; }" },
    ];

    const result = validateSemanticRelevance(prompt, spec, files);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.type === "technology_mismatch")).toBe(true);
  });

  it("passes when Python FastAPI request produces proper Python structure and doctor/patient entities", () => {
    const prompt = "Build a Python FastAPI hospital appointment API";
    const spec = extractRequirements(prompt);
    const files = [
      { path: "app/main.py", content: "from fastapi import FastAPI\napp = FastAPI()\n@app.get('/patients')\ndef get_patients(): return []\n@app.get('/appointments')\ndef get_appointments(): return []" },
      { path: "requirements.txt", content: "fastapi\nuvicorn" },
    ];

    const result = validateSemanticRelevance(prompt, spec, files);
    expect(result.valid).toBe(true);
    expect(result.domainIdentified).toBe("hospital");
  });
});
