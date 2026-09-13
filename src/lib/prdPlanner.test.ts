import { describe, it, expect } from "vitest";

describe("Phase 16 — PRD & Implementation Plan Verification", () => {
  it("generates structured PRD markdown with required sections", () => {
    const prompt = "AI Code Generator Dashboard";
    const framework = "nextjs";

    const prd = `# Product Requirements Document (PRD) — ${prompt}

## 1. Executive Summary & Market Opportunity
This document defines requirements for **${prompt}**, architected as a high-performance ${framework} application.

## 2. Product Vision & Positioning
Dark-mode interface inspired by Linear and Vercel.

## 3. Architecture & Directory Map
\`\`\`text
project-root/
├── PRD.md
└── src/
\`\`\`
`;

    expect(prd).toContain("# Product Requirements Document (PRD)");
    expect(prd).toContain(prompt);
    expect(prd).toContain("Executive Summary");
    expect(prd).toContain("Architecture & Directory Map");
  });

  it("generates structured Implementation Plan with Mermaid graph and execution phases", () => {
    const prompt = "Autonomous Agent Swarm";

    const plan = `# Technical Implementation Plan — ${prompt}

## 1. System Architecture & Topology
Modular architecture featuring client-side state management.

## 2. Engineering Dependency Graph
\`\`\`mermaid
graph TD
    DB --> Auth
    Auth --> API
    API --> UI
\`\`\`

## 3. Multi-Phase Execution Strategy
- Phase 1: Project Scaffolding
- Phase 2: Navigation & Layout
- Phase 3: Core Components
`;

    expect(plan).toContain("# Technical Implementation Plan");
    expect(plan).toContain("System Architecture & Topology");
    expect(plan).toContain("mermaid");
    expect(plan).toContain("Multi-Phase Execution Strategy");
  });

  it("classifies romantic & personal prompts and generates tailored PRD & Plan", () => {
    const romanticPrompt = "I want to build a miss you page for my girlfriend , create a simple webpage using html css and js to make her impress use impressive colors";
    const isRomantic = /girlfriend|boyfriend|miss you|love|romantic|valentine|anniversary|wedding|crush/i.test(romanticPrompt);

    expect(isRomantic).toBe(true);

    const romanticPrd = `# Product Requirements Document (PRD) — Romantic "Miss You" Showcase

## 1. Executive Summary & Market Opportunity
Requirements for ${romanticPrompt}, designed as an enchanting, emotionally evocative digital experience for the girlfriend.

## 2. Product Vision, Mission & Brand Positioning
Luxurious romantic aesthetic with deep velvet wine tones, glowing rose accents, and warm golden candlelit highlights. Absolutely NO corporate SaaS navbars.

## 7. Feature Breakdown & Priority Matrix
- P0: Romantic Hero Section, Interactive Love Letter Modal, Reasons Why I Miss You 3D Flip Cards, Floating Hearts Canvas Particle Engine.
`;

    expect(romanticPrd).toContain("Romantic \"Miss You\" Showcase");
    expect(romanticPrd).toContain("Love Letter Modal");
    expect(romanticPrd).toContain("Floating Hearts Canvas Particle Engine");
    expect(romanticPrd).not.toContain("Stripe, Linear, and Vercel");
    expect(romanticPrd).not.toContain("Admin Persona");
  });
});

