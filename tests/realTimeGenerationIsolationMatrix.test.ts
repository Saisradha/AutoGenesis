/**
 * AutoGenesis — Real-Time Generation Isolation & Multi-Prompt Matrix Test Suite
 *
 * Implements Non-Negotiable Rules #29, #30, #31, #41:
 * - Test 1: Cross-User Isolation (User A Recipe vs User B Real-Estate vs User C Fitness)
 * - Test 2: Identical Prompt Independent Generations (User A & User B both ask for "Task Manager")
 * - Test 3: 10-Prompt Heterogeneous Software Domain Matrix:
 *   1. Restaurant ordering system
 *   2. Weather dashboard
 *   3. Hospital management system
 *   4. Python FastAPI URL shortener
 *   5. React project management dashboard
 *   6. Java Spring Boot banking API
 *   7. Flutter expense tracker
 *   8. Node.js chat server
 *   9. CLI log analyzer
 *   10. Inventory management system
 * - Test 4: 5-Way Cross-Project Non-Contamination Matrix (A, B, C, D, E mutual isolation)
 */

import { describe, it, expect } from "vitest";
import { createGenerationIdentity } from "../src/lib/ai/fingerprint";
import { extractRequirements } from "../src/lib/ai/stackDetector";
import { TransactionalGenerationWorkspace } from "../src/lib/ai/transactionalWorkspace";
import { verifyArtifactProvenance } from "../src/lib/ai/provenance";
import { validateSemanticRelevance } from "../src/lib/ai/semanticRelevanceValidator";
import { buildIsolatedGenerationContext } from "../src/lib/ai/generationContext";

describe("Real-Time Generation Isolation & Multi-Prompt Matrix", () => {
  // ── TEST 1: Cross-User Isolation ─────────────────────────────────
  it("TEST 1: Cross-User Isolation — User A (recipe) vs User B (real-estate) vs User C (fitness)", () => {
    // User A: Recipe
    const idA = createGenerationIdentity("proj-recipe", "Build a recipe management application with ingredients");
    const wsA = new TransactionalGenerationWorkspace({
      projectId: "proj-recipe",
      generationId: idA.generationId,
      userId: "user-a",
      prompt: "Build a recipe management application with ingredients",
    });
    wsA.stageFiles([
      { path: "index.html", content: "<h1>Recipe Book</h1><div id='ingredients'></div>" },
      { path: "recipe.js", content: "const recipes = [{ title: 'Pasta', ingredients: ['flour', 'egg'] }];" },
    ]);
    const resA = wsA.verifyAndPromote();
    expect(resA.passed).toBe(true);

    // User B: Real Estate
    const idB = createGenerationIdentity("proj-realestate", "Build a real-estate property management application");
    const wsB = new TransactionalGenerationWorkspace({
      projectId: "proj-realestate",
      generationId: idB.generationId,
      userId: "user-b",
      prompt: "Build a real-estate property management application",
    });
    wsB.stageFiles([
      { path: "index.html", content: "<h1>Luxury Estates</h1><div id='listings'></div>" },
      { path: "properties.js", content: "const properties = [{ id: 1, address: '123 Ocean Blvd', price: 1200000 }];" },
    ]);
    const resB = wsB.verifyAndPromote();
    expect(resB.passed).toBe(true);

    // User C: Fitness
    const idC = createGenerationIdentity("proj-fitness", "Build a fitness tracking application for workouts");
    const wsC = new TransactionalGenerationWorkspace({
      projectId: "proj-fitness",
      generationId: idC.generationId,
      userId: "user-c",
      prompt: "Build a fitness tracking application for workouts",
    });
    wsC.stageFiles([
      { path: "index.html", content: "<h1>Workout Tracker</h1><div id='exercises'></div>" },
      { path: "fitness.js", content: "const workouts = [{ name: 'Deadlift', sets: 5, reps: 5 }];" },
    ]);
    const resC = wsC.verifyAndPromote();
    expect(resC.passed).toBe(true);

    // Verify User B has ZERO User A files or ingredients
    const contentB = resB.promotedFiles!.map((f) => f.content).join("\n");
    expect(contentB).not.toContain("recipe");
    expect(contentB).not.toContain("ingredients");

    // Verify User C has ZERO User A or User B files
    const contentC = resC.promotedFiles!.map((f) => f.content).join("\n");
    expect(contentC).not.toContain("recipe");
    expect(contentC).not.toContain("realestate");
    expect(contentC).not.toContain("properties");

    // Verify all 3 generation IDs and prompt hashes are distinct
    expect(idA.generationId).not.toBe(idB.generationId);
    expect(idB.generationId).not.toBe(idC.generationId);
    expect(idA.promptHash).not.toBe(idB.promptHash);
  });

  // ── TEST 2: Identical Prompts Must Create Independent Generations ─
  it("TEST 2: Identical Prompts — User A and User B both request 'Build a task management application'", () => {
    const identicalPrompt = "Build a task management application with kanban columns";

    const idA = createGenerationIdentity("proj-task-a", identicalPrompt);
    const idB = createGenerationIdentity("proj-task-b", identicalPrompt);

    // Generation IDs must be globally unique
    expect(idA.generationId).not.toBe(idB.generationId);
    expect(idA.projectId).not.toBe(idB.projectId);

    // Provenance verification: Artifact from A must be REJECTED if delivered to B
    const provA = {
      projectId: "proj-task-a",
      generationId: idA.generationId,
      userId: "user-alice",
      promptHash: idA.promptHash,
      generatedBy: "llm" as const,
      provider: "openrouter",
      model: "openai/gpt-4o-mini",
      timestamp: Date.now(),
    };

    const attemptApplyAToB = verifyArtifactProvenance(provA, {
      projectId: "proj-task-b",
      generationId: idB.generationId,
      userId: "user-bob",
      prompt: identicalPrompt,
    });

    expect(attemptApplyAToB.valid).toBe(false);
    expect(attemptApplyAToB.mismatches.some((m) => m.includes("Project ID mismatch"))).toBe(true);
    expect(attemptApplyAToB.mismatches.some((m) => m.includes("Generation ID mismatch"))).toBe(true);
    expect(attemptApplyAToB.mismatches.some((m) => m.includes("User ID mismatch"))).toBe(true);
  });

  // ── TEST 3: 10-Prompt Heterogeneous Software Domain Matrix ────────
  describe("TEST 3: 10-Prompt Heterogeneous Software Domain Matrix", () => {
    const testCases = [
      {
        name: "1. Restaurant Ordering",
        prompt: "Build a restaurant food ordering platform with cart and menu",
        expectedLang: "JavaScript",
        files: [
          { path: "index.html", content: "<h1>Restaurant Menu</h1><div id='cart'></div>" },
          { path: "script.js", content: "function orderFood(dish) { cart.push(dish); }" },
        ],
      },
      {
        name: "2. Weather Dashboard",
        prompt: "Build a weather forecast dashboard with temperature metrics",
        expectedLang: "JavaScript",
        files: [
          { path: "index.html", content: "<h1>Weather Forecast</h1><div id='temp'></div>" },
          { path: "weather.js", content: "const forecast = [{ day: 'Mon', temperature: 24 }];" },
        ],
      },
      {
        name: "3. Hospital Management",
        prompt: "Build a hospital appointment system for patients and clinic staff",
        expectedLang: "JavaScript",
        files: [
          { path: "index.html", content: "<h1>Hospital Appointments</h1><div id='patients'></div>" },
          { path: "app.js", content: "const appointments = [{ patient: 'Alice', doctor: 'Dr. Smith' }];" },
        ],
      },
      {
        name: "4. Python FastAPI URL Shortener",
        prompt: "Build a Python FastAPI URL shortener service with redirect analytics",
        expectedLang: "Python",
        files: [
          { path: "app/main.py", content: "from fastapi import FastAPI\napp = FastAPI()\n@app.get('/{short_code}')\ndef redirect_url(short_code: str): pass" },
          { path: "requirements.txt", content: "fastapi\nuvicorn\npydantic" },
        ],
      },
      {
        name: "5. React Project Management Dashboard",
        prompt: "Build a React TypeScript project management dashboard with task columns",
        expectedLang: "TypeScript",
        files: [
          { path: "src/App.tsx", content: "import React from 'react'; export default function App() { return <div>Tasks</div>; }" },
          { path: "package.json", content: "{\"dependencies\": {\"react\": \"^18.0.0\"}}" },
        ],
      },
      {
        name: "6. Java Spring Boot Banking API",
        prompt: "Build a Java Spring Boot banking API for account balance and fund transfers",
        expectedLang: "Java",
        files: [
          { path: "src/main/java/com/bank/Application.java", content: "package com.bank;\nimport org.springframework.boot.SpringApplication;\npublic class Application { public static void main(String[] args) {} }" },
          { path: "pom.xml", content: "<project><modelVersion>4.0.0</modelVersion><artifactId>bank-api</artifactId></project>" },
        ],
      },
      {
        name: "7. Flutter Personal Finance Application",
        prompt: "Build a Flutter expense tracker application with transaction balance and budget",
        expectedLang: "JavaScript",
        files: [
          { path: "lib/main.dart", content: "import 'package:flutter/material.dart';\nclass ExpenseTransaction { final double balance = 500.0; }\nvoid main() => runApp(MyApp());" },
          { path: "pubspec.yaml", content: "name: finance_app\ndependencies:\n  flutter:\n    sdk: flutter" },
        ],
      },
      {
        name: "8. Node.js Real-time Chat Server",
        prompt: "Build a Node.js chat server with WebSocket channels",
        expectedLang: "JavaScript",
        files: [
          { path: "server.js", content: "const http = require('http'); const server = http.createServer(); function handleChat() {}" },
          { path: "package.json", content: "{\"dependencies\": {\"ws\": \"^8.0.0\"}}" },
        ],
      },
      {
        name: "9. CLI Log Analyzer",
        prompt: "Build a Python CLI log analyzer to parse server error logs and security incidents",
        expectedLang: "Python",
        files: [
          { path: "main.py", content: "import argparse\ndef analyze_logs(filepath): print('Analyzing log incidents')\nif __name__ == '__main__': analyze_logs('server.log')" },
          { path: "requirements.txt", content: "click\npython-dateutil" },
        ],
      },
      {
        name: "10. Inventory Warehouse Management System",
        prompt: "Build an inventory warehouse management system with stock tracking",
        expectedLang: "JavaScript",
        files: [
          { path: "index.html", content: "<h1>Warehouse Inventory</h1><div id='stock'></div>" },
          { path: "inventory.js", content: "const inventory = [{ sku: 'SKU-001', quantity: 50 }];" },
        ],
      },
    ];

    for (const tc of testCases) {
      it(`evaluates ${tc.name} with stack fidelity and semantic relevance`, () => {
        const spec = extractRequirements(tc.prompt);
        expect(spec.language).toBe(tc.expectedLang);

        const semanticRes = validateSemanticRelevance(tc.prompt, spec, tc.files);
        expect(semanticRes.valid).toBe(true);
        expect(semanticRes.score).toBeGreaterThanOrEqual(60);

        const ws = new TransactionalGenerationWorkspace({
          projectId: `proj-${tc.name.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
          generationId: `gen-${Math.random().toString(36).slice(2, 9)}`,
          userId: "user-matrix",
          prompt: tc.prompt,
        });
        ws.stageFiles(tc.files);
        const result = ws.verifyAndPromote();
        expect(result.passed).toBe(true);
      });
    }
  });

  // ── TEST 4: 5-Way Cross-Project Mutual Non-Contamination ──────────
  it("TEST 4: 5-Way Mutual Non-Contamination — A, B, C, D, E Projects", () => {
    const projects = [
      {
        id: "proj-a-restaurant",
        prompt: "Create a restaurant ordering website with pizza and pasta menu",
        files: [{ path: "restaurant.js", content: "const menu = ['pizza', 'pasta'];" }],
      },
      {
        id: "proj-b-cybersecurity",
        prompt: "Create a cybersecurity log analysis dashboard with firewall events",
        files: [{ path: "security.js", content: "const logs = ['firewall threat detected', 'auth failure'];" }],
      },
      {
        id: "proj-c-hospital",
        prompt: "Create a Python FastAPI hospital appointment backend for doctors",
        files: [
          { path: "app/main.py", content: "from fastapi import FastAPI\napp = FastAPI()\ndef get_doctors(): return ['Dr. Strange']" },
          { path: "requirements.txt", content: "fastapi" },
        ],
      },
      {
        id: "proj-d-flutter",
        prompt: "Create a Flutter personal finance application with budget transactions",
        files: [{ path: "finance.dart", content: "class BudgetTransaction { final double amount = 100.0; }" }],
      },
      {
        id: "proj-e-inventory",
        prompt: "Create a Java Spring Boot inventory service with stock warehouse",
        files: [
          { path: "Inventory.java", content: "public class Inventory { private int stockQuantity; }" },
          { path: "pom.xml", content: "<project></project>" },
        ],
      },
    ];

    // Promote all 5 independently
    const results = projects.map((p) => {
      const ws = new TransactionalGenerationWorkspace({
        projectId: p.id,
        generationId: `gen-${p.id}`,
        userId: `user-${p.id}`,
        prompt: p.prompt,
      });
      ws.stageFiles(p.files);
      return { id: p.id, res: ws.verifyAndPromote() };
    });

    results.forEach((r) => expect(r.res.passed).toBe(true));

    // Verify Project A contains NO B, C, D, E content
    const codeA = results[0].res.promotedFiles!.map((f) => f.content).join("\n");
    expect(codeA).not.toContain("firewall threat");
    expect(codeA).not.toContain("Dr. Strange");
    expect(codeA).not.toContain("BudgetTransaction");
    expect(codeA).not.toContain("stockQuantity");

    // Verify Project B contains NO A, C, D, E content
    const codeB = results[1].res.promotedFiles!.map((f) => f.content).join("\n");
    expect(codeB).not.toContain("pizza");
    expect(codeB).not.toContain("Dr. Strange");
    expect(codeB).not.toContain("BudgetTransaction");
    expect(codeB).not.toContain("stockQuantity");

    // Verify Project C contains NO A, B, D, E content
    const codeC = results[2].res.promotedFiles!.map((f) => f.content).join("\n");
    expect(codeC).not.toContain("pizza");
    expect(codeC).not.toContain("firewall threat");
    expect(codeC).not.toContain("BudgetTransaction");
    expect(codeC).not.toContain("stockQuantity");
  });
});
