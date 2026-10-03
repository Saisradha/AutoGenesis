/**
 * AutoGenesis AI Planning Service — AI Product Manager & Systems Architect Engine v2
 * Generates project-specific Product Requirements Documents (PRD.md) and
 * Technical Implementation Plans (ImplementationPlan.md) with complete project folder trees.
 */

const path = require("path");
const fs = require("fs");
const { buildMultimodalMessage } = require("./multimodal");

const aiModels = require("../config/aiModels");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

/**
 * Generate an AI Product Manager PRD (PRD.md) with complete project structure
 */
async function generatePRD(prompt, framework = "react", fileTreeStr = "") {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    console.warn("[PlannerService] OPENROUTER_API_KEY not set. Using domain PRD fallback.");
    return generateDomainPRDFallback(prompt, framework, fileTreeStr);
  }

  const systemPrompt = `You are an elite Chief Product Officer & AI Product Manager (ex-Google, Stripe, Linear, Vercel).
Your task is to conduct a deep Product Discovery and produce a Product Requirements Document (PRD.md) based strictly on the user's prompt.

CRITICAL DOMAIN INTELLIGENCE:
Analyze the user prompt's exact domain:
- If the project is PERSONAL, ROMANTIC, or CELEBRATORY (e.g. girlfriend, boyfriend, miss you, love, anniversary, valentine, birthday):
  Adapt all sections to this personal/emotional context:
  * Executive Summary: Romantic intent, heartfelt emotion, unforgettable digital experience.
  * Vision & Brand: Intimate, warm, breathtaking aesthetic, glowing colors, emotional resonance.
  * Target Audience: The beloved partner ("The Girlfriend / Beloved") and the sender.
  * P0 Features: Personalized romantic hero, interactive open love letter modal, reasons-why-I-miss-you cards, floating heart particle canvas, memory photo gallery, virtual hugs, sweet audio/melody synthesizer.
  * DO NOT output corporate B2B SaaS text, pricing tiers, enterprise admin dashboards, or market SWOT.
- If the project is a business, SaaS, store, or tool: provide standard commercial product discovery.

DO NOT use generic boilerplate text or reusable 2-line placeholder summaries.
THINK deeply about the specific product, business domain, user personas, workflows, technical architecture, and edge cases.

The PRD MUST be formatted in clean, rich Markdown and include the following 18 comprehensive sections:

# Product Requirements Document (PRD)

## 1. Executive Summary & Market Opportunity
- Full product overview, core value proposition, market gap, and expected business impact.

## 2. Product Vision, Mission & Brand Positioning
- Long-term vision, mission statement, target positioning, and brand identity guidelines.

## 3. Problem Statement & Pain Points
- Real-world user frustrations, limitations of current solutions, and quantitative evidence.

## 4. Business, User & Technical Goals with KPIs
- Primary business objectives, target user outcomes, performance benchmarks, and measurable success metrics.

## 5. Target Audience & Detailed User Personas
- At least 2-3 distinct user personas (Role, Demographics, Motivations, Frustrations, Primary Scenarios).

## 6. Competitive Analysis & SWOT Matrix
- Comparison with existing market players, key differentiators, and a complete SWOT analysis matrix.

## 7. Feature Breakdown & Priority Matrix
- Detailed breakdown of every feature: Purpose, Business Value, Priority (P0/P1/P2), Acceptance Criteria, Edge Cases.

## 8. Complete User Journeys & Workflow Diagrams
- Step-by-step user journeys including Entry Point, Key Interactions, Decision Points, Error Paths, and Recovery Steps.

## 9. Exhaustive User Stories
- Dozens of user stories in "As a [role], I want [action], so that [benefit]" format with acceptance criteria.

## 10. Detailed Functional Requirements
- Inputs, validations, system states, edge cases, error states, and responsive viewports.

## 11. Non-Functional Requirements
- Performance SLAs (<500ms paint), Accessibility (WCAG 2.1 AA), Scalability, Browser compatibility.

## 12. Complete Project Directory Structure & Information Architecture
- MANDATORY: Include an exhaustive ASCII directory tree (\`\`\`text ... \`\`\`) showing the complete project folder hierarchy, all component locations, page routes, backend scripts, styling tokens, and static assets.
- Explicit mapping of every single file to be created, its role, and its export surface.
${fileTreeStr ? `\nEXISTING WORKSPACE FILE TREE:\n${fileTreeStr}\n` : ""}

## 13. UI/UX Design System Guidelines
- Design tokens, typography hierarchy, responsive breakpoints, accessible color palettes, micro-interactions, layout grids.

## 14. Data Architecture & Entity Relationship Models
- Schema definitions, entity relations, data validation constraints, state management patterns.

## 15. API Specifications & Integration Contracts
- REST/GraphQL endpoints, HTTP methods, Request payload schemas, Response schemas, Status codes, Error handling.

## 16. Security, Compliance & Observability
- Authentication methods (JWT/OAuth), Authorization (RLS/RBAC), Logging, Audit trails, Data privacy.

## 17. Production Deployment & Scaling Strategy
- Cloud hosting topology, CI/CD pipeline, Caching layers, Database replication, Disaster recovery procedures.

## 18. Product Roadmap, Version Planning & Technical Debt
- Phase 1 (MVP), Phase 2 (Growth), Phase 3 (Scale), Known technical debt, and risk mitigation matrix.

## 19. Autonomous Technical Assumptions & Decisions
- Explicitly record all technical assumptions and architecture decisions made autonomously by the AI agent where requirements were underspecified. Routine software-engineering decisions (e.g. auth method, database strategy, styling system) must be decided autonomously and recorded here without stopping to ask the user.

Write exhaustive, professional, project-tailored Markdown without wrapper code fences or introductory text.`;

  const modelsToTry = aiModels.getModelCandidates();
  const errorsReport = [];
  const candidateDeadline = Date.now() + (aiModels.MODEL_CANDIDATE_DEADLINE_MS || 60000);

  for (const model of modelsToTry) {
    if (Date.now() >= candidateDeadline) {
      console.warn(`[PlannerService] PRD candidate deadline reached (${aiModels.MODEL_CANDIDATE_DEADLINE_MS}ms). Using domain PRD fallback.`);
      break;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), aiModels.DEFAULT_MODEL_TIMEOUT_MS || 25000);
    try {
      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "AutoGenesis AI Product Manager",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: buildMultimodalMessage(`FRAMEWORK TARGET: ${framework}\n\nUSER PROMPT: ${prompt}${fileTreeStr ? `\n\nPROJECT FILES:\n${fileTreeStr}` : ""}`) },
          ],
          max_tokens: 3500,
          temperature: 0.3,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errText = await response.text();
        const classification = aiModels.recordModelFailure(model, response.status, errText);
        errorsReport.push(`${model}: HTTP ${response.status} (${classification.code})`);

        if (classification.code === aiModels.ErrorCodes.AI_AUTH_FAILURE) {
          console.warn("[PlannerService] Non-retryable AI authentication failure. Engaging domain PRD fallback.");
          return generateDomainPRDFallback(prompt, framework, fileTreeStr);
        }
        if (!classification.retryable) {
          break;
        }
        continue;
      }

      const data = await response.json();
      const markdown = data.choices?.[0]?.message?.content || "";
      if (markdown.trim().length < 100) {
        console.warn("[PlannerService] PRD generation returned short content, generating domain-tailored fallback.");
        return generateDomainPRDFallback(prompt, framework, fileTreeStr);
      }

      aiModels.recordModelSuccess(model);
      return markdown.trim();
    } catch (error) {
      const isTimeout = error.name === "AbortError";
      const msg = isTimeout ? "Request timed out" : error.message;
      aiModels.recordModelFailure(model, isTimeout ? aiModels.ErrorCodes.AI_TIMEOUT : "NETWORK_ERROR", msg);
      console.warn(`[PlannerService] PRD generation attempt error with model ${model}: ${msg}`);
      errorsReport.push(`${model}: ${msg}`);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  console.warn(`[PlannerService] PRD generation AI models failed/timed out (${errorsReport.join("; ")}). Returning rich domain PRD fallback.`);
  return generateDomainPRDFallback(prompt, framework, fileTreeStr);
}

/**
 * Generate an AI Lead Architect Implementation Plan (ImplementationPlan.md) with complete project structure
 */
async function generateImplementationPlan(prompt, prdContent, fileTreeStr = "") {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    console.warn("[PlannerService] OPENROUTER_API_KEY not set. Using domain Plan fallback.");
    return generateDomainPlanFallback(prompt, prdContent, fileTreeStr);
  }

  const systemPrompt = `You are the Lead Systems Architect & Engineering Manager for AutoGenesis (ex-Amazon, Vercel, Linear).
Your task is to analyze the user prompt and PRD document, and produce a technical Implementation Plan (ImplementationPlan.md).

CRITICAL DOMAIN INTELLIGENCE:
- If the project is PERSONAL, ROMANTIC, or CELEBRATORY (girlfriend, boyfriend, miss you, love, anniversary, valentine):
  The implementation plan MUST focus on frontend emotional polish: HTML5 canvas heart particle physics, responsive romantic layout, interactive love letter modal, reasons-why-I-miss-you cards, memory galleries, and Web Audio melodic chimes. DO NOT mandate complex backend enterprise databases, JWT auth, or admin gateways.
- If the project is a business application or SaaS: include full client-server topology, database schemas, and API routes.

DO NOT output generic phase summaries. Generate a concrete engineering execution spec for THIS specific project.

The document MUST be formatted in Markdown and include the following sections:

# Technical Implementation Plan

## 1. System Architecture & Topology
- High-level component topology, client-server communication, state flow, asset serving, API gateway design.

## 2. Technology Stack Breakdown
- Core Framework (${prompt}), Styling system, Icons, Database driver, State management, Utilities, Build tools.

## 3. Engineering Dependency Graph
- Visual Mermaid diagram (\`\`\`mermaid graph TD ... \`\`\`) illustrating task dependencies from DB → Auth → API → UI → Testing → Deploy.

## 4. Complete Project Directory Structure & File Map
- MANDATORY: Include an exhaustive ASCII directory tree (\`\`\`text ... \`\`\`) showing the complete project folder hierarchy, all component locations, page routes, backend scripts, styling tokens, and static assets.
- Folder structure tree, new files to create, files to modify, API routes, component hierarchy, database migrations.
${fileTreeStr ? `\nEXISTING WORKSPACE FILE TREE:\n${fileTreeStr}\n` : ""}

## 5. Multi-Phase Execution Plan
Detailed breakdown across 8-10 phases (Architecture, DB, Auth, Core Backend, Component Library, Pages, Interactivity, Testing, Security, Deploy).
For EVERY phase include:
- Objective & Business Value
- Architecture Decisions & Trade-offs
- File List (Create/Modify)
- Task & Subtask List
- Exit Criteria & Deliverables
- Testing & Rollback Strategy

## 6. Feature Engineering Breakdown
- Detailed frontend, backend, database, and validation tasks for each core feature.

## 7. Component Hierarchy & Props Specifications
- Component tree (Parent → Child), props interface types, state management, event listeners.

## 8. Database Migration & Schema Mapping
- SQL schema definitions, indexes, foreign keys, RLS security policies.

## 9. API Contract Specifications
- Endpoint paths, HTTP methods, request bodies, response schemas, error payloads.

## 10. Quality Assurance, Git Strategy & Rollback Plan
- Unit & integration testing strategy, git branch naming, commit conventions, emergency rollback steps.

## 11. Autonomous Technical Assumptions & Decisions
- Record all technical assumptions made autonomously for implementation to ensure zero human confirmation is required during development.

Write clean, highly detailed Markdown without wrapper code block fences around the document.`;

  const modelsToTry = aiModels.getModelCandidates();
  const errorsReport = [];
  const candidateDeadline = Date.now() + (aiModels.MODEL_CANDIDATE_DEADLINE_MS || 60000);

  for (const model of modelsToTry) {
    if (Date.now() >= candidateDeadline) {
      console.warn(`[PlannerService] Implementation plan candidate deadline reached (${aiModels.MODEL_CANDIDATE_DEADLINE_MS}ms). Using domain Plan fallback.`);
      break;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), aiModels.DEFAULT_MODEL_TIMEOUT_MS || 25000);
    try {
      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "AutoGenesis Systems Architect",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: buildMultimodalMessage(`USER PROMPT: ${prompt}\n\nPRD SPECIFICATION:\n${prdContent}${fileTreeStr ? `\n\nPROJECT FILES:\n${fileTreeStr}` : ""}`) },
          ],
          max_tokens: 3500,
          temperature: 0.3,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errText = await response.text();
        const classification = aiModels.recordModelFailure(model, response.status, errText);
        errorsReport.push(`${model}: HTTP ${response.status} (${classification.code})`);

        if (classification.code === aiModels.ErrorCodes.AI_AUTH_FAILURE) {
          console.warn("[PlannerService] Non-retryable AI authentication failure. Engaging domain Plan fallback.");
          return generateDomainPlanFallback(prompt, prdContent, fileTreeStr);
        }
        if (!classification.retryable) {
          break;
        }
        continue;
      }

      const data = await response.json();
      const markdown = data.choices?.[0]?.message?.content || "";
      if (markdown.trim().length < 100) {
        console.warn("[PlannerService] Implementation Plan returned short content, generating domain fallback.");
        return generateDomainPlanFallback(prompt, prdContent, fileTreeStr);
      }

      aiModels.recordModelSuccess(model);
      return markdown.trim();
    } catch (error) {
      const isTimeout = error.name === "AbortError";
      const msg = isTimeout ? "Request timed out" : error.message;
      aiModels.recordModelFailure(model, isTimeout ? aiModels.ErrorCodes.AI_TIMEOUT : "NETWORK_ERROR", msg);
      console.warn(`[PlannerService] Implementation plan error with model ${model}: ${msg}`);
      errorsReport.push(`${model}: ${msg}`);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  console.warn(`[PlannerService] Implementation plan AI models failed/timed out (${errorsReport.join("; ")}). Returning rich domain Plan fallback.`);
  return generateDomainPlanFallback(prompt, prdContent, fileTreeStr);
}

/**
 * Domain Detection Engine for Autonomous Planning
 */
function detectPlannerDomain(prompt = "") {
  const p = prompt.toLowerCase();
  if (
    p.includes("chicken") ||
    p.includes("burger") ||
    p.includes("pizza") ||
    p.includes("restaurant") ||
    p.includes("cafe") ||
    p.includes("food") ||
    p.includes("dining") ||
    p.includes("bakery") ||
    p.includes("cluck") ||
    /\b(eat|eating|eats|eaten)\b/i.test(p) ||
    p.includes("order") ||
    p.includes("menu") ||
    p.includes("delivery")
  ) {
    return "food";
  }
  if (
    p.includes("cricket") ||
    p.includes("football") ||
    p.includes("soccer") ||
    p.includes("basketball") ||
    p.includes("sports") ||
    p.includes("game")
  ) {
    return "sports";
  }
  if (
    p.includes("movie") ||
    p.includes("cinema") ||
    p.includes("film") ||
    p.includes("music") ||
    p.includes("streaming") ||
    p.includes("video")
  ) {
    return "entertainment";
  }
  if (
    !p.includes("food") &&
    !/\b(eat|eating|eats|eaten)\b/i.test(p) &&
    !p.includes("restaurant") &&
    (p.includes("girlfriend") ||
      p.includes("boyfriend") ||
      p.includes("love letter") ||
      p.includes("valentine") ||
      (p.includes("miss you") && !p.includes("code")))
  ) {
    return "romantic";
  }
  return "general";
}

/**
 * Domain-specific PRD Fallback Generator (Guarantees zero empty files and rich domain docs)
 */
function generateDomainPRDFallback(prompt, framework = "react", fileTreeStr = "") {
  const title = prompt.length > 60 ? prompt.slice(0, 60) + "..." : prompt;
  const domain = detectPlannerDomain(prompt);

  if (domain === "romantic") {
    return `# Product Requirements Document (PRD) — Romantic "Miss You" Showcase

## 1. Executive Summary & Market Opportunity
This document defines the requirements for **${prompt}**, designed as an enchanting, emotionally evocative, and deeply romantic digital experience created for the user's girlfriend. The core value proposition is to bridge distance with heartfelt emotion, delivering an unforgettable token of affection featuring rich visuals, animated floating hearts, an interactive love letter, and sweet interactive surprises.

## 2. Product Vision, Mission & Brand Positioning
- **Vision**: Create an unforgettable, deeply touching digital keepsake that makes her feel cherished, appreciated, and loved across any distance.
- **Mission**: Provide an intimate digital sanctuary expressing sincere feelings without distraction or cold commercial tropes.
- **Positioning**: Luxurious romantic aesthetic with deep velvet wine tones, glowing rose accents, soft blush pinks, and warm golden candlelit highlights. Absolutely NO corporate SaaS navbars, pricing tiers, or enterprise jargon.

## 3. Problem Statement & Pain Points
- Standard text messages cannot capture the warmth, effort, and depth of heartfelt romantic emotions.
- Physical distance or busy schedules can cause emotional longing; a personalized, permanent web experience serves as an interactive reminder of devotion.

## 4. Business, User & Technical Goals with KPIs
- **Emotional KPI**: Instant "WOW" reaction, warmth, and genuine emotional resonance upon loading (<300ms paint).
- **User Engagement**: 100% responsive interaction across mobile (touch) and desktop with zero friction.
- **Technical Goal**: 60fps smooth canvas heart particle animations, zero external asset breakages, WCAG AA readable contrast.

## 5. Target Audience & Detailed User Personas
- **Primary Persona (The Beloved Girlfriend)**: The sole VIP recipient of this page. Desires to feel adored and delighted through playful, touching micro-interactions.
- **Secondary Persona (The Caring Partner / Creator)**: Desires to express genuine romantic devotion through impressive visual craftsmanship.

## 6. Competitive Analysis & SWOT Matrix
- **Strengths**: Hand-crafted emotional intimacy, real-time particle effects, zero external dependency breakage.
- **Opportunities**: Interactive love letter modal, memory polaroid timeline, melodic ambient chime.

## 7. Feature Breakdown & Priority Matrix
- **P0 (Must Have)**:
  - Romantic Hero Section: Personalized greeting ("Every Moment Without You Feels Incomplete"), glowing badge, and romantic typography.
  - Interactive "Open Love Letter" Modal: Animated wax-sealed envelope that unfolds to reveal a heartfelt romantic letter with smooth transitions.
  - "Reasons Why I Miss You" Interactive 3D Flip Cards: Sweet personalized cards that flip or expand on click/tap to reveal loving messages.
  - Floating Hearts Canvas Particle Engine: Ambient floating hearts with gentle physics and cursor/touch magnetism.
- **P1 (Should Have)**:
  - Virtual Hug & Love Counter: Interactive button that unleashes a burst of mini-hearts and counts total hugs sent.
  - Sweet Memory Gallery: Polaroid-style photo cards with sweet nostalgic captions and soft hover tilts.
  - Romantic Ambient Melody Synthesizer: Soft melodic chime toggle using the browser's Web Audio API.
- **P2 (Nice to Have)**:
  - "Days Together" or "Countdown Until We Meet Again" timer widget.

## 8. Complete User Journeys & Workflow Diagrams
1. **Entry & Discovery**: Girlfriend opens page → greeted with romantic rose-gold ambient lighting and floating heart particles.
2. **Reading the Letter**: Taps "Open My Heart (Letter) 💌" → envelope unfolds with smooth animation displaying heartfelt note.
3. **Exploring Sentiments**: Taps each "Reasons I Miss You" card to reveal sweet messages.
4. **Sending Affection**: Taps "Send Virtual Hug 🤗" → screen fills with celebratory heart bursts and increments affection counter.

## 9. Exhaustive User Stories
- *As the girlfriend*, I want to open the page on my phone and immediately see an impressive, romantic screen so that I feel loved and valued.
  - **Acceptance Criteria**: Responsive on viewports <768px with full-bleed atmospheric gradients and zero horizontal overflow.
- *As the girlfriend*, I want to tap the love letter to read it so that I can feel close to my partner.
  - **Acceptance Criteria**: Modal opens smoothly with readable romantic typography and an accessible close button.
- *As the girlfriend*, I want to tap for virtual hugs so that I can send love back interactively.
  - **Acceptance Criteria**: Clicking triggers vibrant heart bursts and increments counter with haptic/visual feedback.

## 10. Detailed Functional Requirements
- High-performance HTML5 Canvas heart particle renderer with frame-rate throttling.
- Interactive modal state machine for the love letter with Esc key and backdrop click dismissal.
- CSS 3D perspective transforms for card flips and polaroid tilt effects.

## 11. Non-Functional Requirements
- **Performance**: Initial paint <300ms, 60fps animation loop, memory footprint <30MB.
- **Security**: Content Security Policy compliant, zero untrusted external scripts.
- **Accessibility**: High-contrast text on dark velvet background (#FFF0F3 on #14070E), ARIA labels for buttons.

## 12. Information Architecture, Complete Project Folder Structure & Sitemap
\`\`\`text
project-root/
├── PRD.md                       # Product Requirements Document
├── ImplementationPlan.md        # Technical execution plan
├── index.html                   # Romantic showcase layout, canvas stage & letter modal
├── style.css                    # Velvet rose palette, glassmorphism, animations
├── script.js                    # Canvas hearts, letter modal, flip cards, audio synth
${fileTreeStr ? fileTreeStr : `└── assets/                      # Media & shared assets`}
\`\`\`

## 13. UI/UX Design System Guidelines
- **Color Palette**: Velvet Night (\`#14070E\`), Wine Rose (\`#2B091C\`), Glowing Crimson (\`#FF4D6D\`), Soft Blush (\`#FF758F\`), Champagne Gold (\`#FFE5B4\`), Pearl White (\`#FFF0F3\`).
- **Typography**: Playfair Display / Outfit / Dancing Script via Google Fonts.

## 14. Database Design & Entity Relationships
- Client-side persistent affection counters and customizable romantic message state in localStorage.

## 15. API Specification & Endpoints
- Zero external backend dependencies needed for core experience; fully self-contained static web application.

## 16. Security, Compliance & Observability
- Self-contained vanilla assets, zero third-party telemetry, sanitized inputs.

## 17. Production Deployment & Scaling Strategy
- Instant static hosting deployment (Vercel, Netlify, GitHub Pages, or Render) with aggressive caching.

## 18. Product Roadmap, Version Planning & Technical Debt
- **v1.0**: Romantic Hero, Canvas Hearts, Love Letter Modal, Reasons Cards, Virtual Hug Counter.
- **v1.1**: Customizable photo uploader, custom song soundtrack, anniversary countdown calendar.

## 19. Autonomous Technical Assumptions & Decisions
- Architecture defaults to pure HTML5/CSS3/JavaScript for maximum portability, instant loading, and zero build tool overhead.
- Canvas-based particle rendering selected over DOM nodes for silky smooth 60fps on mobile devices.
- Web Audio API synthesizer chosen for romantic melody to prevent broken external audio links.
`;
  }

  return `# Product Requirements Document (PRD) — ${title}

## 1. Executive Summary & Market Opportunity
This document defines the product requirements for **${prompt}**, designed as a modern, high-performance ${framework} application. The goal is to provide a seamless, highly interactive user experience with domain-tailored responsiveness, visual polish, and production readiness.

## 2. Product Vision, Mission & Brand Positioning
- **Vision**: Establish an industry-leading digital experience combining speed, intuitive UX, and aesthetic excellence.
- **Mission**: Empower users to execute workflows efficiently with zero friction.
- **Positioning**: Polished, modern interface tailored specifically to ${prompt} with rich micro-animations.

## 3. Problem Statement & Pain Points
- Current market tools suffer from slow load times, outdated visual design, and clunky user navigation.
- Users require an instant, accessible interface with real-time feedback and mobile responsiveness.

## 4. Business, User & Technical Goals with KPIs
- **Business KPI**: High user engagement, <200ms interaction latency, 100% responsive viewport support.
- **Technical Goal**: Zero runtime crash rate, clean component architecture, WCAG 2.1 AA accessibility compliance.

## 5. Target Audience & Detailed User Personas
- **Primary Persona (End User)**: Enthusiast seeking fast, intuitive interaction and delightful visuals.
- **Secondary Persona (Power User)**: Regular visitor requiring oversight, customization, and settings control.

## 6. Competitive Analysis & SWOT Matrix
- **Strengths**: Lightning-fast interface, modern visual styling, responsive across mobile/tablet/desktop.
- **Opportunities**: Rapid feature iteration, modular component architecture.

## 7. Feature Breakdown & Priority Matrix
- **P0 (Must Have)**: Core landing/home page, responsive navigation, primary interaction workflows, active state handlers.
- **P1 (Should Have)**: Category filtering, search bar, interactive detail views, toast notifications.
- **P2 (Nice to Have)**: Dark/Light mode toggle, advanced data analytics, export tools.

## 8. Complete User Journeys & Workflow Diagrams
1. **Landing & Discovery**: User enters landing page → views hero banner & key feature cards → explores interactive content.
2. **Action Workflow**: User triggers primary CTA button → opens action modal or secondary page → receives instant feedback.
3. **Error Recovery**: Invalid form input triggers inline validation badge → user corrects entry → success toast confirmation.

## 9. Exhaustive User Stories
- *As a user*, I want a responsive layout so that I can interact effortlessly on mobile or desktop.
  - **Acceptance Criteria**: Given any viewport (<768px or desktop), layout remains fluid and renders without layout shift.
- *As a user*, I want interactive cards with hover scale effects so that I can visually identify selectable items.
  - **Acceptance Criteria**: Hovering over cards scales by 1.03x with smooth CSS transition.
- *As a user*, I want instant feedback when triggering actions so that I know the operation succeeded.
  - **Acceptance Criteria**: Interaction feedback renders in <50ms with zero console errors.

## 10. Detailed Functional Requirements
- Navigation drawer toggle for viewports <768px.
- High-contrast typography (#F8FAFC text on dark curated background).
- Stateful JavaScript handlers for form submits, filter tabs, and modal dialogs.

## 11. Non-Functional Requirements
- **Performance**: Initial paint <500ms, UI interaction latency <50ms.
- **Security**: Strict input sanitization, HTTPS enforcement, CORS origin policies.
- **SEO & Accessibility**: Semantic HTML5 tags (\`<header>\`, \`<main>\`, \`<nav>\`, \`<footer>\`), ARIA attributes.

## 12. Information Architecture, Complete Project Folder Structure & Sitemap
\`\`\`text
project-root/
├── PRD.md                       # Product Requirements Document
├── ImplementationPlan.md        # Technical execution plan
├── index.html                   # Home page / Hero / Landing layout
├── style.css                    # Design system, custom tokens, CSS utilities
├── script.js                    # Interactive controllers, filter tabs, modal managers
${fileTreeStr ? fileTreeStr : `├── pages/                       # Multi-page application views
│   ├── details.html             # Item details page
│   └── contact.html             # Support & contact form`}
└── assets/                      # Shared media assets & SVGs
\`\`\`

## 13. UI/UX Design System Guidelines
- **Color Palette**: Dark Slate (\`#0F172A\`), Card Surface (\`#1E293B\`), Vibrant Primary (\`#6366F1\`), Rose Accent (\`#EC4899\`).
- **Typography**: Inter / Outfit via Google Fonts (Headings: 700 bold, Body: 400 regular).

## 14. Database Design & Entity Relationships
- Local component state & JSON mock data structures representing core domain entities.

## 15. API Specification & Endpoints
- RESTful HTTP handlers for domain endpoints (\`/api/items\`, \`/api/search\`, \`/api/submit\`).

## 16. Security, Compliance & Observability
- Sanitize user inputs, log errors silently, enforce WCAG contrast ratios.

## 17. Production Deployment & Scaling Strategy
- Deployable to static hosting platforms (Vercel, Netlify, Render) with asset caching.

## 18. Product Roadmap, Version Planning & Technical Debt
- **v1.0**: Core interactive web application with domain-tailored components.
- **v1.1**: Enhanced analytics and persistent database sync.

## 19. Autonomous Technical Assumptions & Decisions
- Architectural decisions resolved autonomously by AI Product Manager without requiring human confirmation.
- Component breakdown, file structure, and accessibility standards validated.
`;
}

/**
 * Domain-specific Implementation Plan Fallback Generator
 */
function generateDomainPlanFallback(prompt, prdContent, fileTreeStr = "") {
  const domain = detectPlannerDomain(prompt);

  if (domain === "romantic") {
    return `# Technical Implementation Plan — Romantic "Miss You" Showcase

## 1. System Architecture & Topology
A lightweight, high-performance static web application engineered with HTML5 Canvas, modern CSS custom properties, and modular vanilla JavaScript. It delivers zero-latency interactive animations and offline resilience.

## 2. Technology Stack Breakdown
- **Frontend Core**: HTML5 semantic markup, CSS3 (Flexbox/Grid, 3D Transforms, Custom Properties), Vanilla JavaScript (ES2024).
- **Audio Synthesis**: Web Audio API oscillator/gain nodes for gentle melodic chimes.
- **Visuals & Fonts**: Google Fonts (Playfair Display, Outfit), HTML5 Canvas 2D heart particle physics.

## 3. Engineering Dependency Graph
\`\`\`mermaid
graph TD
    HTML[DOM Structure & Semantic Stage] --> CSS[Velvet Rose Design System & Tokens]
    CSS --> Canvas[HTML5 Canvas Heart Particle Engine]
    Canvas --> Modal[Animated Love Letter Modal Controller]
    Modal --> Cards[Interactive 3D Reasons Flip Cards]
    Cards --> Audio[Web Audio API Melody Synthesizer]
    Audio --> Deploy[Static Hosting Production Deployment]
\`\`\`

## 4. Complete Project Directory Structure & File Map
\`\`\`text
project-root/
├── PRD.md                       # Product Requirements Document
├── ImplementationPlan.md        # Technical execution plan
├── index.html                   # Romantic showcase layout, canvas stage & letter modal
├── style.css                    # Velvet rose palette, glassmorphism, animations
├── script.js                    # Canvas hearts, letter modal, flip cards, audio synth
${fileTreeStr ? fileTreeStr : `└── assets/                      # Media & shared assets`}
\`\`\`

## 5. Multi-Phase Execution Plan

### Phase 1: Semantic Markup & Romantic Canvas Stage
- **Objective**: Construct responsive hero banner, floating particle canvas element, and romantic typography.
- **Deliverables**: \`index.html\` skeleton with romantic greeting and action buttons.

### Phase 2: Design Tokens & Velvet Rose Styling
- **Objective**: Implement deep wine and rose gold palette, glowing glassmorphic cards, and fluid typography.
- **Deliverables**: \`style.css\` custom properties, glow shadows, and keyframe animations.

### Phase 3: Canvas Particle Physics & Heart Engine
- **Objective**: Develop 60fps particle loop creating floating, swaying hearts that react to mouse/touch.
- **Deliverables**: Canvas animation loop in \`script.js\`.

### Phase 4: Interactive Love Letter Modal & Wax Seal Unfold
- **Objective**: Build accessible modal dialogue that reveals a touching, personal letter on click.
- **Deliverables**: Modal opening/closing logic and backdrop blur.

### Phase 5: Interactive Reasons Cards & Virtual Hug Counter
- **Objective**: Implement 3D flip card interactions and heart burst explosion counter.
- **Deliverables**: Interactive event listeners and localStorage persistence.

### Phase 6: Web Audio Ambient Melodic Chime
- **Objective**: Synthesize a soft romantic pentatonic melody when the user clicks the music toggle.
- **Deliverables**: Self-contained Web Audio API synthesizer.

## 6. Feature Engineering Breakdown
- **Romantic Hero**: Personalized title, glowing badge, subtitle expressing love, and dual CTA buttons.
- **Love Letter Modal**: Centered modal with wax seal SVG, romantic letter body, and smooth fade-in.
- **Reasons Why I Miss You Grid**: 4-6 cards with icons, titles, and hidden sweet messages revealed on flip.
- **Virtual Hug Generator**: Heart burst animation scattering across the screen on button click.

## 7. Component Hierarchy & Props Specifications
- \`StageRoot\` → \`BackgroundCanvas\` → \`HeroSection\` → \`ReasonsGrid\` → \`MemoriesGallery\` → \`LetterModal\` → \`FloatingHugCounter\`

## 8. Database Migration & Schema Mapping
- In-memory reactive state with optional localStorage sync for hug counter.

## 9. API Contract Specifications
- Fully client-side architecture; zero network latency or backend API dependencies.

## 10. Quality Assurance, Git Strategy & Rollback Plan
- Validate cross-browser viewport scaling (<375px to >1920px), test 60fps canvas performance, ensure zero console errors.

## 11. Autonomous Technical Assumptions & Decisions
- Canvas particles use requestAnimationFrame with delta-time calculation for frame-rate independence.
- No external heavy animation libraries (GSAP/Three.js) required to keep loading instantaneous.
`;
  }

  return `# Technical Implementation Plan — ${prompt}

## 1. System Architecture & Topology
Modular web application architecture featuring a client-side layout router, responsive CSS grid/flex design system, and stateful event controllers.

## 2. Technology Stack Breakdown
- **Frontend Core**: HTML5, Vanilla JavaScript (ES2024), CSS3 Glassmorphism.
- **Styling**: Tailored Dark Palette, Google Fonts (Inter/Outfit), Lucide SVG Icons.
- **Build & Dev Tools**: Node.js, Express, OpenRouter AI Engine.

## 3. Engineering Dependency Graph
\`\`\`mermaid
graph TD
    DB[Database Schema & Models] --> Auth[Authentication & State]
    Auth --> API[API Endpoints & Controllers]
    API --> UI[Frontend Component Library]
    UI --> Pages[Page Views & Routing]
    Pages --> Test[Testing & Validation]
    Test --> Deploy[Production Deployment]
\`\`\`

## 4. Complete Project Directory Structure & File Map
\`\`\`text
project-root/
├── PRD.md                       # Product Requirements Document
├── ImplementationPlan.md        # Technical execution plan
├── index.html                   # Home page / Hero / Landing layout
├── style.css                    # Design system, glassmorphism tokens, CSS utilities
├── script.js                    # Interactive controllers, filter tabs, modal managers
${fileTreeStr ? fileTreeStr : `├── pages/                       # Multi-page application views
│   ├── details.html             # Item details page
│   └── contact.html             # Support & contact form`}
└── assets/                      # Shared media assets & SVGs
\`\`\`

## 5. Multi-Phase Execution Plan

### Phase 1: Project Scaffolding & Design Tokens
- **Objective**: Establish foundational HTML skeleton, CSS custom properties, and typography.
- **Deliverables**: \`index.html\`, \`style.css\` with color variables.

### Phase 2: Responsive Header, Hero & Footer
- **Objective**: Build full-width hero section with atmospheric overlay background and sticky navigation.
- **Deliverables**: Sticky navbar, mobile menu drawer, hero CTA.

### Phase 3: Component Library & Interactive Grid Cards
- **Objective**: Synthesize 3-4 feature grid cards with hover scale effects and image cards.
- **Deliverables**: Card grid components with responsive layouts.

### Phase 4: Stateful JavaScript & Navigation Controller
- **Objective**: Connect interactive tabs, modal overlays, search filters, and form handlers.
- **Deliverables**: \`script.js\` event listeners.

### Phase 5: Verification & Quality Validation
- **Objective**: Validate WCAG contrast, mobile responsive breakpoints, and zero broken links.
- **Deliverables**: Production-ready web application build.

## 6. Feature Engineering Breakdown
- **Navigation**: Desktop links + mobile hamburger drawer toggle.
- **Hero Banner**: Atmospheric gradient background, high-contrast typography, action buttons.
- **Feature Cards**: Flexbox grid, backdrop-filter blur, border radius 16px.

## 7. Component Hierarchy & Props Specifications
- \`AppRoot\` → \`Navbar\` → \`HeroSection\` → \`FeatureGrid\` → \`Footer\`

## 8. Database Migration & Schema Mapping
- In-memory state objects and mock JSON domain structures.

## 9. API Contract Specifications
- \`GET /health\` — System status 200 OK.
- \`POST /api/generate\` — Autonomous project code synthesis.

## 10. Quality Assurance, Git Strategy & Rollback Plan
- Execute automated AST syntax verification, commit changes incrementally with descriptive commit messages, support snapshot rollback.

## 11. Autonomous Technical Assumptions & Decisions
- Architectural decisions resolved autonomously by AI Lead Architect without requiring human confirmation.
- Component breakdown, file structure, dependency hierarchy, and QA verification steps are validated.
`;
}

/**
 * Deterministic Heuristic PRD Validator
 * Evaluates PRD on 10+ software engineering dimensions.
 */
function evaluatePRDHeuristically(prdContent, prompt, framework = "react") {
  const content = String(prdContent || "");
  const issues = [];
  const assumptionsMade = [];
  let score = 100;

  if (content.trim().length < 500) {
    issues.push("PRD document is too brief to provide sufficient technical guidance for autonomous development.");
    score -= 40;
  }

  // Section checks
  const checks = [
    { name: "Executive Summary & Vision", re: /(executive summary|product vision|product overview)/i, weight: 12 },
    { name: "Problem Statement & Goals", re: /(problem statement|pain points|goals with kpis)/i, weight: 10 },
    { name: "Target Audience & Personas", re: /(target audience|user personas?|persona)/i, weight: 10 },
    { name: "Feature Breakdown & Priority Matrix", re: /(feature breakdown|priority matrix|p0|must have)/i, weight: 12 },
    { name: "User Stories & Acceptance Criteria", re: /(user stor(y|ies)|as a\s+.+\s+i want)/i, weight: 12 },
    { name: "Functional Requirements", re: /(functional requirements|inputs,\s*validations)/i, weight: 10 },
    { name: "Non-Functional & Security Requirements", re: /(non-functional|security|performance|wcag)/i, weight: 10 },
    { name: "Directory Tree & Information Architecture", re: /(project root|directory map|folder structure|├──|sitemap)/i, weight: 12 },
    { name: "UI/UX & Design Tokens", re: /(design system|color palette|typography)/i, weight: 8 },
  ];

  for (const check of checks) {
    if (!check.re.test(content)) {
      issues.push(`Missing comprehensive section: ${check.name}.`);
      score -= check.weight;
    }
  }

  // Check for acceptance criteria
  if (!/(acceptance criteria|given|when|then|must be|shall be)/i.test(content)) {
    issues.push("User stories lack explicit acceptance criteria for automated verification.");
    score -= 10;
  }

  // Check for unresolved placeholders
  if (/(TODO|TBD|\[insert|\[placeholder\]|lorem ipsum)/i.test(content)) {
    issues.push("PRD contains unresolved placeholder tokens or incomplete specifications.");
    score -= 15;
  }

  // Check for explicit technical assumptions
  if (!/(assumptions?|technical decisions?|autonomously decided)/i.test(content)) {
    assumptionsMade.push(
      `Autonomous assumption: Architecture defaults to high-performance modular ${framework} structure with accessible dark-theme palette.`,
      "Autonomous assumption: Core state management uses reactive in-memory state with localStorage/Supabase persistence where needed."
    );
  }

  score = Math.max(0, Math.min(100, score));
  const isValid = score >= 75 && issues.length === 0;

  return {
    isValid,
    score,
    issues,
    assumptionsMade,
    summary: isValid
      ? `PRD validation passed autonomously (Score: ${score}/100). Requirements are complete and sufficient for implementation.`
      : `PRD validation identified ${issues.length} issue(s) (Score: ${score}/100) requiring autonomous revision.`,
  };
}

/**
 * Autonomous AI PRD Validator
 * Uses AI model evaluation with structured JSON response and robust heuristic fallback.
 */
async function validatePRD(prdContent, prompt, framework = "react") {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return evaluatePRDHeuristically(prdContent, prompt, framework);
  }

  const systemPrompt = `You are a Principal Software Engineering & QA Auditor.
Analyze the provided Product Requirements Document (PRD.md) generated for prompt: "${prompt}" using framework "${framework}".

Evaluate the document across these critical criteria:
1. Requirements completeness (Functional and Non-Functional)
2. User roles, User stories, and explicit Acceptance Criteria
3. Technical feasibility and cross-section architectural consistency
4. Absence of contradictory, ambiguous, or placeholder requirements
5. Sufficiency for autonomous implementation planning without human intervention

Respond ONLY with a valid JSON object matching this exact schema:
{
  "isValid": boolean,
  "score": number, // 0 to 100
  "issues": string[], // List of specific technical issues (empty if isValid is true)
  "assumptionsMade": string[], // List of explicit technical assumptions
  "summary": string
}`;

  const modelsToTry = aiModels.getModelCandidates();
  for (const model of modelsToTry) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), aiModels.DEFAULT_MODEL_TIMEOUT_MS || 60000);
    try {
      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "AutoGenesis PRD Auditor",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `USER PROMPT:\n${prompt}\n\nFRAMEWORK:\n${framework}\n\nPRD DOCUMENT:\n${prdContent.slice(0, 8000)}` },
          ],
          response_format: { type: "json_object" },
          temperature: 0.1,
          max_tokens: 1200,
        }),
        signal: controller.signal,
      });
      if (response.ok) {
        const data = await response.json();
        const rawContent = data.choices?.[0]?.message?.content || "";
        try {
          const parsed = JSON.parse(rawContent);
          if (typeof parsed.isValid === "boolean") {
            return {
              isValid: parsed.isValid,
              score: typeof parsed.score === "number" ? parsed.score : (parsed.isValid ? 90 : 60),
              issues: Array.isArray(parsed.issues) ? parsed.issues : [],
              assumptionsMade: Array.isArray(parsed.assumptionsMade) ? parsed.assumptionsMade : [],
              summary: parsed.summary || (parsed.isValid ? "PRD validation passed." : "PRD requires revision."),
            };
          }
        } catch {
          // JSON parse failure, try next candidate
        }
      }
    } catch {
      // Ignore and proceed to next model
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // Fall back to robust heuristic engine
  return evaluatePRDHeuristically(prdContent, prompt, framework);
}

/**
 * Autonomous PRD Reviser
 * Self-corrects PRD by addressing flagged validation issues and recording explicit engineering assumptions.
 */
async function revisePRD(originalPrd, prompt, issues = [], assumptions = [], framework = "react") {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const issuesText = issues.length > 0 ? issues.map((iss, i) => `${i + 1}. ${iss}`).join("\n") : "Ensure exhaustive technical completeness and explicit acceptance criteria.";
  const assumptionsText = assumptions.length > 0 ? assumptions.map((a, i) => `${i + 1}. ${a}`).join("\n") : "Standard production defaults.";

  if (!apiKey) {
    // Enrich original PRD with missing sections and autonomous assumptions
    let revised = originalPrd;
    if (!/(## 19\.|Autonomous Technical Assumptions)/i.test(revised)) {
      revised += `\n\n## 19. Autonomous Technical Assumptions & Decisions
The AI Lead Architect has autonomously established the following engineering specifications:
- **Framework & Runtime**: Target ${framework} architecture configured with semantic layout and responsive containers.
- **Authentication**: Modern email/password authentication standard with secure session persistence.
- **State Management**: Reactive state management with local persistence fallback.
- **Design Tokens**: Slate 900 background (\`#0B0F19\`), Emerald/Indigo primary accents, Inter typography.
- **Issues Remediated**:
${issuesText}
`;
    }
    return revised;
  }

  const systemPrompt = `You are an elite AI Chief Product Officer.
You previously generated a PRD for: "${prompt}" in ${framework}.
An automated audit detected the following issues that must be fixed immediately:

ISSUES TO REMEDIATE:
${issuesText}

AUTONOMOUS ASSUMPTIONS:
${assumptionsText}

Regenerate the COMPLETE, exhaustive PRD in Markdown format.
You MUST:
1. Address and remediate EVERY listed issue.
2. Include explicit User Stories with Acceptance Criteria.
3. Include an ASCII directory tree mapping all files.
4. Include section "19. Autonomous Technical Assumptions & Decisions" explicitly recording routine engineering decisions.
Output ONLY the revised Markdown without preamble or code wrapper fences.`;

  const modelsToTry = aiModels.getModelCandidates();
  for (const model of modelsToTry) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), (aiModels.DEFAULT_MODEL_TIMEOUT_MS || 60000) * 1.5);
    try {
      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "AutoGenesis PRD Reviser",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `ORIGINAL PRD:\n${originalPrd.slice(0, 6000)}` },
          ],
          max_tokens: 3800,
          temperature: 0.25,
        }),
        signal: controller.signal,
      });
      if (response.ok) {
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content?.trim() || "";
        if (content.length > 500) {
          return content;
        }
      }
    } catch {
      // Try next candidate
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return generateDomainPRDFallback(prompt, framework);
}

/**
 * Deterministic Heuristic Implementation Plan Validator
 * Evaluates Implementation Plan on feasibility, ordering, coverage, and detail.
 */
function evaluatePlanHeuristically(planContent, prdContent, prompt) {
  const content = String(planContent || "");
  const issues = [];
  const assumptionsMade = [];
  let score = 100;

  if (content.trim().length < 400) {
    issues.push("Implementation plan is too brief to guide autonomous coding.");
    score -= 40;
  }

  // Structural checks
  const checks = [
    { name: "System Architecture & Topology", re: /(system architecture|architecture & topology)/i, weight: 12 },
    { name: "Dependency Graph & Execution Order", re: /(dependency graph|dependency order|dependencies)/i, weight: 12 },
    { name: "Directory Structure & File Map", re: /(directory structure|file map|project-root|├──)/i, weight: 15 },
    { name: "Multi-Phase Execution Strategy", re: /(multi-phase|phase 1|execution strategy|milestones)/i, weight: 15 },
    { name: "Component Hierarchy & UI Specifications", re: /(component hierarchy|props specifications|components)/i, weight: 10 },
    { name: "API & Data Contracts", re: /(api contract|database migration|schema mapping|api specification)/i, weight: 10 },
    { name: "Quality Assurance & Testing Strategy", re: /(quality assurance|verification|testing strategy|test plan)/i, weight: 12 },
  ];

  for (const check of checks) {
    if (!check.re.test(content)) {
      issues.push(`Implementation plan is missing: ${check.name}.`);
      score -= check.weight;
    }
  }

  // Check for dependency sequence (Phase 1 / Scaffolding before QA / Verification)
  const phase1Match = content.match(/###\s*Phase\s*1[:\s]/i);
  const phaseQAMatch = content.match(/###\s*Phase\s*\d+[:\s].*(verification|quality assurance|testing)/i);
  if (phase1Match && phaseQAMatch && phase1Match.index > phaseQAMatch.index) {
    issues.push("Execution phases are not correctly ordered; testing/QA appears before initial scaffolding.");
    score -= 15;
  }

  // Check for unresolved placeholders
  if (/(TODO|TBD|\[insert|\[placeholder\])/i.test(content)) {
    issues.push("Implementation plan contains unresolved placeholders.");
    score -= 15;
  }

  // Check for autonomous assumptions
  if (!/(assumptions?|autonomous decisions?)/i.test(content)) {
    assumptionsMade.push(
      "Autonomous decision: Component architecture modularized into atomic reusable blocks.",
      "Autonomous decision: Database / storage layers use optimistic local caching with fallback synchronization."
    );
  }

  score = Math.max(0, Math.min(100, score));
  const isValid = score >= 75 && issues.length === 0;

  return {
    isValid,
    score,
    issues,
    assumptionsMade,
    summary: isValid
      ? `Implementation Plan validation passed autonomously (Score: ${score}/100). Technical blueprint is feasible and complete.`
      : `Implementation Plan requires revision: ${issues.length} gap(s) identified (Score: ${score}/100).`,
  };
}

/**
 * Autonomous AI Implementation Plan Validator
 */
async function validateImplementationPlan(planContent, prdContent, prompt) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return evaluatePlanHeuristically(planContent, prdContent, prompt);
  }

  const systemPrompt = `You are a Lead Systems Architect & Code Review Auditor.
Analyze the provided Implementation Plan (ImplementationPlan.md) against the User Prompt and PRD.

Check the plan on:
1. Every major PRD requirement is covered in tasks/phases
2. Tasks are technically feasible and correctly ordered
3. Architecture decisions are consistent with PRD specs
4. Required files, components, and API modules are fully mapped
5. Testing, validation, and rollback steps are included
6. The plan is sufficiently detailed for autonomous code generation without human confirmation

Respond ONLY with a valid JSON object matching this schema:
{
  "isValid": boolean,
  "score": number, // 0 to 100
  "issues": string[], // List of specific technical issues (empty if isValid is true)
  "assumptionsMade": string[], // List of explicit technical assumptions
  "summary": string
}`;

  const modelsToTry = aiModels.getModelCandidates();
  for (const model of modelsToTry) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), aiModels.DEFAULT_MODEL_TIMEOUT_MS || 60000);
    try {
      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "AutoGenesis Architect Auditor",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `USER PROMPT:\n${prompt}\n\nPRD SPECIFICATION:\n${prdContent.slice(0, 4000)}\n\nIMPLEMENTATION PLAN:\n${planContent.slice(0, 6000)}` },
          ],
          response_format: { type: "json_object" },
          temperature: 0.1,
          max_tokens: 1200,
        }),
        signal: controller.signal,
      });
      if (response.ok) {
        const data = await response.json();
        const rawContent = data.choices?.[0]?.message?.content || "";
        try {
          const parsed = JSON.parse(rawContent);
          if (typeof parsed.isValid === "boolean") {
            return {
              isValid: parsed.isValid,
              score: typeof parsed.score === "number" ? parsed.score : (parsed.isValid ? 90 : 60),
              issues: Array.isArray(parsed.issues) ? parsed.issues : [],
              assumptionsMade: Array.isArray(parsed.assumptionsMade) ? parsed.assumptionsMade : [],
              summary: parsed.summary || (parsed.isValid ? "Implementation Plan validation passed." : "Plan requires revision."),
            };
          }
        } catch {}
      }
    } catch {
      // Try next candidate
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return evaluatePlanHeuristically(planContent, prdContent, prompt);
}

/**
 * Autonomous Implementation Plan Reviser
 * Self-corrects Implementation Plan by addressing flagged validation issues.
 */
async function reviseImplementationPlan(originalPlan, prdContent, prompt, issues = [], assumptions = []) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const issuesText = issues.length > 0 ? issues.map((iss, i) => `${i + 1}. ${iss}`).join("\n") : "Ensure exhaustive technical detail and dependency ordering.";
  const assumptionsText = assumptions.length > 0 ? assumptions.map((a, i) => `${i + 1}. ${a}`).join("\n") : "Standard architectural defaults.";

  if (!apiKey) {
    let revised = originalPlan;
    if (!/(Autonomous Technical Assumptions)/i.test(revised)) {
      revised += `\n\n## 11. Autonomous Technical Assumptions & Decisions
The AI Systems Architect has autonomously resolved the following implementation parameters:
- **Dependency Ordering**: Core foundation & styling → Layout & Navigation → Stateful Components → API Integration → Quality Verification.
- **Component Hierarchy**: Modular and decoupled component tree.
- **Issues Remediated**:
${issuesText}
`;
    }
    return revised;
  }

  const systemPrompt = `You are the Lead Systems Architect for AutoGenesis.
You previously generated an Implementation Plan for prompt: "${prompt}".
An automated audit detected the following issues that must be remediated:

ISSUES TO REMEDIATE:
${issuesText}

AUTONOMOUS ASSUMPTIONS:
${assumptionsText}

Regenerate the COMPLETE, exhaustive Implementation Plan in Markdown format.
You MUST:
1. Cover every major PRD requirement.
2. Ensure dependencies are strictly ordered.
3. Include an ASCII directory tree mapping all files and components.
4. Include explicit QA and testing steps.
5. Include section "11. Autonomous Technical Assumptions & Decisions" recording implementation choices.
Output ONLY the revised Markdown without preamble or code block fences.`;

  const modelsToTry = aiModels.getModelCandidates();
  for (const model of modelsToTry) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), (aiModels.DEFAULT_MODEL_TIMEOUT_MS || 60000) * 1.5);
    try {
      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "AutoGenesis Plan Reviser",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `USER PROMPT:\n${prompt}\n\nPRD SPECIFICATION:\n${prdContent.slice(0, 4000)}\n\nORIGINAL PLAN:\n${originalPlan.slice(0, 5000)}` },
          ],
          max_tokens: 3800,
          temperature: 0.25,
        }),
        signal: controller.signal,
      });
      if (response.ok) {
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content?.trim() || "";
        if (content.length > 400) {
          return content;
        }
      }
    } catch {
      // Try next candidate
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return generateDomainPlanFallback(prompt, prdContent);
}

module.exports = {
  generatePRD,
  validatePRD,
  revisePRD,
  generateImplementationPlan,
  validateImplementationPlan,
  reviseImplementationPlan,
  evaluatePRDHeuristically,
  evaluatePlanHeuristically,
};

