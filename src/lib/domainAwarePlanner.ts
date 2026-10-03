/**
 * AutoGenesis — Domain-Aware Autonomous Planner
 *
 * Produces structured, non-contaminated PRD.md and ImplementationPlan.md
 * documents strictly derived from the current user request and requested stack.
 *
 * Enforces:
 * - ZERO hardcoded romantic hijacking when words like "love" are used in ordinary contexts
 *   (e.g., "I love eating food" produces a Food Ordering application, NOT a romantic showcase).
 * - Exact technology stack alignment (Python produces Python architecture, not HTML/JS).
 * - Strict project context isolation.
 */

export interface DomainMetadata {
  domain: string;
  title: string;
  summary: string;
  personas: Array<{ role: string; desc: string }>;
  featuresP0: string[];
  featuresP1: string[];
  architecture: string[];
  fileMap: string[];
}

export function detectDetailedDomain(prompt: string, framework = "auto"): DomainMetadata {
  const p = prompt.toLowerCase();
  const f = framework.toLowerCase();

  // 1. Python / Backend Services (Check first to enforce Technology Stack Fidelity)
  const isPython =
    p.includes("python") ||
    p.includes("fastapi") ||
    p.includes("flask") ||
    p.includes("django") ||
    f.includes("python") ||
    f.includes("fastapi") ||
    f.includes("django");

  if (isPython) {
    const isFastAPI = p.includes("fastapi") || f.includes("fastapi") || !p.includes("django");
    const domainDesc = p.includes("restaurant") || p.includes("food") ? "Restaurant Ordering Service" : "Backend Microservice";
    return {
      domain: "python-backend",
      title: isFastAPI ? `Python FastAPI ${domainDesc}` : `Python Web ${domainDesc}`,
      summary: `A production-grade Python backend engineered with clean architecture, typed data models, asynchronous request handling, and comprehensive OpenAPI documentation for ${prompt}.`,
      personas: [
        { role: "API Consumer / Frontend Client", desc: "Requires predictable REST endpoints, rapid response times, and consistent error schemas." },
        { role: "DevOps & Platform Engineer", desc: "Expects standard dependency manifests, health probes, Docker support, and structured logging." },
      ],
      featuresP0: [
        "Asynchronous REST API Endpoints with strict input validation and response schemas",
        "Data persistence layer with repository pattern and schema migrations",
        "System health probes (`/health`, `/ready`) and operational telemetry",
        "Comprehensive configuration management using environment variables",
      ],
      featuresP1: [
        "Authentication & JWT authorization middleware with role verification",
        "In-memory caching layer with Redis integration",
        "Automated unit & integration test suite with pytest",
      ],
      architecture: [
        "FastAPI / ASGI application with Uvicorn server runtime",
        "Pydantic v2 data models for rigorous schema validation and serialization",
        "Dependency injection pattern for decoupled database and service layers",
      ],
      fileMap: [
        "app/main.py              # Application entrypoint, FastAPI initialization, middleware",
        "app/routes/api.py        # Core REST route controllers and request handlers",
        "app/models/schemas.py    # Pydantic request/response schema definitions",
        "app/services/core.py     # Domain business logic and repository operations",
        "requirements.txt         # Production and development Python dependencies",
        "README.md                # Setup, virtual environment, and execution guide",
      ],
    };
  }

  // 2. Food / Restaurant / Dining (Check before romance so 'I love food' is never romance)
  if (
    p.includes("food") ||
    p.includes("restaurant") ||
    p.includes("order") ||
    /\b(eat|eating|eats|eaten)\b/i.test(p) ||
    p.includes("menu") ||
    p.includes("dining") ||
    p.includes("cafe") ||
    p.includes("bakery") ||
    p.includes("pizza") ||
    p.includes("burger") ||
    p.includes("delivery") ||
    p.includes("kitchen") ||
    p.includes("recipe")
  ) {
    return {
      domain: "food-ordering",
      title: "Food Ordering & Restaurant Experience Platform",
      summary: `A high-performance digital food ordering system enabling customers to explore diverse restaurant menus, customize dishes, manage a live order cart, and track orders seamlessly.`,
      personas: [
        { role: "Hungry Diner / Customer", desc: "Seeks fast discovery of cuisines, clear dish imagery, dietary tags, and rapid checkout." },
        { role: "Restaurant Operator", desc: "Requires menu management, pricing controls, order fulfillment status, and customer notes." },
      ],
      featuresP0: [
        "Interactive Restaurant & Cuisine Directory with live search and category pills",
        "Dynamic Menu Showcase with dish descriptions, prices, spice levels, and dietary tags",
        "Interactive Cart & Checkout Drawer with item quantity controls and subtotal calculation",
        "Order Confirmation & Real-Time Fulfillment Tracker with status timeline",
      ],
      featuresP1: [
        "Customer Reviews & Ratings modal with photo upload support",
        "Special Dietary Filter (Vegetarian, Vegan, Gluten-Free, Halal)",
        "Favorite Restaurants & Re-order past meals quick-action bookmarking",
      ],
      architecture: [
        "Reactive client-side state for shopping cart with persistent localStorage hydration",
        "Modular menu categorization engine supporting fast multi-parameter filtering",
        "Semantic, responsive layout with high-contrast appetizing color palette",
      ],
      fileMap: [
        "index.html               # Main food marketplace & restaurant showcase layout",
        "style.css                # Warm appetizing design tokens, glassmorphic cart, responsive grid",
        "script.js                # Menu state manager, cart calculator, filter listeners",
        "assets/                  # Food photography and cuisine icons",
      ],
    };
  }

  // 3. Explicit Romance / Personal (Strict regex requiring unambiguous romantic intent, NOT bare "love")
  const isExplicitRomantic =
    /\b(girlfriend|boyfriend|love letter|valentines?|anniversary gift|romantic partner)\b/i.test(p) ||
    (/\b(miss you|romantic)\b/i.test(p) && !p.includes("food") && !p.includes("game") && !p.includes("movie"));

  if (isExplicitRomantic) {
    return {
      domain: "romantic-personal",
      title: "Romantic Keepsake Experience",
      summary: `A heartfelt, beautifully crafted personal keepsake web experience created to celebrate love and shared memories.`,
      personas: [
        { role: "Beloved Partner", desc: "The sole recipient; deserves a tender, memorable, touch-friendly digital token of love." },
        { role: "Creator / Partner", desc: "Desires to express sincere emotion through thoughtful visuals and personal sentiments." },
      ],
      featuresP0: [
        "Personalized Romantic Hero section with warm typography and glowing ambient backdrop",
        "Interactive Love Letter Modal with wax seal animation and smooth unfolding transition",
        "Reasons Cards & Shared Memories interactive flip card grid",
        "Ambient floating particles canvas with gentle touch/cursor attraction",
      ],
      featuresP1: [
        "Virtual Hug counter with celebratory heart particle burst feedback",
        "Shared memory photo gallery with nostalgic captions and soft tilts",
        "Ambient melodic chime synthesizer using browser Web Audio API",
      ],
      architecture: [
        "Lightweight HTML5 Canvas particle engine with 60fps delta-time animation loop",
        "CSS 3D perspective transforms for realistic card flip interactions",
        "Zero external asset dependencies ensuring permanent offline resilience",
      ],
      fileMap: [
        "index.html               # Keepsake layout, canvas backdrop, letter modal",
        "style.css                # Velvet dusk palette, glowing rose accents, responsive layout",
        "script.js                # Canvas particles, modal controller, interactive cards",
        "assets/                  # Shared memory assets",
      ],
    };
  }

  // 4. Default / General Domain (Derives cleanly from user prompt)
  const cleanTitle = prompt.length > 50 ? `${prompt.slice(0, 47)}...` : prompt;
  return {
    domain: "general-application",
    title: cleanTitle,
    summary: `A modern, high-performance web application designed for ${prompt}. Focused on clean typography, responsive layout, and robust state management.`,
    personas: [
      { role: "Primary End User", desc: `Executes core tasks related to ${cleanTitle} with zero friction.` },
      { role: "Administrator / Power User", desc: "Monitors operations, configures settings, and inspects results." },
    ],
    featuresP0: [
      "Intuitive Dashboard & Main View with high-contrast responsive interface",
      "Dynamic Search & Multi-Parameter Filter controls for quick exploration",
      "Interactive Creation / Modification Modal with real-time feedback",
      "Persistent Client State with local synchronization",
    ],
    featuresP1: [
      "Operational Telemetry & Status Badges showing live updates",
      "Data Export and Quick Sharing tools",
      "Dark / Light theme adaptive palette with WCAG AA compliance",
    ],
    architecture: [
      "Modular component architecture with decoupled state and presentation layers",
      "Mobile-first responsive design grid supporting viewports from 360px to 4K",
      "Strict input sanitization, error boundaries, and accessible ARIA attributes",
    ],
    fileMap: [
      "index.html               # Core application layout and semantic containers",
      "style.css                # Modern design system tokens, CSS grid, micro-animations",
      "script.js                # Event handlers, reactive state, and storage persistence",
      "assets/                  # Application icons and media",
    ],
  };
}

/**
 * Synthesizes a clean, tailored PRD document strictly derived from the user's prompt.
 */
export function generatePromptPRD(prompt: string, framework = "auto"): string {
  const meta = detectDetailedDomain(prompt, framework);

  return `# Product Requirements Document (PRD) — ${meta.title}

## 1. Executive Summary & Market Opportunity
This document defines the comprehensive product requirements for **${prompt}**.
${meta.summary}

## 2. Product Vision, Mission & Brand Positioning
- **Vision**: Deliver an intuitive, ultra-fast digital experience that empowers users to execute their goals effortlessly.
- **Mission**: Eliminate complexity and latency in ${meta.domain} through thoughtful design and responsive software engineering.
- **Brand Positioning**: High aesthetic polish, accessible contrast, instant visual feedback, and zero unnecessary bloat.

## 3. Problem Statement & Pain Points
- Existing solutions suffer from clunky navigation, high interaction latency, and inconsistent component design.
- Users require a seamless, intuitive dashboard with real-time feedback and mobile responsiveness.

## 4. Business, User & Technical Goals with KPIs
- **User Engagement**: 100% responsive interaction across mobile (touch) and desktop with zero horizontal overflow.
- **Performance SLA**: Initial render paint <300ms, interaction latency <50ms.
- **Technical Resilience**: Zero console errors, WCAG 2.1 AA readable contrast, and resilient client-side error handling.

## 5. Target Audience & Detailed User Personas
${meta.personas.map((p) => `- **${p.role}**: ${p.desc}`).join("\n")}

## 6. Feature Breakdown & Priority Matrix
### P0 (Must Have — Core MVP)
${meta.featuresP0.map((f) => `- ${f}`).join("\n")}

### P1 (Should Have — Enhanced Polish)
${meta.featuresP1.map((f) => `- ${f}`).join("\n")}

## 7. Complete Project Directory Structure & Information Architecture
\`\`\`text
project-root/
├── PRD.md                       # Product Requirements Document
├── ImplementationPlan.md        # Technical execution plan
${meta.fileMap.map((f) => `├── ${f}`).join("\n")}
\`\`\`

## 8. Non-Functional & Security Requirements
- **Performance**: Instant initialization, sub-second interactive state transitions.
- **Security**: Strict input sanitization, HTTPS enforcement, zero untrusted external script dependencies.
- **Accessibility**: Full keyboard navigability, semantic ARIA labels, and WCAG AA color ratios.

## 9. Autonomous Technical Assumptions & Decisions
- Architecture defaults to clean modular structure for maximum portability and zero-friction execution.
- Domain identified strictly as: **${meta.domain}** derived directly from current user prompt: "${prompt}".
`;
}

/**
 * Synthesizes a clean, tailored Implementation Plan strictly derived from the user's prompt.
 */
export function generatePromptPlan(prompt: string, prdContent?: string, framework = "auto"): string {
  const meta = detectDetailedDomain(prompt, framework);

  return `# Technical Implementation Plan — ${meta.title}

## 1. System Architecture & Topology
Modular architecture engineered for the **${meta.domain}** domain:
${meta.architecture.map((a) => `- ${a}`).join("\n")}

## 2. Engineering Dependency Graph
\`\`\`mermaid
graph TD
    UI[Semantic Stage & Layout] --> Design[Tailored Design System & Tokens]
    Design --> Components[Interactive Core Components]
    Components --> State[State & Storage Controller]
    State --> Validation[Input Validation & Security]
    Validation --> Deploy[Production Deployment]
\`\`\`

## 3. Directory Structure & File Map
\`\`\`text
project-root/
├── PRD.md                       # Product Requirements Document
├── ImplementationPlan.md        # Technical execution plan
${meta.fileMap.map((f) => `├── ${f}`).join("\n")}
\`\`\`

## 4. Multi-Phase Execution Strategy
- **Phase 1**: Foundational Scaffolding & Design Tokens for ${meta.domain}
- **Phase 2**: Core Navigation & View Layout Hierarchy
- **Phase 3**: Feature Implementation: ${meta.featuresP0[0] || "Primary Component"}
- **Phase 4**: Secondary Implementation: ${meta.featuresP0[1] || "Secondary Component"}
- **Phase 5**: Interactive State Management & Persistent Storage
- **Phase 6**: Quality Assurance, Accessibility & Viewport Testing

## 5. Autonomous Technical Assumptions & Decisions
- Architectural decisions resolved autonomously for the **${meta.domain}** domain without requiring human confirmation.
- Component breakdown, file structure, and quality verification steps match user prompt: "${prompt}".
`;
}
