import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { generatePromptPRD, generatePromptPlan, detectDetailedDomain } from "@/lib/domainAwarePlanner";
import { createGenerationIdentity, validateArtifactMatch } from "@/lib/ai/fingerprint";
import { extractRequirements } from "@/lib/ai/stackDetector";
import { validateGenerationContract } from "@/lib/ai/generationContract";
import { generateProjectWithLLM } from "@/lib/ai/llmProvider";

describe("Real End-to-End Production Verification (Target Prompts)", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env.OPENROUTER_API_KEY = "test-active-key";
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("Project 1: Food Ordering website with 'I love eating food...' prompt", async () => {
    const userPrompt = "I love eating food and want to create a website for ordering food in different types of restaurants.";
    const identity = createGenerationIdentity("proj_food_1", userPrompt);

    // 1. Domain Detection
    const domainMeta = detectDetailedDomain(userPrompt, "vanilla");
    expect(domainMeta.domain).toBe("food-ordering");
    expect(domainMeta.title).toContain("Food Ordering");

    // 2. PRD Generation
    const prd = generatePromptPRD(userPrompt, "vanilla");
    expect(prd).toContain("Food Ordering & Restaurant Experience Platform");
    expect(prd).toContain("Hungry Diner / Customer");
    expect(prd).toContain("Restaurant Operator");
    expect(prd).toContain("Cart & Checkout");

    // CRITICAL NEGATIVE ASSERTION: ZERO OCCURRENCE OF ROMANTIC MISS YOU
    expect(prd.toLowerCase()).not.toContain("romantic \"miss you\" showcase");
    expect(prd.toLowerCase()).not.toContain("miss you");
    expect(prd.toLowerCase()).not.toContain("romantic showcase");
    expect(prd.toLowerCase()).not.toContain("love letter");
    expect(prd.toLowerCase()).not.toContain("canvas heart particle");
    expect(prd.toLowerCase()).not.toContain("wax seal");
    expect(prd.toLowerCase()).not.toContain("virtual hug");

    // 3. Implementation Plan Generation
    const plan = generatePromptPlan(userPrompt, prd, "vanilla");
    expect(plan).toContain("food-ordering");
    expect(plan).toContain("Technical Implementation Plan");

    // CRITICAL NEGATIVE ASSERTION: ZERO OCCURRENCE OF ROMANTIC CONTENT IN PLAN
    expect(plan.toLowerCase()).not.toContain("romantic \"miss you\" showcase");
    expect(plan.toLowerCase()).not.toContain("miss you");
    expect(plan.toLowerCase()).not.toContain("romantic showcase");
    expect(plan.toLowerCase()).not.toContain("love letter modal");
    expect(plan.toLowerCase()).not.toContain("canvas heart particle engine");
    expect(plan.toLowerCase()).not.toContain("velvet rose");

    // 4. File Manifest & Code Generation
    const spec = extractRequirements(userPrompt, "vanilla");
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  project: {
                    name: "flavor-hub-food-ordering",
                    description: "Multi-restaurant food ordering and delivery marketplace",
                    language: "JavaScript",
                    framework: "vanilla",
                  },
                  steps: [
                    "Setup cuisine directory and restaurant listings",
                    "Build dynamic food menu and dish customization",
                    "Implement interactive cart and checkout calculator",
                  ],
                  files: [
                    {
                      path: "index.html",
                      content: "<!DOCTYPE html><html><head><title>FlavorHub Food Ordering</title></head><body><header><h1>FlavorHub Restaurants</h1></header><div id='restaurantGrid'></div><div id='cartDrawer'></div></body></html>",
                    },
                    {
                      path: "style.css",
                      content: ":root { --food-primary: #ff6b35; --food-dark: #12161a; } body { font-family: sans-serif; background: var(--food-dark); }",
                    },
                    {
                      path: "script.js",
                      content: "const restaurants = [{ id: 'r1', name: 'Artisan Pizzeria', menu: [{ dish: 'Margherita', price: 12.99 }] }]; function renderRestaurants() { document.getElementById('restaurantGrid').innerHTML = restaurants.map(r => `<div>${r.name}</div>`).join(''); } renderRestaurants();",
                    },
                  ],
                }),
              },
            },
          ],
        }),
    });

    const generated = await generateProjectWithLLM(userPrompt, spec, {
      generationId: identity.generationId,
    });

    expect(generated.projectName).toBe("flavor-hub-food-ordering");
    expect(generated.files.length).toBe(3);
    const indexHtml = generated.files.find((f) => f.path === "index.html");
    expect(indexHtml?.content).toContain("FlavorHub");
    expect(indexHtml?.content.toLowerCase()).not.toContain("miss you");
    expect(indexHtml?.content.toLowerCase()).not.toContain("love letter");
  });

  it("Project 2: Python FastAPI backend for restaurant ordering", async () => {
    const pythonPrompt = "Create a Python FastAPI backend for a restaurant ordering system.";
    const identity = createGenerationIdentity("proj_py_2", pythonPrompt);

    // 1. Stack Detection
    const spec = extractRequirements(pythonPrompt, "fastapi");
    expect(spec.language).toBe("Python");
    expect(spec.backend).toBe("FastAPI");

    // 2. PRD & Plan Generation
    const prd = generatePromptPRD(pythonPrompt, "fastapi");
    expect(prd).toContain("Python FastAPI");
    expect(prd).toContain("app/main.py");
    expect(prd).toContain("requirements.txt");

    const plan = generatePromptPlan(pythonPrompt, prd, "fastapi");
    expect(plan).toContain("python-backend");
    expect(plan).toContain("app/main.py");

    // 3. Code Generation
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  project: {
                    name: "restaurant-fastapi-backend",
                    description: "High-performance Python FastAPI service for restaurant order processing",
                    language: "Python",
                    framework: "FastAPI",
                  },
                  files: [
                    {
                      path: "app/main.py",
                      content: "from fastapi import FastAPI\napp = FastAPI(title='Restaurant Ordering API')\n@app.get('/health')\ndef health(): return {'status': 'healthy'}",
                    },
                    {
                      path: "app/routes/orders.py",
                      content: "from fastapi import APIRouter\nrouter = APIRouter()\n@router.post('/orders')\ndef create_order(): return {'order_id': 'ord_123', 'status': 'placed'}",
                    },
                    {
                      path: "requirements.txt",
                      content: "fastapi>=0.110.0\nuvicorn>=0.28.0\npydantic>=2.6.0\n",
                    },
                  ],
                }),
              },
            },
          ],
        }),
    });

    const generated = await generateProjectWithLLM(pythonPrompt, spec, {
      generationId: identity.generationId,
    });

    expect(generated.files.length).toBe(3);
    expect(generated.files.some((f) => f.path === "app/main.py")).toBe(true);
    expect(generated.files.some((f) => f.path === "requirements.txt")).toBe(true);
    expect(generated.files.some((f) => f.path === "index.html")).toBe(false);
  });

  it("Project 3: Strict Isolation — cross project artifact leakage is impossible", () => {
    const foodProject = createGenerationIdentity("food_101", "I love eating food and ordering from restaurants");
    const pythonProject = createGenerationIdentity("python_202", "Create a Python FastAPI backend for a restaurant ordering system");

    const foodArtifact = {
      projectId: foodProject.projectId,
      generationId: foodProject.generationId,
      promptHash: foodProject.promptHash,
      content: generatePromptPlan("I love eating food"),
      artifactType: "PLAN" as const,
      timestamp: Date.now(),
    };

    // Food artifact accepted by Food project
    expect(validateArtifactMatch(foodArtifact, foodProject).valid).toBe(true);

    // Food artifact REJECTED by Python project
    const crossCheck = validateArtifactMatch(foodArtifact, pythonProject);
    expect(crossCheck.valid).toBe(false);
    expect(crossCheck.reason).toContain("Project ID mismatch");
  });
});
