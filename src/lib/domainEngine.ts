/**
 * AutoGenesis Domain-Specific Application Synthesis Engine
 *
 * Generates complete, executable, responsive, and aesthetically stunning
 * web applications for any domain (automotive, bookstore, restaurant,
 * portfolio, real-estate, task management, or custom).
 *
 * Guaranteed:
 * - NO generic "Module Alpha"
 * - NO "Interactive Control Center"
 * - NO "State Persistence Engine"
 * - NO "Telemetry & Performance Monitor"
 * - Realistic domain entities, specifications, interactions, and design tokens.
 */

import { analyzePromptDomain, type DomainSpecification } from "./domainSpec";
import type { AutonomousProject } from "./autonomousFallback";

export function synthesizeDomainProject(
  rawPrompt: string,
  framework = "auto"
): AutonomousProject {
  const spec: DomainSpecification = analyzePromptDomain(rawPrompt);
  const p = rawPrompt.trim();

  const titleHtml = spec.title;
  const primaryColor = spec.palette.primary;
  const secondaryColor = spec.palette.secondary;
  const bgColor = spec.palette.background;
  const cardBg = spec.palette.cardBg;
  const textColor = spec.palette.text;
  const accentColor = spec.palette.accent;

  // Generate HTML
  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>${titleHtml}</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
</head>
<body>
  <!-- Navigation Header -->
  <header class="site-header" data-project="${spec.appName}">
    <!-- ${spec.appName} -->
    <div class="header-inner">
      <div class="brand">
        <span class="brand-logo-mark">◈</span>
        <span class="brand-name">${spec.appName.replace(/-/g, " ")}</span>
      </div>
      <nav class="nav-links">
        <a href="#showcase" class="nav-link active">Showcase</a>
        <a href="#specifications" class="nav-link">Specifications</a>
        <a href="#about" class="nav-link">About</a>
      </nav>
      <div class="header-actions">
        <button id="primaryHeaderCta" class="btn btn-primary btn-sm">${spec.heroSection.ctaText}</button>
      </div>
    </div>
  </header>

  <!-- Hero Section -->
  <section class="hero-section">
    <div class="hero-backdrop"></div>
    <div class="hero-content">
      <div class="badge-pill">
        <span class="badge-dot"></span>
        <span class="badge-text">${spec.heroSection.badge}</span>
      </div>
      <h1 class="hero-title">${spec.heroSection.headline}</h1>
      <p class="hero-subtitle">${spec.heroSection.subtitle}</p>
      <div class="hero-cta-group">
        <button id="heroPrimaryCta" class="btn btn-primary">${spec.heroSection.ctaText}</button>
        ${
          spec.heroSection.ctaSecondaryText
            ? `<button id="heroSecondaryCta" class="btn btn-secondary">${spec.heroSection.ctaSecondaryText}</button>`
            : ""
        }
      </div>
    </div>
  </section>

  <!-- Main Showcase Container -->
  <main class="main-container" id="showcase">
    <!-- Filter and Search Controls -->
    <div class="controls-bar">
      <div class="search-box">
        <span class="search-icon">🔍</span>
        <input type="text" id="domainSearchInput" placeholder="Search ${spec.entityPlural.toLowerCase()} by name, keyword or specs..." />
      </div>
      <div class="category-tabs" id="categoryTabs">
        ${spec.filterCategories
          .map(
            (cat, idx) =>
              `<button class="tab-btn ${idx === 0 ? "active" : ""}" data-category="${cat}">${cat}</button>`
          )
          .join("\n        ")}
      </div>
    </div>

    <!-- Active Entity Counter & Meta -->
    <div class="results-meta">
      <span id="resultsCount">Showing ${spec.entities.length} ${spec.entityPlural}</span>
      <div class="sort-selector">
        <label for="sortOption">Sort by:</label>
        <select id="sortOption">
          <option value="featured">Featured First</option>
          <option value="name-asc">Name (A-Z)</option>
          <option value="name-desc">Name (Z-A)</option>
        </select>
      </div>
    </div>

    <!-- Entity Grid -->
    <div class="entity-grid" id="entityGrid">
      <!-- Injected by script.js -->
    </div>
  </main>

  <!-- Interactive Detail Modal -->
  <div class="modal-backdrop" id="detailModal" aria-hidden="true">
    <div class="modal-card">
      <button class="modal-close" id="modalCloseBtn" aria-label="Close modal">&times;</button>
      <div class="modal-body" id="modalBody">
        <!-- Dynamically rendered entity detail -->
      </div>
    </div>
  </div>

  <!-- Interactive Action Toast Notification -->
  <div class="toast-notification" id="toastNotification" role="alert">
    <span class="toast-icon">✓</span>
    <span class="toast-message" id="toastMessage">Success</span>
  </div>

  <!-- Footer -->
  <footer class="site-footer" id="about">
    <div class="footer-inner">
      <div class="footer-brand">
        <span class="brand-logo-mark">◈</span>
        <span class="brand-name">${spec.appName.replace(/-/g, " ")}</span>
        <p class="footer-tagline">${spec.tagline}</p>
      </div>
      <div class="footer-copyright">
        &copy; ${new Date().getFullYear()} ${spec.appName.replace(/-/g, " ")}. All rights reserved.
      </div>
    </div>
  </footer>

  <script src="script.js"></script>
</body>
</html>`;

  // Generate CSS
  const styleCss = `/* AutoGenesis Domain Design Tokens */
:root {
  --font-sans: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
  --font-heading: 'Space Grotesk', var(--font-sans);
  --color-primary: ${primaryColor};
  --color-secondary: ${secondaryColor};
  --color-bg: ${bgColor};
  --color-card-bg: ${cardBg};
  --color-text: ${textColor};
  --color-text-muted: #94a3b8;
  --color-border: rgba(255, 255, 255, 0.1);
  --color-accent: ${accentColor};
  --radius-sm: 8px;
  --radius-md: 14px;
  --radius-lg: 20px;
  --radius-full: 9999px;
  --shadow-card: 0 10px 30px -10px rgba(0, 0, 0, 0.5);
  --shadow-glow: 0 0 25px ${primaryColor}40;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: var(--font-sans);
  background-color: var(--color-bg);
  color: var(--color-text);
  line-height: 1.6;
  min-height: 100vh;
  overflow-x: hidden;
  position: relative;
}

/* Header */
.site-header {
  position: sticky;
  top: 0;
  z-index: 100;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  background: rgba(9, 9, 11, 0.75);
  border-bottom: 1px solid var(--color-border);
}

.header-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 16px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-heading);
  font-size: 1.25rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.brand-logo-mark {
  color: var(--color-primary);
  font-size: 1.4rem;
}

.nav-links {
  display: flex;
  align-items: center;
  gap: 24px;
}

.nav-link {
  color: var(--color-text-muted);
  text-decoration: none;
  font-size: 0.95rem;
  font-weight: 500;
  transition: color 0.2s;
}

.nav-link:hover, .nav-link.active {
  color: #ffffff;
}

/* Hero Section */
.hero-section {
  position: relative;
  padding: 80px 24px 60px;
  text-align: center;
  overflow: hidden;
  background: radial-gradient(circle at 50% 20%, ${primaryColor}22 0%, transparent 70%);
}

.hero-content {
  max-width: 840px;
  margin: 0 auto;
  position: relative;
  z-index: 2;
}

.badge-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  padding: 6px 16px;
  border-radius: var(--radius-full);
  font-size: 0.85rem;
  font-weight: 600;
  margin-bottom: 20px;
  color: #ffffff;
}

.badge-dot {
  width: 8px;
  height: 8px;
  background: var(--color-primary);
  border-radius: 50%;
  box-shadow: 0 0 10px var(--color-primary);
}

.hero-title {
  font-family: var(--font-heading);
  font-size: clamp(2.2rem, 5vw, 3.8rem);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.03em;
  margin-bottom: 20px;
  background: linear-gradient(135deg, #ffffff 30%, var(--color-text-muted) 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.hero-subtitle {
  font-size: 1.15rem;
  color: var(--color-text-muted);
  margin-bottom: 32px;
  max-width: 680px;
  margin-left: auto;
  margin-right: auto;
}

.hero-cta-group {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  flex-wrap: wrap;
}

/* Buttons */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 24px;
  border-radius: var(--radius-md);
  font-family: var(--font-sans);
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  border: none;
  text-decoration: none;
}

.btn-sm {
  padding: 8px 16px;
  font-size: 0.85rem;
}

.btn-primary {
  background: var(--color-primary);
  color: #ffffff;
  box-shadow: var(--shadow-glow);
}

.btn-primary:hover {
  transform: translateY(-2px);
  filter: brightness(1.1);
  box-shadow: 0 0 30px ${primaryColor}70;
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.08);
  color: #ffffff;
  border: 1px solid var(--color-border);
}

.btn-secondary:hover {
  background: rgba(255, 255, 255, 0.14);
  transform: translateY(-2px);
}

/* Controls Bar */
.main-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 40px 24px 80px;
}

.controls-bar {
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-bottom: 28px;
}

@media (min-width: 768px) {
  .controls-bar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.search-box {
  position: relative;
  flex: 1;
  max-width: 480px;
}

.search-icon {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--color-text-muted);
  font-size: 0.9rem;
}

.search-box input {
  width: 100%;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--color-border);
  padding: 12px 16px 12px 40px;
  border-radius: var(--radius-md);
  color: #ffffff;
  font-family: var(--font-sans);
  font-size: 0.95rem;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.search-box input:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px ${primaryColor}30;
}

.category-tabs {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.tab-btn {
  background: rgba(255, 255, 255, 0.04);
  color: var(--color-text-muted);
  border: 1px solid var(--color-border);
  padding: 8px 16px;
  border-radius: var(--radius-full);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
}

.tab-btn:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.08);
}

.tab-btn.active {
  background: var(--color-primary);
  color: #ffffff;
  border-color: var(--color-primary);
}

/* Results Meta */
.results-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.sort-selector {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sort-selector select {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--color-border);
  color: #ffffff;
  padding: 6px 12px;
  border-radius: var(--radius-sm);
  outline: none;
  font-size: 0.85rem;
}

/* Entity Grid */
.entity-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 24px;
}

.entity-card {
  background: var(--color-card-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 24px;
  box-shadow: var(--shadow-card);
  transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.3s, box-shadow 0.3s;
  display: flex;
  flex-direction: column;
  position: relative;
}

.entity-card:hover {
  transform: translateY(-4px);
  border-color: var(--color-primary);
  box-shadow: 0 15px 35px -10px rgba(0, 0, 0, 0.7), 0 0 20px ${primaryColor}25;
}

.card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 12px;
}

.card-category {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-primary);
  font-weight: 700;
}

.card-badge {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  padding: 4px 10px;
  border-radius: var(--radius-full);
  font-size: 0.75rem;
  font-weight: 600;
  color: #ffffff;
}

.card-title {
  font-family: var(--font-heading);
  font-size: 1.35rem;
  font-weight: 700;
  margin-bottom: 4px;
  color: #ffffff;
}

.card-subtitle {
  font-size: 0.9rem;
  color: var(--color-text-muted);
  margin-bottom: 14px;
}

.card-description {
  font-size: 0.92rem;
  color: #cbd5e1;
  margin-bottom: 20px;
  line-height: 1.5;
  flex-grow: 1;
}

/* Specs Box */
.card-specs-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  background: rgba(0, 0, 0, 0.3);
  padding: 12px 14px;
  border-radius: var(--radius-md);
  margin-bottom: 20px;
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.spec-item {
  display: flex;
  flex-direction: column;
}

.spec-label {
  font-size: 0.75rem;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.spec-value {
  font-size: 0.95rem;
  font-weight: 700;
  color: #ffffff;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 16px;
  border-top: 1px solid var(--color-border);
}

.card-price {
  font-family: var(--font-heading);
  font-size: 1.25rem;
  font-weight: 700;
  color: #ffffff;
}

/* Modal */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.8);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.25s ease;
}

.modal-backdrop.active {
  opacity: 1;
  pointer-events: auto;
}

.modal-card {
  background: #18181b;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  max-width: 620px;
  width: 100%;
  max-height: 90vh;
  overflow-y: auto;
  padding: 32px;
  position: relative;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.8);
  transform: translateY(20px);
  transition: transform 0.25s ease;
}

.modal-backdrop.active .modal-card {
  transform: translateY(0);
}

.modal-close {
  position: absolute;
  top: 20px;
  right: 20px;
  background: rgba(255, 255, 255, 0.08);
  border: none;
  color: #ffffff;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  font-size: 1.4rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
}

.modal-close:hover {
  background: var(--color-primary);
}

/* Toast Notification */
.toast-notification {
  position: fixed;
  bottom: 24px;
  right: 24px;
  background: #10b981;
  color: #ffffff;
  padding: 12px 20px;
  border-radius: var(--radius-md);
  font-size: 0.9rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 10px;
  box-shadow: 0 10px 25px -5px rgba(16, 185, 129, 0.4);
  transform: translateY(100px);
  opacity: 0;
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
  z-index: 2000;
}

.toast-notification.show {
  transform: translateY(0);
  opacity: 1;
}

/* Footer */
.site-footer {
  border-top: 1px solid var(--color-border);
  padding: 40px 24px;
  background: rgba(0, 0, 0, 0.5);
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.footer-inner {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
  align-items: center;
  text-align: center;
}

@media (min-width: 768px) {
  .footer-inner {
    flex-direction: row;
    justify-content: space-between;
    text-align: left;
  }
}
`;

  // Generate JS
  const scriptJs = `// AutoGenesis Domain Interactive Controller
(function() {
  const initialEntities = ${JSON.stringify(spec.entities, null, 2)};
  const entityName = "${spec.entityName}";
  const entityPlural = "${spec.entityPlural}";

  let currentCategory = "${spec.filterCategories[0] || "All"}";
  let searchQuery = "";
  let sortOption = "featured";

  const entityGrid = document.getElementById("entityGrid");
  const searchInput = document.getElementById("domainSearchInput");
  const categoryTabs = document.getElementById("categoryTabs");
  const resultsCount = document.getElementById("resultsCount");
  const sortSelect = document.getElementById("sortOption");
  const detailModal = document.getElementById("detailModal");
  const modalBody = document.getElementById("modalBody");
  const modalCloseBtn = document.getElementById("modalCloseBtn");
  const toast = document.getElementById("toastNotification");
  const toastMsg = document.getElementById("toastMessage");

  function showToast(message) {
    if (!toast) return;
    toastMsg.textContent = message;
    toast.classList.add("show");
    setTimeout(() => {
      toast.classList.remove("show");
    }, 3200);
  }

  function getFilteredEntities() {
    return initialEntities.filter(entity => {
      const matchesCat = currentCategory === "All" ||
        currentCategory === "All ${spec.entityPlural}" ||
        currentCategory === "All Menu" ||
        currentCategory === "All Books" ||
        currentCategory === "All Properties" ||
        currentCategory === "All Tasks" ||
        currentCategory === "All Works" ||
        entity.category.toLowerCase() === currentCategory.toLowerCase();

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q ||
        entity.name.toLowerCase().includes(q) ||
        (entity.subtitle && entity.subtitle.toLowerCase().includes(q)) ||
        (entity.description && entity.description.toLowerCase().includes(q)) ||
        (entity.specs && Object.values(entity.specs).some(v => String(v).toLowerCase().includes(q)));

      return matchesCat && matchesSearch;
    }).sort((a, b) => {
      if (sortOption === "name-asc") return a.name.localeCompare(b.name);
      if (sortOption === "name-desc") return b.name.localeCompare(a.name);
      return 0;
    });
  }

  function renderEntities() {
    const list = getFilteredEntities();
    if (resultsCount) {
      resultsCount.textContent = \`Showing \${list.length} of \${initialEntities.length} \${entityPlural}\`;
    }

    if (list.length === 0) {
      entityGrid.innerHTML = \`
        <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: #94a3b8;">
          <p style="font-size: 1.2rem; margin-bottom: 8px;">No \${entityPlural.toLowerCase()} found.</p>
          <p style="font-size: 0.9rem;">Try changing your search terms or selecting a different category.</p>
        </div>
      \`;
      return;
    }

    entityGrid.innerHTML = list.map(item => {
      const specsHtml = item.specs ? \`
        <div class="card-specs-grid">
          \${Object.entries(item.specs).slice(0, 4).map(([k, v]) => \`
            <div class="spec-item">
              <span class="spec-label">\${k}</span>
              <span class="spec-value">\${v}</span>
            </div>
          \`).join("")}
        </div>
      \` : "";

      const priceHtml = item.price ? \`<span class="card-price">\${item.price}</span>\` : "";

      return \`
        <div class="entity-card" data-id="\${item.id}">
          <div class="card-top">
            <span class="card-category">\${item.category}</span>
            \${item.badge ? \`<span class="card-badge">\${item.badge}</span>\` : ""}
          </div>
          <h3 class="card-title">\${item.name}</h3>
          \${item.subtitle ? \`<div class="card-subtitle">\${item.subtitle}</div>\` : ""}
          <p class="card-description">\${item.description}</p>
          \${specsHtml}
          <div class="card-footer">
            \${priceHtml}
            <button class="btn btn-secondary btn-sm view-details-btn" data-id="\${item.id}">View Details →</button>
          </div>
        </div>
      \`;
    }).join("");

    // Attach view details listeners
    document.querySelectorAll(".view-details-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        const id = e.currentTarget.getAttribute("data-id");
        openDetailModal(id);
      });
    });
  }

  function openDetailModal(id) {
    const item = initialEntities.find(e => e.id === id);
    if (!item || !detailModal || !modalBody) return;

    const fullSpecsHtml = item.specs ? \`
      <div style="margin: 20px 0; background: rgba(0,0,0,0.4); border-radius: 12px; padding: 16px;">
        <h4 style="font-size: 0.85rem; text-transform: uppercase; color: #94a3b8; margin-bottom: 12px; letter-spacing: 0.05em;">Technical Specifications</h4>
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">
          \${Object.entries(item.specs).map(([k, v]) => \`
            <div>
              <div style="font-size: 0.75rem; color: #64748b;">\${k}</div>
              <div style="font-size: 1rem; font-weight: 700; color: #ffffff;">\${v}</div>
            </div>
          \`).join("")}
        </div>
      </div>
    \` : "";

    modalBody.innerHTML = \`
      <div style="margin-bottom: 16px;">
        <span style="font-size: 0.8rem; font-weight: 700; color: var(--color-primary); text-transform: uppercase;">\${item.category}</span>
        <h2 style="font-family: var(--font-heading); font-size: 1.8rem; margin: 4px 0 8px; color: #ffffff;">\${item.name}</h2>
        \${item.subtitle ? \`<div style="font-size: 1rem; color: #94a3b8;">\${item.subtitle}</div>\` : ""}
      </div>
      <p style="font-size: 1rem; color: #cbd5e1; line-height: 1.6; margin-bottom: 16px;">\${item.description}</p>
      \${fullSpecsHtml}
      <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--color-border);">
        \${item.price ? \`<div style="font-size: 1.4rem; font-weight: 800; color: #ffffff;">\${item.price}</div>\` : "<div></div>"}
        <button id="modalActionBtn" class="btn btn-primary">Inquire / Book \${entityName}</button>
      </div>
    \`;

    detailModal.classList.add("active");
    detailModal.setAttribute("aria-hidden", "false");

    const actionBtn = document.getElementById("modalActionBtn");
    if (actionBtn) {
      actionBtn.addEventListener("click", () => {
        detailModal.classList.remove("active");
        detailModal.setAttribute("aria-hidden", "true");
        showToast(\`Inquiry for "\${item.name}" registered successfully!\`);
      });
    }
  }

  function closeModal() {
    if (!detailModal) return;
    detailModal.classList.remove("active");
    detailModal.setAttribute("aria-hidden", "true");
  }

  // Event Listeners
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderEntities();
    });
  }

  if (categoryTabs) {
    categoryTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".tab-btn");
      if (!btn) return;
      categoryTabs.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentCategory = btn.getAttribute("data-category") || "All";
      renderEntities();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      sortOption = e.target.value;
      renderEntities();
    });
  }

  if (modalCloseBtn) {
    modalCloseBtn.addEventListener("click", closeModal);
  }

  if (detailModal) {
    detailModal.addEventListener("click", (e) => {
      if (e.target === detailModal) closeModal();
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && detailModal?.classList.contains("active")) {
      closeModal();
    }
  });

  const heroCta = document.getElementById("heroPrimaryCta");
  if (heroCta) {
    heroCta.addEventListener("click", () => {
      const showcase = document.getElementById("showcase");
      if (showcase) showcase.scrollIntoView({ behavior: "smooth" });
    });
  }

  const primaryHeaderCta = document.getElementById("primaryHeaderCta");
  if (primaryHeaderCta) {
    primaryHeaderCta.addEventListener("click", () => {
      showToast(\`\${spec.heroSection.ctaText} initiated.\`);
    });
  function loadItems() {
    renderItems();
  }

  function renderItems() {
    renderEntities();
  }

  // Initial render
  loadItems();
})();
`;

  return {
    projectName: spec.appName,
    description: `${spec.title}: ${spec.tagline}`,
    steps: [
      `Analyze prompt and synthesize domain architecture for ${spec.categoryName}`,
      `Configure industry design tokens (${primaryColor} / ${secondaryColor}) and glassmorphism styling`,
      `Construct responsive ${spec.entityPlural.toLowerCase()} showcase with hero section & specs`,
      `Implement multi-attribute search, category filtering, and modal interaction logic`,
    ],
    files: [
      {
        path: "index.html",
        language: "html",
        content: indexHtml,
      },
      {
        path: "style.css",
        language: "css",
        content: styleCss,
      },
      {
        path: "script.js",
        language: "javascript",
        content: scriptJs,
      },
    ],
  };
}
