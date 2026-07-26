/**
 * AutoGenesis AI Planning Service
 * Generates PRD.md and ImplementationPlan.md automatically prior to autonomous code generation.
 */

const path = require("path");
const fs = require("fs");
const { buildMultimodalMessage } = require("./multimodal");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = process.env.AI_MODEL || "google/gemini-2.0-flash-exp:free";

/**
 * Generate a comprehensive 13-section Product Requirements Document (PRD.md)
 */
async function generatePRD(prompt, framework = "react") {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set.");
  }

  const systemPrompt = `You are the Chief Product Officer & Lead Architect for AutoGenesis.
Your task is to generate a complete, professional Product Requirements Document (PRD.md) for a web application based on the user prompt.

The PRD MUST be formatted in Markdown and MUST contain the following 13 exact sections:

1. ## Project Overview
2. ## Vision & Rationale
3. ## Primary Goals & Core Value
4. ## Target Users & User Personas
5. ## Functional Requirements
6. ## Non-functional Requirements (Performance, Security, Accessibility)
7. ## Core Feature Specifications
8. ## Key User Stories
9. ## Technical Constraints & Dependencies
10. ## Success Metrics & Key Performance Indicators
11. ## Risk Analysis & Mitigations
12. ## Key Architectural Assumptions
13. ## Future Scope & Product Roadmap

Write clear, comprehensive, professional Markdown without any wrapper JSON or code block fences around the document.`;

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
        "X-Title": "AutoGenesis PRD Generator",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: buildMultimodalMessage(`Framework Target: ${framework}\n\nUSER PROMPT: ${prompt}`) },
        ],
        max_tokens: 6000,
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenRouter status ${response.status}: ${errText}`);
    }

    const data = await response.json();
    const markdown = data.choices?.[0]?.message?.content || "";
    // Content validation: if AI returned empty or very short content, use fallback
    if (markdown.trim().length < 50) {
      console.warn("[PlannerService] PRD generation returned empty/short content, using fallback template.");
      throw new Error("AI returned empty PRD content");
    }
    return markdown.trim();
  } catch (error) {
    console.error("PRD Generation Error:", error.message);
    // Fallback template if AI call fails
    return `# Product Requirements Document (PRD)

## Project Overview
Automated software project derived from user prompt: "${prompt}".

## Vision & Rationale
Deliver a high-performance ${framework} application meeting modern SaaS standards.

## Primary Goals & Core Value
- Rapid autonomous project generation.
- Responsive, accessible user interface.

## Target Users & User Personas
Full-stack software engineers and product teams.

## Functional Requirements
- Multi-component UI rendering.
- State management and responsive layouts.

## Non-functional Requirements
- Fast client-side rendering (<100ms UI interaction).
- Clean code architecture.

## Core Feature Specifications
- Interactive components and navigation.

## Key User Stories
- As a user, I can interact with the web application seamlessly.

## Technical Constraints & Dependencies
- Framework: ${framework}
- React 19 / TypeScript / TailwindCSS

## Success Metrics & Key Performance Indicators
- Zero runtime transpilation crashes.

## Risk Analysis & Mitigations
- API limits -> Handled via fallbacks.

## Key Architectural Assumptions
- Browser-compatible React ecosystem.

## Future Scope & Product Roadmap
- Additional cloud integrations and API expansion.
`;
  }
}

/**
 * Generate a comprehensive 16-section Technical Implementation Plan (ImplementationPlan.md)
 */
async function generateImplementationPlan(prdContent, prompt) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set.");
  }

  const systemPrompt = `You are the Lead Systems Architect & Senior Software Engineer for AutoGenesis.
Your task is to analyze the provided Product Requirements Document (PRD) and user prompt, and generate a complete, technical Implementation Plan (ImplementationPlan.md).

The Implementation Plan MUST be formatted in Markdown and MUST contain the following 16 exact sections:

1. ## System Architecture & Topology
2. ## Technology Stack Breakdown
3. ## Project Folder Structure & File Map
4. ## Database Schema & Data Models
5. ## API Endpoints & Contract Specifications
6. ## Frontend Component Hierarchy
7. ## Backend Services & Middleware
8. ## AI Agent Responsibilities & Task Allocation
9. ## Development Phases & Workflows
10. ## Key Milestones & Deliverables
11. ## Implementation Timeline
12. ## Automated & Manual Testing Strategy
13. ## Production Deployment Strategy
14. ## Risk Mitigation Matrix
15. ## External Package Dependencies
16. ## Post-Launch Maintenance & Monitoring

Write clean, highly detailed Markdown without wrapper code fences.`;

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
        "X-Title": "AutoGenesis Implementation Plan Generator",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: buildMultimodalMessage(`PROMPT: ${prompt}\n\nPRD DOCUMENT:\n${prdContent}`) },
        ],
        max_tokens: 6000,
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenRouter status ${response.status}: ${errText}`);
    }

    const data = await response.json();
    const markdown = data.choices?.[0]?.message?.content || "";
    // Content validation: if AI returned empty or very short content, use fallback
    if (markdown.trim().length < 50) {
      console.warn("[PlannerService] Implementation Plan generation returned empty/short content, using fallback template.");
      throw new Error("AI returned empty Implementation Plan content");
    }
    return markdown.trim();
  } catch (error) {
    console.error("Implementation Plan Generation Error:", error.message);
    // Fallback template
    return `# Technical Implementation Plan

## System Architecture & Topology
Modular React client architecture with stateful component trees.

## Technology Stack Breakdown
- React 19, TypeScript, TailwindCSS v4, Lucide Icons.

## Project Folder Structure & File Map
- src/App.tsx
- src/components/
- src/index.css

## Database Schema & Data Models
Local component state stores.

## API Endpoints & Contract Specifications
Mock REST API handlers.

## Frontend Component Hierarchy
- App Root -> Navigation -> Main Content -> Footer.

## Backend Services & Middleware
Static asset serving and Sucrase browser transpilation.

## AI Agent Responsibilities & Task Allocation
- Planner: Project setup
- Editor: File generation

## Development Phases & Workflows
- Phase 1: Core Layout
- Phase 2: Interactivity

## Key Milestones & Deliverables
- Milestone 1: Executable Preview

## Implementation Timeline
- Day 1: Scaffolding and Component Synthesis

## Automated & Manual Testing Strategy
- AST syntax validation.

## Production Deployment Strategy
- Vercel / Static Web Hosting.

## Risk Mitigation Matrix
- Component error boundaries.

## External Package Dependencies
- lucide-react, clsx, tailwind-merge.

## Post-Launch Maintenance & Monitoring
- Error boundary tracking.
`;
  }
}

module.exports = {
  generatePRD,
  generateImplementationPlan,
};
