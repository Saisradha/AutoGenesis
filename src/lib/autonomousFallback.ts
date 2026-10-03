/**
 * AutoGenesis Standalone Autonomous Synthesis Engine
 *
 * Provides high-fidelity, complete multi-file project synthesis directly
 * within Next.js API routes if the external backend server is offline,
 * unreachable, or rate-limited.
 */

import {
  extractMoviePromptDetails,
  generateMovieScreeningProject,
  generateMoviePRD,
  generateMoviePlan,
} from "./movieScreeningProject";
import { synthesizeDomainProject } from "./domainEngine";
import { analyzePromptDomain } from "./domainSpec";
import { validateProjectRelevance, repairOrRegenerateProject } from "./semanticValidator";

export interface AutonomousProject {
  projectName: string;
  description: string;
  steps: string[];
  files: Array<{
    path: string;
    content: string;
    language?: string;
  }>;
}

export function generateAutonomousFallback(rawPrompt: string, framework = "auto"): AutonomousProject {
  const prompt = (rawPrompt || "").toLowerCase();

  // 1. Movie Screening & Tickets
  const isMovieOrTicket =
    prompt.includes("movie") ||
    prompt.includes("screening") ||
    prompt.includes("ticket") ||
    prompt.includes("theatre") ||
    prompt.includes("cinema") ||
    prompt.includes("mirchi") ||
    prompt.includes("film") ||
    prompt.includes("auditorium") ||
    (prompt.includes("show") && (prompt.includes("book") || prompt.includes("seat") || prompt.includes("screen") || prompt.includes("watch")));

  if (isMovieOrTicket) {
    return generateMovieScreeningProject(rawPrompt);
  }

  // 2. Automotive & Car Showcase (Fixes Problem 1)
  const isAutomotive = /\b(car|cars|automobile|automobiles|automotive|vehicle|vehicles|dealership|motor|supercar|supercars|garage)\b/i.test(prompt) || prompt.includes("auto showcase");
  if (isAutomotive) {
    return synthesizeDomainProject(rawPrompt, framework);
  }

  // 3. Online Bookstore (exclude ticket booking or table booking)
  const isBookstore = /\b(bookstore|reading|novel|novels|library|literature|fiction)\b/i.test(prompt) || (/\bbooks?\b/i.test(prompt) && !prompt.includes("ticket") && !prompt.includes("table") && !prompt.includes("seat") && !prompt.includes("screening"));
  if (isBookstore) {
    return synthesizeDomainProject(rawPrompt, framework);
  }

  // 4. Restaurant & Dining
  const isRestaurant = /\b(restaurant|dining|food|menu|bistro|cafe|cuisine|dishes|chef)\b/i.test(prompt);
  if (isRestaurant) {
    return synthesizeDomainProject(rawPrompt, framework);
  }

  // 5. Real Estate & Property
  const isRealEstate = /\b(real estate|property|properties|realtor|villa|penthouses?|condos?|apartments?)\b/i.test(prompt);
  if (isRealEstate) {
    return synthesizeDomainProject(rawPrompt, framework);
  }

  // 6. Personal Portfolio (exclude financial/crypto portfolios)
  const isCryptoOrFinance = /\b(crypto|defi|finance|wallet|trading|stock|tokens?|bitcoin|ethereum)\b/i.test(prompt);
  const isPortfolio = !isCryptoOrFinance && /\b(developer portfolio|designer portfolio|personal portfolio|resume|cv|personal site|personal website)\b/i.test(prompt);
  if (isPortfolio) {
    return synthesizeDomainProject(rawPrompt, framework);
  }

  const isKidsOrCasualGame =
    prompt.includes("daughter") ||
    prompt.includes("son") ||
    prompt.includes("kid") ||
    prompt.includes("child") ||
    prompt.includes("children") ||
    prompt.includes("bored") ||
    prompt.includes("simple game") ||
    prompt.includes("fun game") ||
    prompt.includes("cartoon") ||
    prompt.includes("colorful") ||
    prompt.includes("balloon") ||
    prompt.includes("bubble") ||
    prompt.includes("play") ||
    prompt.includes("mini game") ||
    (prompt.includes("game") && !prompt.includes("cricket") && !prompt.includes("football") && !prompt.includes("sport"));

  if (isKidsOrCasualGame) {
    return {
      projectName: "WonderPlay-Game-Land",
      description: "Delightful, vibrant interactive playground designed for kids featuring Balloon Pop, Star Catcher, Cute Animal Memory Match, and Rainbow Sparkle Doodle Pad with Web Audio sound effects.",
      steps: [
        "Synthesize vibrant candy rainbow design tokens, bouncy typography & responsive canvas",
        "Build interactive 60fps Balloon Popper with physics wobble and pop animations",
        "Implement Magic Star Catcher game with touch/mouse controls and score multipliers",
        "Construct Animal Friends 3D flip card memory game with match fanfare",
        "Integrate Rainbow Sparkle Doodle drawing pad with cute stamps & Web Audio synthesizer",
      ],
      files: [
        {
          path: "index.html",
          language: "html",
          content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>🌈 WonderPlay — Magical Game Land for Kids ✨</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Outfit:wght@400;600;700;800&display=swap" rel="stylesheet">
</head>
<body>
  <!-- Celebratory Confetti Canvas -->
  <canvas id="confettiCanvas"></canvas>

  <!-- Cheerful Kid-Friendly Top Bar -->
  <header class="app-header">
    <div class="header-container">
      <div class="brand-title">
        <span class="brand-icon bounce">🌈</span>
        <span class="brand-text">WonderPlay</span>
      </div>
      <div class="stats-pills">
        <div class="pill star-pill">
          <span class="pill-icon">⭐</span>
          <span class="pill-label">Stars:</span>
          <span id="starScore" class="pill-val">0</span>
        </div>
        <button id="soundToggle" class="sound-btn" aria-label="Toggle Sound">
          <span id="soundIcon">🔊</span>
          <span id="soundText">Sound ON</span>
        </button>
      </div>
    </div>
  </header>

  <!-- Main Game Container -->
  <main class="main-wrapper">
    <!-- Game Selector Tabs -->
    <nav class="game-tabs" aria-label="Game Modes">
      <button class="tab-btn active" data-tab="balloons">
        <span class="tab-emoji">🎈</span>
        <span class="tab-title">Balloon Pop</span>
      </button>
      <button class="tab-btn" data-tab="stars">
        <span class="tab-emoji">⭐</span>
        <span class="tab-title">Star Catcher</span>
      </button>
      <button class="tab-btn" data-tab="memory">
        <span class="tab-emoji">🐱</span>
        <span class="tab-title">Animal Match</span>
      </button>
      <button class="tab-btn" data-tab="doodle">
        <span class="tab-emoji">🎨</span>
        <span class="tab-title">Rainbow Doodle</span>
      </button>
    </nav>

    <!-- SECTION 1: Balloon Popper -->
    <section id="game-balloons" class="game-section active">
      <div class="game-card">
        <div class="game-card-header">
          <h2>🎈 Pop the Floating Balloons!</h2>
          <p>Tap or click the balloons before they float away to the sky! Collect stars! ✨</p>
        </div>
        <div class="balloon-arena" id="balloonArena">
          <div class="arena-clouds">
            <span class="cloud cloud-1">☁️</span>
            <span class="cloud cloud-2">☁️</span>
            <span class="cloud cloud-3">☁️</span>
          </div>
          <div class="arena-instructions" id="balloonPrompt">
            <span>👉 Tap anywhere to pop balloons!</span>
          </div>
        </div>
        <div class="game-card-footer">
          <button class="fun-btn" id="spawnMoreBalloonsBtn">🎈 Spawn More Balloons</button>
          <div class="score-badge">Popped: <span id="poppedCount">0</span> 🎈</div>
        </div>
      </div>
    </section>

    <!-- SECTION 2: Star Catcher -->
    <section id="game-stars" class="game-section">
      <div class="game-card">
        <div class="game-card-header">
          <h2>⭐ Catch the Falling Stars!</h2>
          <p>Move your basket with your finger or mouse to catch rainbow stars & candy! 🍬</p>
        </div>
        <div class="catcher-arena" id="catcherArena">
          <canvas id="catcherCanvas"></canvas>
          <div class="catcher-overlay" id="catcherStartOverlay">
            <button class="play-big-btn" id="startCatcherBtn">▶️ Start Catching!</button>
          </div>
        </div>
        <div class="game-card-footer">
          <button class="fun-btn" id="restartCatcherBtn">🔄 Restart Game</button>
          <div class="score-badge">Caught: <span id="caughtCount">0</span> ⭐</div>
        </div>
      </div>
    </section>

    <!-- SECTION 3: Animal Friends Memory -->
    <section id="game-memory" class="game-section">
      <div class="game-card">
        <div class="game-card-header">
          <h2>🐱 Animal Friends Memory Match</h2>
          <p>Flip the cards to match the cute animals! Find all 6 pairs! 🦄🐼🐶</p>
        </div>
        <div class="memory-grid" id="memoryGrid"></div>
        <div class="game-card-footer">
          <button class="fun-btn" id="resetMemoryBtn">🔀 Shuffle & Play Again</button>
          <div class="score-badge">Matches: <span id="matchCount">0</span> / 6 🎉</div>
        </div>
      </div>
    </section>

    <!-- SECTION 4: Rainbow Magic Doodle -->
    <section id="game-doodle" class="game-section">
      <div class="game-card">
        <div class="game-card-header">
          <h2>🎨 Rainbow Magic Doodle Pad</h2>
          <p>Draw magical glowing artwork, pick rainbow colors, or place cute stamp stickers!</p>
        </div>
        <div class="doodle-toolbar">
          <div class="color-palette">
            <button class="color-btn rainbow-btn active" data-color="rainbow" title="Rainbow Brush">🌈</button>
            <button class="color-btn" data-color="#ff5398" style="background:#ff5398;" title="Pink"></button>
            <button class="color-btn" data-color="#fecb2e" style="background:#fecb2e;" title="Yellow"></button>
            <button class="color-btn" data-color="#06d6a0" style="background:#06d6a0;" title="Mint"></button>
            <button class="color-btn" data-color="#118ab2" style="background:#118ab2;" title="Cyan"></button>
            <button class="color-btn" data-color="#8338ec" style="background:#8338ec;" title="Purple"></button>
            <button class="color-btn" data-color="#ff70a6" style="background:#ff70a6;" title="Coral"></button>
          </div>
          <div class="stamp-tools">
            <span class="stamp-label">Stamps:</span>
            <button class="stamp-btn" data-stamp="⭐">⭐</button>
            <button class="stamp-btn" data-stamp="🦄">🦄</button>
            <button class="stamp-btn" data-stamp="💖">💖</button>
            <button class="stamp-btn" data-stamp="🍭">🍭</button>
            <button class="stamp-btn" data-stamp="🌈">🌈</button>
          </div>
        </div>
        <div class="doodle-canvas-wrapper">
          <canvas id="doodleCanvas"></canvas>
        </div>
        <div class="game-card-footer">
          <button class="fun-btn secondary-btn" id="clearDoodleBtn">🧹 Clear Canvas</button>
          <button class="fun-btn" id="cheerDoodleBtn">🎉 Show Off Artwork!</button>
        </div>
      </div>
    </section>
  </main>

  <!-- Celebration Toast -->
  <div id="cheerToast" class="cheer-toast">🌟 Awesome Job! You're a Superstar! 🌟</div>

  <footer class="app-footer">
    <p>💖 Made with Love for Play & Fun • Powered by AutoGenesis WonderPlay Engine</p>
  </footer>

  <script src="script.js"></script>
</body>
</html>`,
        },
        {
          path: "style.css",
          language: "css",
          content: `/* WonderPlay Kids Magical Playground Styles */
:root {
  --sky-top: #cbeafe;
  --sky-bot: #fef08a;
  --candy-pink: #ff5398;
  --candy-yellow: #fecb2e;
  --candy-cyan: #06d6a0;
  --candy-purple: #8338ec;
  --candy-coral: #ff70a6;
  --candy-blue: #118ab2;
  --text-dark: #1e1b4b;
  --text-muted: #64748b;
  --card-bg: #ffffff;
  --radius-xl: 24px;
  --radius-lg: 16px;
  --shadow-candy: 0 12px 30px rgba(131, 56, 236, 0.15);
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}

body {
  font-family: 'Fredoka', 'Outfit', -apple-system, sans-serif;
  background: linear-gradient(135deg, #e0f2fe 0%, #fef3c7 50%, #fce7f3 100%);
  min-height: 100vh;
  color: var(--text-dark);
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
}

#confettiCanvas {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 999;
}

/* Header */
.app-header {
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(12px);
  border-bottom: 2px solid rgba(255, 83, 152, 0.2);
  padding: 12px 20px;
  position: sticky;
  top: 0;
  z-index: 50;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05);
}

.header-container {
  max-width: 1000px;
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.brand-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1.6rem;
  font-weight: 700;
  background: linear-gradient(45deg, #ff5398, #8338ec, #06d6a0);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.brand-icon.bounce {
  display: inline-block;
  animation: bounce 2s infinite ease-in-out;
  -webkit-text-fill-color: initial;
}

.stats-pills {
  display: flex;
  align-items: center;
  gap: 10px;
}

.pill {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #fef3c7;
  border: 2px solid #facc15;
  padding: 6px 14px;
  border-radius: 999px;
  font-weight: 700;
  font-size: 1rem;
  color: #854d0e;
  box-shadow: 0 4px 8px rgba(250, 204, 21, 0.2);
}

.pill-val {
  font-size: 1.2rem;
  color: #b45309;
}

.sound-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #ede9fe;
  border: 2px solid #c4b5fd;
  color: #5b21b6;
  padding: 6px 14px;
  border-radius: 999px;
  font-family: inherit;
  font-weight: 700;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.2s;
}

.sound-btn:active { transform: scale(0.95); }

/* Main layout */
.main-wrapper {
  max-width: 1000px;
  margin: 16px auto;
  padding: 0 16px;
  flex: 1;
  width: 100%;
}

/* Tabs */
.game-tabs {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 12px;
  margin-bottom: 16px;
  scrollbar-width: none;
}
.game-tabs::-webkit-scrollbar { display: none; }

.tab-btn {
  flex: 1;
  min-width: 130px;
  background: rgba(255, 255, 255, 0.85);
  border: 2px solid transparent;
  border-radius: var(--radius-lg);
  padding: 10px 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  font-family: inherit;
  font-weight: 700;
  font-size: 0.95rem;
  color: var(--text-dark);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.05);
  transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
  white-space: nowrap;
}

.tab-btn:hover {
  transform: translateY(-2px);
  background: #ffffff;
}

.tab-btn.active {
  background: linear-gradient(135deg, #ff5398, #8338ec);
  color: #ffffff;
  border-color: #ffffff;
  box-shadow: 0 8px 20px rgba(255, 83, 152, 0.35);
  transform: scale(1.03);
}

.tab-emoji { font-size: 1.3rem; }

/* Game Sections */
.game-section {
  display: none;
  animation: fadeIn 0.3s ease forwards;
}
.game-section.active { display: block; }

.game-card {
  background: var(--card-bg);
  border-radius: var(--radius-xl);
  padding: 24px;
  box-shadow: var(--shadow-candy);
  border: 3px solid #ffffff;
}

.game-card-header {
  text-align: center;
  margin-bottom: 16px;
}

.game-card-header h2 {
  font-size: 1.5rem;
  color: #4338ca;
  margin-bottom: 6px;
}

.game-card-header p {
  color: var(--text-muted);
  font-size: 0.95rem;
}

.game-card-footer {
  margin-top: 18px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.fun-btn {
  background: linear-gradient(135deg, #06d6a0, #118ab2);
  color: #ffffff;
  border: none;
  border-radius: 999px;
  padding: 12px 24px;
  font-family: inherit;
  font-weight: 700;
  font-size: 1rem;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(6, 214, 160, 0.35);
  transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
  display: flex;
  align-items: center;
  gap: 8px;
}

.fun-btn:hover { transform: translateY(-2px) scale(1.02); }
.fun-btn:active { transform: scale(0.96); }

.fun-btn.secondary-btn {
  background: #f1f5f9;
  color: #475569;
  box-shadow: none;
  border: 2px solid #cbd5e1;
}

.score-badge {
  background: #fdf2f8;
  border: 2px solid #fbcfe8;
  color: #be185d;
  padding: 8px 18px;
  border-radius: 999px;
  font-weight: 700;
  font-size: 1rem;
}

/* 1. Balloon Arena */
.balloon-arena {
  height: 380px;
  background: linear-gradient(to bottom, #7dd3fc, #bae6fd 60%, #e0f2fe);
  border-radius: var(--radius-lg);
  position: relative;
  overflow: hidden;
  border: 3px dashed rgba(255, 255, 255, 0.8);
  box-shadow: inset 0 4px 12px rgba(0, 0, 0, 0.08);
  cursor: crosshair;
  touch-action: none;
}

.arena-clouds {
  position: absolute;
  top: 10px;
  width: 100%;
  display: flex;
  justify-content: space-around;
  pointer-events: none;
  opacity: 0.8;
  font-size: 2.2rem;
}

.cloud-1 { animation: floatCloud 8s infinite alternate ease-in-out; }
.cloud-2 { animation: floatCloud 12s infinite alternate ease-in-out; }
.cloud-3 { animation: floatCloud 10s infinite alternate ease-in-out; }

.arena-instructions {
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(255, 255, 255, 0.85);
  padding: 6px 16px;
  border-radius: 999px;
  font-size: 0.85rem;
  font-weight: 700;
  color: #0369a1;
  pointer-events: none;
}

.balloon {
  position: absolute;
  width: 60px;
  height: 75px;
  border-radius: 50% 50% 50% 50% / 40% 40% 60% 60%;
  cursor: pointer;
  transition: transform 0.1s;
  animation: sway 2.5s infinite alternate ease-in-out;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: inset -6px -6px 12px rgba(0, 0, 0, 0.15), 0 8px 16px rgba(0, 0, 0, 0.12);
}

.balloon::after {
  content: "";
  position: absolute;
  bottom: -6px;
  left: 50%;
  transform: translateX(-50%);
  width: 0;
  height: 0;
  border-left: 5px solid transparent;
  border-right: 5px solid transparent;
  border-bottom: 8px solid inherit;
}

.balloon .balloon-knot {
  position: absolute;
  bottom: -18px;
  width: 2px;
  height: 14px;
  background: rgba(255, 255, 255, 0.8);
}

.balloon:active { transform: scale(1.15); }

.pop-sparkle {
  position: absolute;
  pointer-events: none;
  font-size: 1.4rem;
  font-weight: 800;
  color: #f59e0b;
  animation: floatPop 0.6s ease-out forwards;
}

/* 2. Star Catcher Arena */
.catcher-arena {
  height: 380px;
  background: radial-gradient(circle at center, #1e1b4b 0%, #0f172a 100%);
  border-radius: var(--radius-lg);
  position: relative;
  overflow: hidden;
  box-shadow: inset 0 4px 12px rgba(0, 0, 0, 0.3);
}

#catcherCanvas {
  width: 100%;
  height: 100%;
  display: block;
}

.catcher-overlay {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
}

.catcher-overlay.hidden { display: none; }

.play-big-btn {
  background: linear-gradient(135deg, #fecb2e, #ff5398);
  color: #ffffff;
  font-size: 1.3rem;
  font-weight: 800;
  padding: 16px 36px;
  border-radius: 999px;
  border: 3px solid #ffffff;
  cursor: pointer;
  box-shadow: 0 8px 24px rgba(254, 203, 46, 0.4);
  animation: pulseBtn 1.5s infinite;
}

/* 3. Memory Match Grid */
.memory-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  max-width: 550px;
  margin: 0 auto;
  perspective: 1000px;
}

.memory-card {
  aspect-ratio: 1 / 1;
  background: none;
  border: none;
  cursor: pointer;
  position: relative;
  transform-style: preserve-3d;
  transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.memory-card.flipped { transform: rotateY(180deg); }
.memory-card.matched {
  transform: rotateY(180deg) scale(0.96);
  pointer-events: none;
}

.card-face {
  position: absolute;
  inset: 0;
  border-radius: var(--radius-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  backface-visibility: hidden;
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.08);
}

.card-front {
  background: linear-gradient(135deg, #a78bfa, #818cf8);
  border: 3px solid #ffffff;
  color: #ffffff;
  font-size: 1.8rem;
}

.card-back {
  background: #ffffff;
  border: 3px solid #ec4899;
  transform: rotateY(180deg);
  font-size: 2.4rem;
}

/* 4. Doodle Canvas */
.doodle-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
  background: #f8fafc;
  padding: 10px 16px;
  border-radius: var(--radius-lg);
}

.color-palette {
  display: flex;
  gap: 8px;
  align-items: center;
}

.color-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 2px solid #ffffff;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
  transition: transform 0.2s;
}

.color-btn.rainbow-btn {
  background: linear-gradient(135deg, red, orange, yellow, green, blue, indigo, violet);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
}

.color-btn.active {
  transform: scale(1.25);
  border-color: #1e1b4b;
}

.stamp-tools {
  display: flex;
  align-items: center;
  gap: 6px;
}

.stamp-label {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--text-muted);
}

.stamp-btn {
  background: #ffffff;
  border: 2px solid #e2e8f0;
  border-radius: 8px;
  width: 34px;
  height: 34px;
  font-size: 1.1rem;
  cursor: pointer;
  transition: all 0.2s;
}

.stamp-btn.active {
  background: #fdf2f8;
  border-color: #f43f5e;
  transform: scale(1.15);
}

.doodle-canvas-wrapper {
  height: 320px;
  border-radius: var(--radius-lg);
  overflow: hidden;
  border: 3px solid #e2e8f0;
  box-shadow: inset 0 2px 8px rgba(0, 0, 0, 0.05);
  background: #ffffff;
  touch-action: none;
}

#doodleCanvas {
  width: 100%;
  height: 100%;
  display: block;
  cursor: crosshair;
}

/* Toast */
.cheer-toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%) translateY(100px);
  background: linear-gradient(135deg, #ff5398, #fecb2e);
  color: #ffffff;
  padding: 12px 28px;
  border-radius: 999px;
  font-weight: 700;
  font-size: 1.1rem;
  box-shadow: 0 10px 25px rgba(255, 83, 152, 0.4);
  z-index: 1000;
  opacity: 0;
  transition: all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
  pointer-events: none;
  white-space: nowrap;
}

.cheer-toast.show {
  transform: translateX(-50%) translateY(0);
  opacity: 1;
}

/* Footer */
.app-footer {
  text-align: center;
  padding: 24px 16px;
  color: #64748b;
  font-size: 0.9rem;
  font-weight: 500;
}

/* Keyframes */
@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-6px); }
}

@keyframes sway {
  from { transform: rotate(-4deg); }
  to { transform: rotate(4deg); }
}

@keyframes floatCloud {
  from { transform: translateX(-15px); }
  to { transform: translateX(15px); }
}

@keyframes floatPop {
  0% { transform: scale(0.6) translateY(0); opacity: 1; }
  100% { transform: scale(1.4) translateY(-35px); opacity: 0; }
}

@keyframes pulseBtn {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.06); }
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Mobile Responsive */
@media (max-width: 640px) {
  .header-container {
    flex-direction: row;
    justify-content: space-between;
  }
  .brand-title { font-size: 1.3rem; }
  .pill { font-size: 0.85rem; padding: 4px 10px; }
  .sound-btn { font-size: 0.8rem; padding: 4px 10px; }
  .balloon-arena, .catcher-arena { height: 320px; }
  .memory-grid { gap: 8px; }
  .card-front { font-size: 1.4rem; }
  .card-back { font-size: 1.8rem; }
  .game-card { padding: 16px; }
}
`,
        },
        {
          path: "script.js",
          language: "javascript",
          content: `// WonderPlay Magical Playground Script
(function() {
  let stars = 0;
  let soundEnabled = true;
  let audioCtx = null;

  // Sound Engine (Web Audio API Synthesizer)
  function initAudio() {
    if (!audioCtx) {
      const AudioClass = window.AudioContext || window.webkitAudioContext;
      if (AudioClass) audioCtx = new AudioClass();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playPopTone() {
    if (!soundEnabled) return;
    initAudio();
    if (!audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(350, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(750, audioCtx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.13);
    } catch(e) {}
  }

  function playChimeTone() {
    if (!soundEnabled) return;
    initAudio();
    if (!audioCtx) return;
    try {
      const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + (idx * 0.06));
        gain.gain.setValueAtTime(0.2, audioCtx.currentTime + (idx * 0.06));
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (idx * 0.06) + 0.25);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + (idx * 0.06));
        osc.stop(audioCtx.currentTime + (idx * 0.06) + 0.3);
      });
    } catch(e) {}
  }

  function playFanfareTone() {
    if (!soundEnabled) return;
    initAudio();
    if (!audioCtx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C - E - G - C6
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + (idx * 0.1));
        gain.gain.setValueAtTime(0.25, audioCtx.currentTime + (idx * 0.1));
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (idx * 0.1) + 0.4);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + (idx * 0.1));
        osc.stop(audioCtx.currentTime + (idx * 0.1) + 0.45);
      });
    } catch(e) {}
  }

  // Star Score System
  function addStars(num) {
    stars += num;
    const scoreEl = document.getElementById("starScore");
    if (scoreEl) {
      scoreEl.innerText = stars;
      scoreEl.style.transform = "scale(1.3)";
      setTimeout(() => scoreEl.style.transform = "scale(1)", 200);
    }
    if (stars % 50 === 0) {
      triggerCheer("🌟 Superstar! You hit " + stars + " Stars! 🌟");
      launchConfetti();
      playFanfareTone();
    }
  }

  function triggerCheer(text) {
    const toast = document.getElementById("cheerToast");
    if (!toast) return;
    toast.innerText = text;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2500);
  }

  // Confetti Engine
  function launchConfetti() {
    const canvas = document.getElementById("confettiCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#ff5398", "#fecb2e", "#06d6a0", "#8338ec", "#118ab2", "#ff70a6"];
    const particles = [];
    for (let i = 0; i < 60; i++) {
      particles.push({
        x: canvas.width / 2,
        y: canvas.height / 2,
        vx: (Math.random() - 0.5) * 16,
        vy: (Math.random() - 0.7) * 16,
        size: Math.random() * 8 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
      });
    }

    function render() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.4;
        p.life -= 0.02;
        if (p.life > 0) {
          alive = true;
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.life;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.globalAlpha = 1;
      if (alive) requestAnimationFrame(render);
    }
    render();
  }

  // Tab Navigation
  const tabBtns = document.querySelectorAll(".tab-btn");
  const gameSections = document.querySelectorAll(".game-section");
  tabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      initAudio();
      tabBtns.forEach(b => b.classList.remove("active"));
      gameSections.forEach(s => s.classList.remove("active"));
      btn.classList.add("active");
      const target = document.getElementById("game-" + btn.dataset.tab);
      if (target) target.classList.add("active");
      if (btn.dataset.tab === "doodle") initDoodle();
      if (btn.dataset.tab === "stars") initCatcher();
    });
  });

  // Sound Toggle
  const soundBtn = document.getElementById("soundToggle");
  const soundText = document.getElementById("soundText");
  const soundIcon = document.getElementById("soundIcon");
  if (soundBtn) {
    soundBtn.addEventListener("click", () => {
      initAudio();
      soundEnabled = !soundEnabled;
      if (soundText) soundText.innerText = soundEnabled ? "Sound ON" : "Sound OFF";
      if (soundIcon) soundIcon.innerText = soundEnabled ? "🔊" : "🔇";
      soundBtn.style.opacity = soundEnabled ? "1" : "0.7";
    });
  }

  // 1. BALLOON POPPER
  const balloonColors = ["#ff5398", "#fecb2e", "#06d6a0", "#8338ec", "#118ab2", "#ff70a6"];
  const balloonArena = document.getElementById("balloonArena");
  const poppedCountEl = document.getElementById("poppedCount");
  let poppedCount = 0;
  let balloonTimer = null;

  function createBalloon() {
    if (!balloonArena) return;
    const balloon = document.createElement("div");
    balloon.className = "balloon";
    const col = balloonColors[Math.floor(Math.random() * balloonColors.length)];
    balloon.style.backgroundColor = col;
    balloon.style.setProperty("--knot-color", col);

    const knot = document.createElement("div");
    knot.className = "balloon-knot";
    balloon.appendChild(knot);

    const arenaWidth = balloonArena.clientWidth - 80;
    const startX = Math.random() * arenaWidth + 10;
    balloon.style.left = startX + "px";
    balloon.style.bottom = "-80px";

    let currentY = -80;
    const speed = Math.random() * 1.5 + 1.2;

    const interval = setInterval(() => {
      currentY += speed;
      balloon.style.bottom = currentY + "px";
      if (currentY > balloonArena.clientHeight + 80) {
        clearInterval(interval);
        if (balloon.parentNode) balloon.parentNode.removeChild(balloon);
      }
    }, 20);

    function popBalloon(e) {
      e.stopPropagation();
      clearInterval(interval);
      playPopTone();
      addStars(5);
      poppedCount++;
      if (poppedCountEl) poppedCountEl.innerText = poppedCount;

      const sparkle = document.createElement("div");
      sparkle.className = "pop-sparkle";
      sparkle.innerText = "+5 ⭐";
      sparkle.style.left = balloon.style.left;
      sparkle.style.bottom = balloon.style.bottom;
      balloonArena.appendChild(sparkle);
      setTimeout(() => sparkle.remove(), 600);

      if (balloon.parentNode) balloon.parentNode.removeChild(balloon);
      if (poppedCount % 10 === 0) {
        triggerCheer("🎈 Popped " + poppedCount + " Balloons! Incredible! 🎉");
        launchConfetti();
      }
    }

    balloon.addEventListener("mousedown", popBalloon);
    balloon.addEventListener("touchstart", (e) => { e.preventDefault(); popBalloon(e); });
    balloonArena.appendChild(balloon);
  }

  function startBalloonSpawner() {
    if (balloonTimer) clearInterval(balloonTimer);
    for (let i = 0; i < 4; i++) setTimeout(createBalloon, i * 400);
    balloonTimer = setInterval(() => {
      if (document.getElementById("game-balloons")?.classList.contains("active")) {
        createBalloon();
      }
    }, 1200);
  }

  const spawnMoreBtn = document.getElementById("spawnMoreBalloonsBtn");
  if (spawnMoreBtn) {
    spawnMoreBtn.addEventListener("click", () => {
      for (let i = 0; i < 5; i++) setTimeout(createBalloon, i * 200);
    });
  }

  // 2. STAR CATCHER
  let catcherCanvas, catcherCtx;
  let basketX = 150;
  let fallingItems = [];
  let catcherRunning = false;
  let caughtCount = 0;
  const caughtEl = document.getElementById("caughtCount");

  function initCatcher() {
    catcherCanvas = document.getElementById("catcherCanvas");
    if (!catcherCanvas) return;
    catcherCtx = catcherCanvas.getContext("2d");
    catcherCanvas.width = catcherCanvas.parentElement.clientWidth;
    catcherCanvas.height = catcherCanvas.parentElement.clientHeight;
    basketX = catcherCanvas.width / 2;

    function moveBasket(clientX) {
      const rect = catcherCanvas.getBoundingClientRect();
      basketX = Math.max(40, Math.min(catcherCanvas.width - 40, clientX - rect.left));
    }

    catcherCanvas.addEventListener("mousemove", (e) => moveBasket(e.clientX));
    catcherCanvas.addEventListener("touchmove", (e) => {
      if (e.touches.length > 0) moveBasket(e.touches[0].clientX);
    });
  }

  function startCatcher() {
    initAudio();
    initCatcher();
    const overlay = document.getElementById("catcherStartOverlay");
    if (overlay) overlay.classList.add("hidden");
    catcherRunning = true;
    fallingItems = [];

    function spawnItem() {
      if (!catcherRunning) return;
      const emojis = ["⭐", "🍬", "🍭", "💖", "💎"];
      fallingItems.push({
        x: Math.random() * (catcherCanvas.width - 60) + 30,
        y: -30,
        vy: Math.random() * 2 + 2,
        char: emojis[Math.floor(Math.random() * emojis.length)],
        size: 26,
      });
      setTimeout(spawnItem, 800 + Math.random() * 400);
    }
    spawnItem();

    function loop() {
      if (!catcherRunning) return;
      catcherCtx.clearRect(0, 0, catcherCanvas.width, catcherCanvas.height);

      // Draw starry night background sparkles
      catcherCtx.fillStyle = "rgba(255, 255, 255, 0.6)";
      for (let i = 0; i < 15; i++) {
        catcherCtx.fillRect((i * 67) % catcherCanvas.width, (i * 43) % catcherCanvas.height, 2, 2);
      }

      // Draw Basket (Cute Bunny Cart)
      const basketY = catcherCanvas.height - 45;
      catcherCtx.font = "38px sans-serif";
      catcherCtx.textAlign = "center";
      catcherCtx.fillText("🧺", basketX, basketY + 30);
      catcherCtx.font = "20px sans-serif";
      catcherCtx.fillText("🐰", basketX, basketY - 10);

      // Update falling items
      for (let i = fallingItems.length - 1; i >= 0; i--) {
        const item = fallingItems[i];
        item.y += item.vy;

        catcherCtx.font = item.size + "px sans-serif";
        catcherCtx.fillText(item.char, item.x, item.y);

        // Catch check
        if (item.y >= basketY - 15 && item.y <= basketY + 35 && Math.abs(item.x - basketX) < 40) {
          playChimeTone();
          addStars(10);
          caughtCount++;
          if (caughtEl) caughtEl.innerText = caughtCount;
          fallingItems.splice(i, 1);
          continue;
        }

        // Off screen
        if (item.y > catcherCanvas.height + 40) {
          fallingItems.splice(i, 1);
        }
      }

      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  const startCatcherBtn = document.getElementById("startCatcherBtn");
  if (startCatcherBtn) startCatcherBtn.addEventListener("click", startCatcher);
  const restartCatcherBtn = document.getElementById("restartCatcherBtn");
  if (restartCatcherBtn) restartCatcherBtn.addEventListener("click", startCatcher);

  // 3. ANIMAL MEMORY MATCH
  const animals = ["🦄", "🐼", "🐶", "🐱", "🦁", "🐰"];
  let memoryDeck = [...animals, ...animals];
  let flippedCards = [];
  let matchedPairs = 0;
  let lockBoard = false;
  const matchCountEl = document.getElementById("matchCount");

  function initMemoryGame() {
    const grid = document.getElementById("memoryGrid");
    if (!grid) return;
    grid.innerHTML = "";
    flippedCards = [];
    matchedPairs = 0;
    lockBoard = false;
    if (matchCountEl) matchCountEl.innerText = "0";

    // Shuffle
    memoryDeck.sort(() => Math.random() - 0.5);

    memoryDeck.forEach((emoji, idx) => {
      const card = document.createElement("div");
      card.className = "memory-card";
      card.dataset.emoji = emoji;

      const front = document.createElement("div");
      front.className = "card-face card-front";
      front.innerText = "❓";

      const back = document.createElement("div");
      back.className = "card-face card-back";
      back.innerText = emoji;

      card.appendChild(front);
      card.appendChild(back);

      card.addEventListener("click", () => {
        if (lockBoard || card.classList.contains("flipped") || card.classList.contains("matched")) return;
        initAudio();
        playPopTone();
        card.classList.add("flipped");
        flippedCards.push(card);

        if (flippedCards.length === 2) {
          lockBoard = true;
          const [c1, c2] = flippedCards;
          if (c1.dataset.emoji === c2.dataset.emoji) {
            setTimeout(() => {
              playChimeTone();
              addStars(20);
              c1.classList.add("matched");
              c2.classList.add("matched");
              matchedPairs++;
              if (matchCountEl) matchCountEl.innerText = matchedPairs;
              flippedCards = [];
              lockBoard = false;
              if (matchedPairs === animals.length) {
                triggerCheer("🎉 YAY! You matched all the cute animals! 🎉");
                launchConfetti();
                playFanfareTone();
              }
            }, 400);
          } else {
            setTimeout(() => {
              c1.classList.remove("flipped");
              c2.classList.remove("flipped");
              flippedCards = [];
              lockBoard = false;
            }, 900);
          }
        }
      });

      grid.appendChild(card);
    });
  }

  const resetMemoryBtn = document.getElementById("resetMemoryBtn");
  if (resetMemoryBtn) resetMemoryBtn.addEventListener("click", initMemoryGame);

  // 4. RAINBOW MAGIC DOODLE
  let doodleCanvas, doodleCtx;
  let isDrawing = false;
  let currentColor = "rainbow";
  let activeStamp = null;
  let hue = 0;

  function initDoodle() {
    doodleCanvas = document.getElementById("doodleCanvas");
    if (!doodleCanvas) return;
    doodleCtx = doodleCanvas.getContext("2d");
    doodleCanvas.width = doodleCanvas.parentElement.clientWidth;
    doodleCanvas.height = doodleCanvas.parentElement.clientHeight;
    doodleCtx.lineCap = "round";
    doodleCtx.lineJoin = "round";
    doodleCtx.lineWidth = 12;

    function getPos(e) {
      const rect = doodleCanvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return { x: clientX - rect.left, y: clientY - rect.top };
    }

    function startDraw(e) {
      initAudio();
      const pos = getPos(e);
      if (activeStamp) {
        doodleCtx.font = "38px sans-serif";
        doodleCtx.textAlign = "center";
        doodleCtx.fillText(activeStamp, pos.x, pos.y);
        playPopTone();
        addStars(2);
        return;
      }
      isDrawing = true;
      doodleCtx.beginPath();
      doodleCtx.moveTo(pos.x, pos.y);
    }

    function draw(e) {
      if (!isDrawing || activeStamp) return;
      const pos = getPos(e);
      if (currentColor === "rainbow") {
        hue = (hue + 4) % 360;
        doodleCtx.strokeStyle = "hsl(" + hue + ", 100%, 60%)";
      } else {
        doodleCtx.strokeStyle = currentColor;
      }
      doodleCtx.lineTo(pos.x, pos.y);
      doodleCtx.stroke();
    }

    function stopDraw() {
      if (isDrawing) addStars(1);
      isDrawing = false;
    }

    doodleCanvas.addEventListener("mousedown", startDraw);
    doodleCanvas.addEventListener("mousemove", draw);
    window.addEventListener("mouseup", stopDraw);

    doodleCanvas.addEventListener("touchstart", (e) => { e.preventDefault(); startDraw(e); });
    doodleCanvas.addEventListener("touchmove", (e) => { e.preventDefault(); draw(e); });
    window.addEventListener("touchend", stopDraw);
  }

  // Color picker buttons
  const colorBtns = document.querySelectorAll(".color-btn");
  colorBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      activeStamp = null;
      document.querySelectorAll(".stamp-btn").forEach(s => s.classList.remove("active"));
      colorBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentColor = btn.dataset.color;
    });
  });

  // Stamp picker buttons
  const stampBtns = document.querySelectorAll(".stamp-btn");
  stampBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      colorBtns.forEach(b => b.classList.remove("active"));
      if (activeStamp === btn.dataset.stamp) {
        activeStamp = null;
        btn.classList.remove("active");
        document.querySelector('.color-btn[data-color="rainbow"]')?.classList.add("active");
        currentColor = "rainbow";
      } else {
        stampBtns.forEach(s => s.classList.remove("active"));
        btn.classList.add("active");
        activeStamp = btn.dataset.stamp;
      }
    });
  });

  const clearDoodleBtn = document.getElementById("clearDoodleBtn");
  if (clearDoodleBtn) {
    clearDoodleBtn.addEventListener("click", () => {
      if (doodleCtx && doodleCanvas) {
        doodleCtx.clearRect(0, 0, doodleCanvas.width, doodleCanvas.height);
        playPopTone();
      }
    });
  }

  const cheerDoodleBtn = document.getElementById("cheerDoodleBtn");
  if (cheerDoodleBtn) {
    cheerDoodleBtn.addEventListener("click", () => {
      triggerCheer("🎨 Masterpiece! You're a true Little Artist! 💖");
      launchConfetti();
      playFanfareTone();
    });
  }

  // Initialize on load
  window.addEventListener("DOMContentLoaded", () => {
    startBalloonSpawner();
    initMemoryGame();
    setTimeout(initDoodle, 300);
  });
})();`,
        },
      ],
    };
  }

  const isRomantic =
    !prompt.includes("food") &&
    !prompt.includes("restaurant") &&
    !/\b(eat|eating|eats|eaten)\b/i.test(prompt) &&
    !prompt.includes("game") &&
    !prompt.includes("movie") &&
    (/\b(girlfriend|boyfriend|love letter|valentine)\b/i.test(prompt) ||
      (/\b(miss you|romantic)\b/i.test(prompt) && !prompt.includes("code")));

  if (isRomantic) {
    return {
      projectName: "Forever-Miss-You",
      description: "Heartfelt, interactive 'Miss You' web experience featuring animated floating hearts, interactive love letter, memory flip cards, polaroid gallery, and romantic melody.",
      steps: [
        "Synthesize velvet rose design tokens, glassmorphism & fluid typography",
        "Render 60fps HTML5 Canvas particle engine for floating, swaying hearts",
        "Build interactive love letter modal with animated wax seal unfold",
        "Construct 3D flip cards for 'Reasons Why I Miss You' sentiments",
        "Integrate Web Audio API romantic melody synthesizer & virtual hug explosions",
      ],
      files: [
        {
          path: "index.html",
          language: "html",
          content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>To The One I Miss Most in the World ❤️</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,600;0,700;0,800;1,400;1,600&display=swap" rel="stylesheet">
</head>
<body>
  <!-- Ambient Particle Canvas -->
  <canvas id="heartsCanvas"></canvas>

  <!-- Romantic Header -->
  <header class="navbar">
    <div class="nav-container">
      <div class="brand">
        <span class="heart-pulse">❤️</span>
        <span class="brand-text">Forever & Always</span>
      </div>
      <button class="music-btn" id="audioToggle" aria-label="Toggle Romantic Melody">
        <span class="music-icon">🎵</span>
        <span id="audioLabel">Play Sweet Melody</span>
      </button>
    </div>
  </header>

  <!-- Hero Section -->
  <main>
    <section class="hero-section">
      <div class="hero-container">
        <div class="badge-pill">
          <span class="sparkle">✨</span> Thinking of you every single second
        </div>
        <h1 class="hero-title">
          Every Moment Without You Feels <span class="text-glow">Incomplete</span>
        </h1>
        <p class="hero-subtitle">
          No matter how many miles stand between us, you are the first thought on my mind every morning and the sweetest dream every night. I built this little corner of the internet just to make you smile.
        </p>
        <div class="hero-actions">
          <button class="btn-primary" id="openLetterBtn">
            <span>💌</span> Read My Love Letter
          </button>
          <button class="btn-secondary" id="hugBtn">
            <span>🤗</span> Send Virtual Hug (<span id="hugCount">0</span>)
          </button>
        </div>
      </div>
    </section>

    <!-- Reasons Section -->
    <section class="reasons-section">
      <div class="section-container">
        <div class="section-header">
          <h2 class="section-title">Reasons Why I Miss You So Much</h2>
          <p class="section-subtitle">Click each card to reveal the little things that make you unforgettable</p>
        </div>
        <div class="cards-grid">
          <!-- Card 1 -->
          <div class="flip-card" tabindex="0">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <div class="card-icon">✨</div>
                <h3>Your Radiant Smile</h3>
                <p class="tap-hint">Tap to reveal ❤️</p>
              </div>
              <div class="flip-card-back">
                <p>The way your eyes crinkle and your entire face lights up when you laugh. It's the most gorgeous sight in the world, and I miss seeing that sparkle in person.</p>
              </div>
            </div>
          </div>

          <!-- Card 2 -->
          <div class="flip-card" tabindex="0">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <div class="card-icon">🫂</div>
                <h3>The Warmth of Your Hugs</h3>
                <p class="tap-hint">Tap to reveal ❤️</p>
              </div>
              <div class="flip-card-back">
                <p>There is no safer or more peaceful place in the world than wrapped in your arms. Every beat of your heart feels like home, and I can't wait to hold you again.</p>
              </div>
            </div>
          </div>

          <!-- Card 3 -->
          <div class="flip-card" tabindex="0">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <div class="card-icon">🌙</div>
                <h3>Our Late-Night Talks</h3>
                <p class="tap-hint">Tap to reveal ❤️</p>
              </div>
              <div class="flip-card-back">
                <p>Whispering about our wildest dreams, sharing secrets, and laughing until late at night. The whole world fades away whenever I'm talking with you.</p>
              </div>
            </div>
          </div>

          <!-- Card 4 -->
          <div class="flip-card" tabindex="0">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <div class="card-icon">💖</div>
                <h3>Everything About You</h3>
                <p class="tap-hint">Tap to reveal ❤️</p>
              </div>
              <div class="flip-card-back">
                <p>Your kindness, your gentle soul, your silly jokes, and the unconditional love you bring into my life. Every single detail makes me fall in love all over again.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Memories Gallery Section -->
    <section class="memories-section">
      <div class="section-container">
        <div class="section-header">
          <h2 class="section-title">Treasured Memories</h2>
          <p class="section-subtitle">Moments etched in my heart until we write our next chapter</p>
        </div>
        <div class="gallery-grid">
          <div class="polaroid-card">
            <div class="polaroid-img">
              <img src="https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=800&auto=format&fit=crop&q=80" alt="Golden sunset strolls" loading="lazy">
            </div>
            <p class="polaroid-caption">Golden hour walks with you 🌅</p>
          </div>
          <div class="polaroid-card">
            <div class="polaroid-img">
              <img src="https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=800&auto=format&fit=crop&q=80" alt="Cozy coffee dates" loading="lazy">
            </div>
            <p class="polaroid-caption">When hours felt like minutes ☕</p>
          </div>
          <div class="polaroid-card">
            <div class="polaroid-img">
              <img src="https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&auto=format&fit=crop&q=80" alt="Stargazing nights" loading="lazy">
            </div>
            <p class="polaroid-caption">Wishing on stars for our next hug ✨</p>
          </div>
        </div>
      </div>
    </section>
  </main>

  <!-- Love Letter Modal -->
  <div class="modal-backdrop" id="letterModal" role="dialog" aria-modal="true">
    <div class="modal-card">
      <button class="close-btn" id="closeLetterBtn" aria-label="Close Love Letter">✕</button>
      <div class="letter-envelope-header">
        <div class="wax-seal">💌</div>
        <span class="envelope-tag">Strictly for Your Eyes Only</span>
      </div>
      <div class="letter-content">
        <h3 class="letter-salutation">My Dearest Love,</h3>
        <p>If I had a flower for every time you crossed my mind, I could walk through an endless garden forever.</p>
        <p>Being apart from you is hard, but it only proves how deeply I love you. You are my favorite hello, my hardest goodbye, my greatest comfort, and my brightest light.</p>
        <p>I made this page to remind you that wherever you are, you are deeply cherished, endlessly missed, and loved beyond measure.</p>
        <p>Counting down the days until I can look into your eyes, hold your hand, and never let you go.</p>
        <p class="letter-signoff">Forever & Always Yours,<br><span class="signoff-heart">With All My Heart ❤️</span></p>
      </div>
      <button class="btn-primary modal-close-action" id="closeLetterActionBtn">Keep In My Heart ❤️</button>
    </div>
  </div>

  <!-- Toast Notification Container -->
  <div class="toast-container" id="toastContainer"></div>

  <!-- Footer -->
  <footer class="footer">
    <p>Crafted with endless love & devotion ❤️ | Always on my mind, forever in my heart.</p>
  </footer>

  <script src="script.js"></script>
</body>
</html>`,
        },
        {
          path: "style.css",
          language: "css",
          content: `:root {
  --bg-deep: #0f050b;
  --bg-card: rgba(28, 10, 20, 0.78);
  --bg-glass: rgba(255, 77, 109, 0.08);
  --rose-main: #ff4d6d;
  --rose-glow: rgba(255, 77, 109, 0.45);
  --rose-soft: #ff758f;
  --crimson: #c9184a;
  --gold: #ffd166;
  --text-light: #fff0f3;
  --text-muted: #f4978e;
  --border-card: rgba(255, 77, 109, 0.22);
  --font-serif: 'Playfair Display', Georgia, serif;
  --font-sans: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  background-color: var(--bg-deep);
  color: var(--text-light);
  font-family: var(--font-sans);
  line-height: 1.6;
  overflow-x: hidden;
  position: relative;
  background-image: 
    radial-gradient(circle at 20% 20%, rgba(201, 24, 74, 0.18) 0%, transparent 50%),
    radial-gradient(circle at 80% 80%, rgba(255, 77, 109, 0.14) 0%, transparent 50%);
  background-attachment: fixed;
}

#heartsCanvas {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  z-index: 1;
}

.navbar {
  position: sticky;
  top: 0;
  width: 100%;
  background: rgba(15, 5, 11, 0.85);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--border-card);
  z-index: 50;
  padding: 16px 0;
}

.nav-container {
  max-width: 1150px;
  margin: 0 auto;
  padding: 0 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-serif);
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--text-light);
}

.heart-pulse {
  display: inline-block;
  animation: pulseBeat 1.4s infinite cubic-bezier(0.215, 0.61, 0.355, 1);
}

@keyframes pulseBeat {
  0% { transform: scale(1); }
  14% { transform: scale(1.3); }
  28% { transform: scale(1); }
  42% { transform: scale(1.2); }
  70% { transform: scale(1); }
}

.music-btn {
  background: var(--bg-glass);
  border: 1px solid var(--border-card);
  color: var(--rose-soft);
  padding: 8px 18px;
  border-radius: 999px;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.3s ease;
}

.music-btn:hover {
  background: var(--rose-main);
  color: white;
  box-shadow: 0 0 20px var(--rose-glow);
  transform: translateY(-1px);
}

.hero-section {
  position: relative;
  z-index: 10;
  padding: 80px 24px 70px;
  text-align: center;
  max-width: 900px;
  margin: 0 auto;
}

.badge-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 77, 109, 0.12);
  border: 1px solid rgba(255, 77, 109, 0.35);
  color: var(--rose-soft);
  font-size: 0.85rem;
  font-weight: 600;
  padding: 6px 16px;
  border-radius: 999px;
  margin-bottom: 24px;
}

.hero-title {
  font-family: var(--font-serif);
  font-size: clamp(2.4rem, 5.5vw, 4.2rem);
  font-weight: 800;
  line-height: 1.18;
  margin-bottom: 20px;
  letter-spacing: -0.02em;
}

.text-glow {
  background: linear-gradient(135deg, #ff4d6d 0%, #ff758f 50%, #ffd166 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  text-shadow: 0 0 35px rgba(255, 77, 109, 0.5);
}

.hero-subtitle {
  font-size: 1.15rem;
  color: var(--text-muted);
  max-width: 680px;
  margin: 0 auto 36px;
  line-height: 1.7;
}

.hero-actions {
  display: flex;
  gap: 16px;
  justify-content: center;
  flex-wrap: wrap;
}

.btn-primary {
  background: linear-gradient(135deg, var(--crimson) 0%, var(--rose-main) 100%);
  color: white;
  border: none;
  padding: 14px 32px;
  border-radius: 14px;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 8px 25px rgba(201, 24, 74, 0.4);
  transition: all 0.3s ease;
}

.btn-primary:hover {
  transform: translateY(-2px) scale(1.02);
  box-shadow: 0 12px 30px rgba(255, 77, 109, 0.6);
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--border-card);
  color: var(--text-light);
  padding: 14px 28px;
  border-radius: 14px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  backdrop-filter: blur(10px);
  transition: all 0.3s ease;
}

.btn-secondary:hover {
  background: rgba(255, 77, 109, 0.15);
  border-color: var(--rose-main);
  transform: translateY(-2px);
}

.section-container {
  max-width: 1150px;
  margin: 0 auto;
  padding: 60px 24px;
  position: relative;
  z-index: 10;
}

.section-header {
  text-align: center;
  margin-bottom: 48px;
}

.section-title {
  font-family: var(--font-serif);
  font-size: clamp(1.8rem, 3.5vw, 2.6rem);
  font-weight: 700;
  margin-bottom: 12px;
  color: var(--text-light);
}

.section-subtitle {
  color: var(--text-muted);
  font-size: 1rem;
}

.cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 24px;
}

.flip-card {
  background-color: transparent;
  height: 260px;
  perspective: 1000px;
  cursor: pointer;
}

.flip-card-inner {
  position: relative;
  width: 100%;
  height: 100%;
  text-align: center;
  transition: transform 0.6s cubic-bezier(0.4, 0, 0.2, 1);
  transform-style: preserve-3d;
  border-radius: 20px;
}

.flip-card:hover .flip-card-inner,
.flip-card.flipped .flip-card-inner {
  transform: rotateY(180deg);
}

.flip-card-front,
.flip-card-back {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  -webkit-backface-visibility: hidden;
  backface-visibility: hidden;
  border-radius: 20px;
  padding: 28px 24px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  border: 1px solid var(--border-card);
}

.flip-card-front {
  background: var(--bg-card);
  backdrop-filter: blur(12px);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
}

.flip-card-back {
  background: linear-gradient(145deg, #2b0b1c 0%, #150610 100%);
  color: #fff0f3;
  transform: rotateY(180deg);
  box-shadow: 0 10px 35px var(--rose-glow);
  border-color: var(--rose-main);
  font-size: 0.95rem;
  line-height: 1.6;
}

.card-icon {
  font-size: 2.4rem;
  margin-bottom: 14px;
}

.tap-hint {
  font-size: 0.8rem;
  color: var(--rose-soft);
  margin-top: 14px;
  font-weight: 500;
}

.gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 30px;
}

.polaroid-card {
  background: #fff8f0;
  padding: 16px 16px 22px;
  border-radius: 12px;
  box-shadow: 0 12px 35px rgba(0, 0, 0, 0.45);
  transition: transform 0.3s ease, box-shadow 0.3s ease;
}

.polaroid-card:nth-child(1) { transform: rotate(-2deg); }
.polaroid-card:nth-child(2) { transform: rotate(1.8deg); }
.polaroid-card:nth-child(3) { transform: rotate(-1deg); }

.polaroid-card:hover {
  transform: scale(1.04) rotate(0deg);
  box-shadow: 0 20px 45px var(--rose-glow);
  z-index: 5;
}

.polaroid-img {
  width: 100%;
  height: 240px;
  border-radius: 8px;
  overflow: hidden;
  margin-bottom: 14px;
}

.polaroid-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.4s ease;
}

.polaroid-caption {
  font-family: var(--font-serif);
  font-style: italic;
  color: #2b1820;
  font-size: 1rem;
  text-align: center;
  font-weight: 600;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(10, 3, 7, 0.82);
  backdrop-filter: blur(10px);
  z-index: 1000;
  display: none;
  align-items: center;
  justify-content: center;
  padding: 20px;
  opacity: 0;
  transition: opacity 0.3s ease;
}

.modal-backdrop.active {
  display: flex;
  opacity: 1;
}

.modal-card {
  background: #fff8f0;
  color: #2d1820;
  border-radius: 20px;
  max-width: 580px;
  width: 100%;
  padding: 40px;
  position: relative;
  box-shadow: 0 25px 60px rgba(0, 0, 0, 0.6), 0 0 50px var(--rose-glow);
  transform: scale(0.92);
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
  border: 8px solid rgba(255, 77, 109, 0.15);
}

.modal-backdrop.active .modal-card {
  transform: scale(1);
}

.close-btn {
  position: absolute;
  top: 18px;
  right: 18px;
  background: rgba(45, 24, 32, 0.08);
  border: none;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  font-size: 1rem;
  color: #2d1820;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.close-btn:hover {
  background: var(--rose-main);
  color: white;
}

.letter-envelope-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
  border-bottom: 1px dashed rgba(45, 24, 32, 0.2);
  padding-bottom: 16px;
}

.wax-seal { font-size: 2.2rem; }
.envelope-tag {
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  font-weight: 700;
  color: var(--crimson);
}

.letter-content {
  font-family: var(--font-serif);
  font-size: 1.08rem;
  line-height: 1.8;
  color: #3b202a;
}

.letter-content p {
  margin-bottom: 16px;
}

.letter-salutation {
  font-size: 1.45rem;
  font-weight: 700;
  color: #1f0b14;
  margin-bottom: 16px;
}

.letter-signoff {
  margin-top: 24px;
  font-weight: 700;
  color: #1f0b14;
}

.signoff-heart {
  color: var(--crimson);
}

.modal-close-action {
  width: 100%;
  margin-top: 24px;
  justify-content: center;
}

.floating-particle-heart {
  position: fixed;
  pointer-events: none;
  font-size: 1.6rem;
  z-index: 9999;
  animation: burstFly 1.4s cubic-bezier(0.25, 1, 0.5, 1) forwards;
}

@keyframes burstFly {
  0% {
    opacity: 1;
    transform: translate(0, 0) scale(0.6) rotate(0deg);
  }
  100% {
    opacity: 0;
    transform: translate(var(--tx), var(--ty)) scale(1.6) rotate(var(--rot));
  }
}

.toast-container {
  position: fixed;
  bottom: 24px;
  right: 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  z-index: 2000;
}

.toast-item {
  background: rgba(28, 10, 20, 0.95);
  border: 1px solid var(--rose-main);
  color: #fff0f3;
  padding: 12px 22px;
  border-radius: 12px;
  font-size: 0.92rem;
  font-weight: 600;
  box-shadow: 0 8px 30px var(--rose-glow);
  backdrop-filter: blur(12px);
  transition: all 0.3s ease;
}

.footer {
  text-align: center;
  padding: 40px 24px;
  color: var(--text-muted);
  font-size: 0.9rem;
  border-top: 1px solid rgba(255, 77, 109, 0.15);
  position: relative;
  z-index: 10;
}`,
        },
        {
          path: "script.js",
          language: "javascript",
          content: `// AutoGenesis Romantic Experience Engine
const canvas = document.getElementById("heartsCanvas");
const ctx = canvas.getContext("2d");

let width, height;
function resizeCanvas() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener("resize", resizeCanvas);

const mouse = { x: -1000, y: -1000 };
window.addEventListener("mousemove", (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});
window.addEventListener("touchmove", (e) => {
  if (e.touches.length > 0) {
    mouse.x = e.touches[0].clientX;
    mouse.y = e.touches[0].clientY;
  }
});

class HeartParticle {
  constructor() {
    this.reset(true);
  }

  reset(initial = false) {
    this.x = Math.random() * width;
    this.y = initial ? Math.random() * height : height + 30;
    this.size = Math.random() * 14 + 10;
    this.speed = Math.random() * 1.2 + 0.6;
    this.swaySpeed = Math.random() * 0.02 + 0.01;
    this.swayDistance = Math.random() * 25 + 10;
    this.angle = Math.random() * Math.PI * 2;
    this.opacity = Math.random() * 0.5 + 0.25;
    this.color = ["#ff4d6d", "#ff758f", "#c9184a", "#ffd166"][Math.floor(Math.random() * 4)];
  }

  update() {
    this.y -= this.speed;
    this.angle += this.swaySpeed;
    this.x += Math.sin(this.angle) * 0.5;

    const dx = mouse.x - this.x;
    const dy = mouse.y - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 180) {
      this.x += (dx / dist) * 1.5;
      this.y += (dy / dist) * 1.5;
    }

    if (this.y < -40 || this.x < -40 || this.x > width + 40) {
      this.reset();
    }
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.globalAlpha = this.opacity;
    ctx.fillStyle = this.color;

    const s = this.size / 30;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-15 * s, -15 * s, -30 * s, 10 * s, 0, 30 * s);
    ctx.bezierCurveTo(30 * s, 10 * s, 15 * s, -15 * s, 0, 0);
    ctx.fill();
    ctx.restore();
  }
}

const particles = Array.from({ length: 42 }, () => new HeartParticle());

function animateCanvas() {
  ctx.clearRect(0, 0, width, height);
  particles.forEach((p) => {
    p.update();
    p.draw();
  });
  requestAnimationFrame(animateCanvas);
}
animateCanvas();

// Interactive Flip Cards
document.querySelectorAll(".flip-card").forEach((card) => {
  card.addEventListener("click", () => {
    card.classList.toggle("flipped");
  });
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      card.classList.toggle("flipped");
    }
  });
});

// Love Letter Modal Controller
const modal = document.getElementById("letterModal");
const openBtn = document.getElementById("openLetterBtn");
const closeBtn = document.getElementById("closeLetterBtn");
const closeActionBtn = document.getElementById("closeLetterActionBtn");

function openModal() {
  if (!modal) return;
  modal.classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeModal() {
  if (!modal) return;
  modal.classList.remove("active");
  document.body.style.overflow = "";
}

if (openBtn) openBtn.addEventListener("click", openModal);
if (closeBtn) closeBtn.addEventListener("click", closeModal);
if (closeActionBtn) closeActionBtn.addEventListener("click", closeModal);

if (modal) {
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
}

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modal && modal.classList.contains("active")) {
    closeModal();
  }
});

// Virtual Hug Generator & Heart Burst
let hugCount = parseInt(localStorage.getItem("virtual_hug_count") || "0", 10);
const hugCountSpan = document.getElementById("hugCount");
if (hugCountSpan) hugCountSpan.innerText = hugCount;

const hugBtn = document.getElementById("hugBtn");
if (hugBtn) {
  hugBtn.addEventListener("click", () => {
    hugCount++;
    localStorage.setItem("virtual_hug_count", hugCount);
    if (hugCountSpan) hugCountSpan.innerText = hugCount;

    const rect = hugBtn.getBoundingClientRect();
    const startX = rect.left + rect.width / 2;
    const startY = rect.top + rect.height / 2;

    for (let i = 0; i < 18; i++) {
      createHeartBurst(startX, startY);
    }

    showToast("A warm, tight hug just arrived for you! 🥰");
  });
}

function createHeartBurst(x, y) {
  const heart = document.createElement("div");
  heart.className = "floating-particle-heart";
  heart.innerText = ["❤️", "💖", "💕", "✨", "🥰"][Math.floor(Math.random() * 5)];
  heart.style.left = \`\${x}px\`;
  heart.style.top = \`\${y}px\`;

  const angle = Math.random() * Math.PI * 2;
  const distance = Math.random() * 150 + 60;
  const tx = Math.cos(angle) * distance;
  const ty = Math.sin(angle) * distance - 80;
  const rot = (Math.random() - 0.5) * 60;

  heart.style.setProperty("--tx", \`\${tx}px\`);
  heart.style.setProperty("--ty", \`\${ty}px\`);
  heart.style.setProperty("--rot", \`\${rot}deg\`);

  document.body.appendChild(heart);
  setTimeout(() => heart.remove(), 1500);
}

function showToast(msg) {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = "toast-item";
  toast.innerText = msg;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-10px)";
    setTimeout(() => toast.remove(), 400);
  }, 3000);
}

// Web Audio API Romantic Melody Synthesizer
let audioCtx = null;
let isPlayingMelody = false;
let melodyInterval = null;

const audioToggleBtn = document.getElementById("audioToggle");
const audioLabel = document.getElementById("audioLabel");

const romanticNotes = [
  261.63, // C4
  329.63, // E4
  392.00, // G4
  440.00, // A4
  523.25, // C5
  659.25, // E5
  523.25, // C5
  440.00, // A4
];

function playRomanticNote(freq) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);

  gain.gain.setValueAtTime(0, audioCtx.currentTime);
  gain.gain.linearRampToValueAtTime(0.12, audioCtx.currentTime + 0.1);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.2);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start();
  osc.stop(audioCtx.currentTime + 1.3);
}

if (audioToggleBtn) {
  audioToggleBtn.addEventListener("click", () => {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    isPlayingMelody = !isPlayingMelody;
    if (isPlayingMelody) {
      if (audioLabel) audioLabel.innerText = "Pause Melody";
      audioToggleBtn.style.borderColor = "var(--rose-main)";
      audioToggleBtn.style.color = "var(--rose-main)";
      showToast("Playing romantic melody 🎶");

      let noteIdx = 0;
      playRomanticNote(romanticNotes[noteIdx]);
      melodyInterval = setInterval(() => {
        noteIdx = (noteIdx + 1) % romanticNotes.length;
        playRomanticNote(romanticNotes[noteIdx]);
      }, 750);
    } else {
      if (audioLabel) audioLabel.innerText = "Play Sweet Melody";
      audioToggleBtn.style.borderColor = "";
      audioToggleBtn.style.color = "";
      if (melodyInterval) clearInterval(melodyInterval);
    }
  });
}`,
        },
      ],
    };
  }

  // Dynamic autonomous project synthesis
  return synthesizeDynamicProject(rawPrompt, framework);
}

export function deriveProjectIdentity(rawPrompt: string): {
  name: string;
  domain: string;
  accentColor: string;
  secondaryColor: string;
  bgDark: string;
  bgCard: string;
  badge: string;
  tagline: string;
  defaultItems: Array<{ id: string; title: string; category: string; description: string; tag: string }>;
} {
  const p = (rawPrompt || "").toLowerCase();

  const isMovie =
    p.includes("movie") ||
    p.includes("screening") ||
    p.includes("ticket") ||
    p.includes("theatre") ||
    p.includes("cinema") ||
    p.includes("mirchi") ||
    p.includes("film") ||
    p.includes("auditorium");

  if (isMovie) {
    const details = extractMoviePromptDetails(rawPrompt);
    return {
      name: "MediaHouse-Mirchi-Tickets",
      domain: "Movie Screening & Ticket Booking",
      accentColor: details.primaryColor,
      secondaryColor: details.secondaryColor,
      bgDark: details.secondaryColor,
      bgCard: "rgba(35, 8, 12, 0.85)",
      badge: `${details.clubName} Screening`,
      tagline: `Official Ticket Booking for ${details.movieTitle} Screening on ${details.eventDate} starring ${details.cast}`,
      defaultItems: [
        { id: "item-1", title: "VIP Recliner Row (A & B)", category: "Tickets", description: "Premium center-aligned recliners with free popcorn voucher.", tag: "₹250" },
        { id: "item-2", title: "Executive Prime Row (C & D)", category: "Tickets", description: "Optimal viewing angle with Dolby Atmos 7.1 surround immersion.", tag: "₹180" },
        { id: "item-3", title: "Student Balcony Row (E)", category: "Tickets", description: "Budget-friendly student seating for college club members.", tag: "₹120" },
        { id: "item-4", title: "Special Fan Club Merchandise Combo", category: "Addon", description: `Exclusive ${details.movieTitle} screening poster & ${details.clubName} badge.`, tag: "₹99" },
      ],
    };
  }

  if (p.includes("store") || p.includes("shop") || p.includes("ecommerce") || p.includes("e-commerce") || p.includes("cart") || p.includes("market") || p.includes("clothing") || p.includes("shoe")) {
    return {
      name: "Aura-Commerce-Studio",
      domain: "E-Commerce & Storefront",
      accentColor: "#f59e0b",
      secondaryColor: "#10b981",
      bgDark: "#090d12",
      bgCard: "rgba(22, 29, 39, 0.75)",
      badge: "Curated Storefront",
      tagline: "Discover modern essentials and curated goods crafted for creators.",
      defaultItems: [
        { id: "item-1", title: "Wireless Studio Headphones", category: "Electronics", description: "Active noise cancellation with 40h battery life.", tag: "$249" },
        { id: "item-2", title: "Minimalist Mechanical Keyboard", category: "Hardware", description: "Hot-swappable switches with anodized aluminum body.", tag: "$179" },
        { id: "item-3", title: "Merino Wool Everyday Crew", category: "Apparel", description: "Breathable, temperature-regulating natural performance.", tag: "$88" },
        { id: "item-4", title: "Aerodynamic Commuter Pack", category: "Accessories", description: "Weatherproof recycled nylon with magnetic fidlock.", tag: "$145" },
      ],
    };
  }

  if (p.includes("saas") || p.includes("dashboard") || p.includes("analytics") || p.includes("metric") || p.includes("kpi") || p.includes("crm") || p.includes("admin")) {
    return {
      name: "PulseAnalytics-Platform",
      domain: "SaaS & Real-Time Analytics",
      accentColor: "#6366f1",
      secondaryColor: "#06b6d4",
      bgDark: "#0b0f19",
      bgCard: "rgba(18, 24, 38, 0.75)",
      badge: "Real-time Telemetry",
      tagline: "Unified data intelligence, funnel conversion metrics, and system telemetry.",
      defaultItems: [
        { id: "item-1", title: "Total Monthly Active Users", category: "Growth", description: "128,450 users active this cycle (+18.4% vs last month).", tag: "128.4k" },
        { id: "item-2", title: "Checkout Funnel Conversion Rate", category: "Revenue", description: "4.82% overall completion across organic and direct traffic.", tag: "4.82%" },
        { id: "item-3", title: "API Microservice Latency (p99)", category: "System", description: "Consistent 42ms response times with 99.98% uptime SLA.", tag: "42ms" },
        { id: "item-4", title: "Customer Lifetime Value (LTV)", category: "Finance", description: "Average recurring LTV reached $1,420 with 1.8% churn.", tag: "$1,420" },
      ],
    };
  }

  if (p.includes("crypto") || p.includes("finance") || p.includes("wallet") || p.includes("stock") || p.includes("invest") || p.includes("trade") || p.includes("token")) {
    return {
      name: "BlockVault-Finance-Terminal",
      domain: "FinTech & Digital Assets",
      accentColor: "#10b981",
      secondaryColor: "#3b82f6",
      bgDark: "#060d13",
      bgCard: "rgba(10, 24, 35, 0.75)",
      badge: "Institutional Terminal",
      tagline: "Track market movements, portfolio valuation, and algorithmic liquidity in real time.",
      defaultItems: [
        { id: "item-1", title: "Ethereum Staking Yield Vault", category: "DeFi", description: "4.2% APR auto-compounding liquidity distribution pool.", tag: "4.2% APR" },
        { id: "item-2", title: "Bitcoin Core Treasury Allocation", category: "Reserves", description: "Institutional cold-storage balance audited on-chain.", tag: "142.5 BTC" },
        { id: "item-3", title: "Solana High-Frequency Trading Desk", category: "Arbitrage", description: "Sub-second decentralized execution across CLOBs.", tag: "+$34.8k" },
        { id: "item-4", title: "USDC Stable Liquidity Pool", category: "Yield", description: "Over-collateralized lending pool with zero impermanent loss.", tag: "$2.4M TVL" },
      ],
    };
  }

  if (p.includes("fitness") || p.includes("workout") || p.includes("gym") || p.includes("health") || p.includes("diet") || p.includes("exercise") || p.includes("training")) {
    return {
      name: "FitPulse-Performance-Studio",
      domain: "Health & High-Performance Fitness",
      accentColor: "#ef4444",
      secondaryColor: "#f97316",
      bgDark: "#0d0b0f",
      bgCard: "rgba(30, 20, 28, 0.75)",
      badge: "Elite Performance",
      tagline: "Elevate your training, log daily athletic metrics, and conquer personal records.",
      defaultItems: [
        { id: "item-1", title: "Barbell Deadlift & Posterior Chain", category: "Strength", description: "5 sets x 3 reps @ 85% 1RM with progressive overload.", tag: "PR: 215kg" },
        { id: "item-2", title: "Zone 2 Cardiovascular Aerobic Base", category: "Endurance", description: "45-minute steady-state rowing keeping heart rate < 140 bpm.", tag: "45 Min" },
        { id: "item-3", title: "Nutritional Target & Macronutrient Split", category: "Nutrition", description: "190g Protein, 280g Carbs, 65g Fats (2,500 kcal baseline).", tag: "2,500 kcal" },
        { id: "item-4", title: "Active Recovery & Mobility Flow", category: "Recovery", description: "Dynamic hip opener series and thoracic spine decompression.", tag: "Completed" },
      ],
    };
  }

  if (p.includes("task") || p.includes("todo") || p.includes("kanban") || p.includes("planner") || p.includes("project management") || p.includes("agile") || p.includes("productivity")) {
    return {
      name: "FlowTask-Workspace",
      domain: "Productivity & Task Management",
      accentColor: "#8b5cf6",
      secondaryColor: "#ec4899",
      bgDark: "#0f0e17",
      bgCard: "rgba(26, 24, 38, 0.75)",
      badge: "Agile Workspace",
      tagline: "Streamline team sprints, organize milestone deliverables, and ship faster.",
      defaultItems: [
        { id: "item-1", title: "Finalize Multi-User State Isolation Protocol", category: "Engineering", description: "Ensure zero cross-tenant state leaks across workspaces.", tag: "In Review" },
        { id: "item-2", title: "Audit Supabase RLS and Session Policies", category: "Security", description: "Verify row-level security across projects and chat tables.", tag: "Done" },
        { id: "item-3", title: "Refactor OpenRouter Serverless Streamer", category: "Architecture", description: "Stream live token responses directly from Next.js proxy route.", tag: "In Progress" },
        { id: "item-4", title: "Design Mobile Drawer & Terminal Responsive UI", category: "Design", description: "Touch-optimized navigation for small viewports.", tag: "To Do" },
      ],
    };
  }

  if (p.includes("portfolio") || p.includes("resume") || p.includes("cv") || p.includes("developer") || p.includes("designer") || p.includes("personal site")) {
    return {
      name: "Nexus-Creative-Portfolio",
      domain: "Design & Engineering Showcase",
      accentColor: "#14b8a6",
      secondaryColor: "#8b5cf6",
      bgDark: "#0a0f12",
      bgCard: "rgba(16, 26, 32, 0.75)",
      badge: "Creative Portfolio",
      tagline: "Crafting digital experiences at the intersection of aesthetic beauty and technical precision.",
      defaultItems: [
        { id: "item-1", title: "AutoGenesis AI Pair Programming IDE", category: "Full-Stack", description: "Autonomous code synthesis and browser-based developer workspace.", tag: "Next.js / TS" },
        { id: "item-2", title: "Voxel Engine & Shaders Playground", category: "Graphics", description: "Real-time procedural terrain generation with WebGL & Three.js.", tag: "WebGL" },
        { id: "item-3", title: "Distributed Vector Search Engine", category: "Backend", description: "High-throughput nearest-neighbor search microservice in Rust.", tag: "Rust / Raft" },
        { id: "item-4", title: "Minimalist Mobile Journaling App", category: "Mobile", description: "Local-first encrypted note-taking with CRDT synchronization.", tag: "React Native" },
      ],
    };
  }

  // Clean conversational filler and preamble
  const cleaned = rawPrompt
    .replace(/(?:you\s+didnt\s+g[e|n]t\s+the\s+prompt\s+right|this\s+is\s+what\s+i\s+meant|my\s+college\s+club\s+named|i\s+want\s+to\s+create\s+a\s+webpage\s+for|so\s+make\s+me\s+a\s+website\s+for|so\s+i\s+want\s+to|please\s+create\s+a|build\s+a\s+website\s+for|generate\s+a\s+website\s+for|so\s+make\s+me|the\s+color\s+theme\s+of\s+the\s+website\s+should\s+be|as\s+primary\s+color\s+and|as\s+the\s+secondary\s+color|for\s+audience\s+to\s+book\s+the\s+tickets)/gi, " ")
    .trim();

  // General Prompt Synthesizer
  const words = cleaned
    .replace(/#[0-9a-fA-F]{6}\b/g, " ")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !["the", "and", "for", "with", "app", "web", "page", "create", "build", "generate", "make", "want", "please", "should", "color", "theme", "primary", "secondary", "didnt", "gent"].includes(w.toLowerCase()));

  const hexMatches = rawPrompt.match(/#[0-9a-fA-F]{6}\b/g) || [];
  const primaryColor = hexMatches[0] || "#00c896";
  const secondaryColor = hexMatches[1] || "#3b82f6";

  const titleWords = words.slice(0, 3).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  const customSlug = titleWords.length > 0 ? `${titleWords.join("-")}-Studio` : "Custom-Web-Studio";
  const displayTitle = titleWords.length > 0 ? titleWords.join(" ") : "Custom Web Application";

  const domainSpec = analyzePromptDomain(rawPrompt);
  const defaultItems = domainSpec.entities.length > 0
    ? domainSpec.entities.slice(0, 4).map((ent, idx) => ({
        id: `item-${idx + 1}`,
        title: ent.name,
        category: ent.category,
        description: ent.description,
        tag: (typeof ent.price === "string" ? ent.price : ent.badge) || "Active",
      }))
    : [
        { id: "item-1", title: `${displayTitle} Core Overview`, category: "Overview", description: `Primary operational component for handling ${displayTitle.toLowerCase()} requests.`, tag: "Active" },
        { id: "item-2", title: `${displayTitle} Capabilities`, category: "Features", description: "Explore responsive interactive components and live capabilities.", tag: "Online" },
      ];

  return {
    name: customSlug,
    domain: displayTitle,
    accentColor: primaryColor,
    secondaryColor: secondaryColor,
    bgDark: hexMatches[1] ? secondaryColor : "#090d14",
    bgCard: hexMatches[0] ? `rgba(${parseInt(primaryColor.slice(1,3), 16) || 16}, ${parseInt(primaryColor.slice(3,5), 16) || 24}, ${parseInt(primaryColor.slice(5,7), 16) || 38}, 0.85)` : "rgba(16, 24, 38, 0.75)",
    badge: `${displayTitle} Portal`,
    tagline: `Modern web application tailored for: "${rawPrompt.length > 60 ? rawPrompt.slice(0, 60) + "..." : rawPrompt}"`,
    defaultItems,
  };
}

export function synthesizeDynamicProject(rawPrompt: string, framework = "auto"): AutonomousProject {
  const meta = deriveProjectIdentity(rawPrompt);

  // If prompt matches general or custom domains, synthesize full domain application
  const legacyPredefined = [
    "Aura-Commerce-Studio",
    "BlockVault-Finance-Terminal",
    "FitPulse-Performance-Studio",
    "FlowTask-Workspace",
    "Nexus-Creative-Portfolio",
    "PulseAnalytics-Platform",
  ];
  if (!legacyPredefined.includes(meta.name)) {
    return synthesizeDomainProject(rawPrompt, framework);
  }

  const storageKey = `app_data_${meta.name.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;

  return {
    projectName: meta.name,
    description: `${meta.domain}: ${meta.tagline}`,
    steps: [
      `Design modern responsive architecture for ${meta.domain}`,
      `Configure domain color tokens (${meta.accentColor} / ${meta.secondaryColor}) and glassmorphism`,
      `Implement interactive filtering, search, and dynamic state management`,
      `Add real-time item creation and local storage persistence`,
    ],
    files: [
      {
        path: "index.html",
        language: "html",
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${meta.name} — ${meta.domain}</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
</head>
<body>
  <!-- Header Bar -->
  <header class="app-header">
    <div class="header-container">
      <div class="brand">
        <span class="brand-dot"></span>
        <span class="brand-name">${meta.name}</span>
        <span class="brand-badge">${meta.badge}</span>
      </div>
      <div class="header-actions">
        <div class="stat-pill">
          <span class="stat-label">Items:</span>
          <span id="totalCount" class="stat-val">0</span>
        </div>
        <button id="newItemBtn" class="primary-btn">
          <span>+ Add New</span>
        </button>
      </div>
    </div>
  </header>

  <!-- Main Experience -->
  <main class="main-content">
    <!-- Hero Section -->
    <section class="hero-section">
      <h1 class="hero-title">${meta.domain}</h1>
      <p class="hero-subtitle">${meta.tagline}</p>

      <!-- Search & Filters -->
      <div class="controls-panel">
        <div class="search-box">
          <span class="search-icon">🔍</span>
          <input type="text" id="searchInput" placeholder="Search by title, description or tag..." aria-label="Search items">
        </div>
        <div class="filter-chips" id="filterChips">
          <button class="chip active" data-category="all">All</button>
        </div>
      </div>
    </section>

    <!-- Content Grid -->
    <section class="grid-section">
      <div class="cards-grid" id="cardsGrid">
        <!-- Rendered dynamically by script.js -->
      </div>
      <div id="emptyState" class="empty-state hidden">
        <p>No matching items found.</p>
      </div>
    </section>
  </main>

  <!-- Modal for Creating New Item -->
  <div id="createModal" class="modal-backdrop hidden">
    <div class="modal-card">
      <div class="modal-header">
        <h3>Add New Item</h3>
        <button id="closeModalBtn" class="close-btn">&times;</button>
      </div>
      <form id="createForm" class="modal-form">
        <div class="form-group">
          <label for="itemTitle">Title</label>
          <input type="text" id="itemTitle" required placeholder="Enter item title...">
        </div>
        <div class="form-group">
          <label for="itemCategory">Category</label>
          <input type="text" id="itemCategory" required placeholder="e.g. Core, Feature, Analytics...">
        </div>
        <div class="form-group">
          <label for="itemTag">Badge / Tag / Metric</label>
          <input type="text" id="itemTag" required placeholder="e.g. Active, Priority, $99...">
        </div>
        <div class="form-group">
          <label for="itemDescription">Description</label>
          <textarea id="itemDescription" rows="3" required placeholder="Brief description of the item..."></textarea>
        </div>
        <div class="modal-actions">
          <button type="button" id="cancelModalBtn" class="cancel-btn">Cancel</button>
          <button type="submit" class="primary-btn">Save Item</button>
        </div>
      </form>
    </div>
  </div>

  <footer class="app-footer">
    <p>Powered by AutoGenesis Autonomous Synthesis Engine &copy; ${new Date().getFullYear()} &bull; 100% Client-Side Reactive State</p>
  </footer>

  <script>
    // Injected storage key and default seeds
    window.__AUTOGENESIS_CONFIG__ = {
      storageKey: "${storageKey}",
      defaultItems: ${JSON.stringify(meta.defaultItems)}
    };
  </script>
  <script src="script.js"></script>
</body>
</html>`,
      },
      {
        path: "style.css",
        language: "css",
        content: `:root {
  --bg-dark: ${meta.bgDark};
  --bg-card: ${meta.bgCard};
  --accent: ${meta.accentColor};
  --secondary: ${meta.secondaryColor};
  --text-main: #f8fafc;
  --text-muted: #94a3b8;
  --border: rgba(255, 255, 255, 0.08);
  --border-hover: rgba(255, 255, 255, 0.2);
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  background-color: var(--bg-dark);
  color: var(--text-main);
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  line-height: 1.6;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-header {
  background: rgba(10, 14, 20, 0.85);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  z-index: 50;
  padding: 16px 24px;
}

.header-container {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 12px var(--accent);
}

.brand-name {
  font-family: 'Outfit', sans-serif;
  font-weight: 700;
  font-size: 1.15rem;
  letter-spacing: -0.02em;
}

.brand-badge {
  font-size: 0.75rem;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--border);
  padding: 2px 8px;
  border-radius: 12px;
  color: var(--text-muted);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-pill {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--border);
  padding: 6px 14px;
  border-radius: 20px;
  font-size: 0.85rem;
  display: flex;
  gap: 6px;
}

.stat-val {
  color: var(--accent);
  font-weight: 700;
}

.primary-btn {
  background: var(--accent);
  color: #050a0e;
  border: none;
  font-weight: 700;
  font-size: 0.9rem;
  padding: 8px 18px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.primary-btn:hover {
  filter: brightness(1.1);
  transform: translateY(-1px);
}

.main-content {
  flex: 1;
  max-width: 1200px;
  width: 100%;
  margin: 0 auto;
  padding: 40px 24px;
}

.hero-section {
  margin-bottom: 40px;
}

.hero-title {
  font-family: 'Outfit', sans-serif;
  font-size: clamp(2rem, 4vw, 2.8rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  margin-bottom: 8px;
  background: linear-gradient(135deg, #ffffff 40%, var(--accent) 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.hero-subtitle {
  color: var(--text-muted);
  font-size: 1.1rem;
  max-width: 700px;
  margin-bottom: 32px;
}

.controls-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--border);
  padding: 16px;
  border-radius: 12px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid var(--border);
  padding: 10px 16px;
  border-radius: 8px;
}

.search-box input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: var(--text-main);
  font-size: 0.95rem;
}

.filter-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--border);
  color: var(--text-muted);
  padding: 6px 14px;
  border-radius: 20px;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.2s ease;
}

.chip:hover, .chip.active {
  background: var(--accent);
  color: #050a0e;
  font-weight: 600;
  border-color: var(--accent);
}

.cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 20px;
}

.card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  position: relative;
}

.card:hover {
  transform: translateY(-4px);
  border-color: var(--border-hover);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-category {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--accent);
  font-weight: 700;
}

.card-tag {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--border);
  padding: 3px 8px;
  border-radius: 8px;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-main);
}

.card-title {
  font-family: 'Outfit', sans-serif;
  font-size: 1.15rem;
  font-weight: 700;
  color: #fff;
}

.card-desc {
  font-size: 0.9rem;
  color: var(--text-muted);
  flex: 1;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
}

.card-action-btn {
  background: transparent;
  border: none;
  color: #f87171;
  font-size: 0.8rem;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
}

.card-action-btn:hover {
  background: rgba(239, 68, 68, 0.15);
}

.empty-state {
  text-align: center;
  padding: 60px 20px;
  color: var(--text-muted);
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-card {
  background: #111822;
  border: 1px solid var(--border-hover);
  border-radius: 16px;
  width: 90%;
  max-width: 480px;
  padding: 24px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.close-btn {
  background: transparent;
  border: none;
  font-size: 1.5rem;
  color: var(--text-muted);
  cursor: pointer;
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  font-size: 0.82rem;
  color: var(--text-muted);
  font-weight: 600;
}

.form-group input, .form-group textarea {
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px 14px;
  color: #fff;
  font-family: inherit;
  font-size: 0.92rem;
  outline: none;
}

.form-group input:focus, .form-group textarea:focus {
  border-color: var(--accent);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 10px;
}

.cancel-btn {
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text-muted);
  padding: 8px 16px;
  border-radius: 8px;
  cursor: pointer;
}

.hidden {
  display: none !important;
}

.app-footer {
  text-align: center;
  padding: 32px 24px;
  border-top: 1px solid var(--border);
  color: var(--text-muted);
  font-size: 0.82rem;
}

@media (max-width: 640px) {
  .header-container {
    flex-direction: column;
    gap: 12px;
    align-items: flex-start;
  }
  .header-actions {
    width: 100%;
    justify-content: space-between;
  }
}`,
      },
      {
        path: "script.js",
        language: "javascript",
        content: `(function() {
  const config = window.__AUTOGENESIS_CONFIG__ || { storageKey: "autogenesis_generic_items", defaultItems: [] };
  let items = [];

  function loadItems() {
    try {
      const stored = localStorage.getItem(config.storageKey);
      if (stored) {
        items = JSON.parse(stored);
      } else {
        items = [...config.defaultItems];
        saveItems();
      }
    } catch {
      items = [...config.defaultItems];
    }
  }

  function saveItems() {
    try {
      localStorage.setItem(config.storageKey, JSON.stringify(items));
    } catch {}
  }

  const cardsGrid = document.getElementById("cardsGrid");
  const totalCountEl = document.getElementById("totalCount");
  const searchInput = document.getElementById("searchInput");
  const filterChips = document.getElementById("filterChips");
  const emptyState = document.getElementById("emptyState");
  const newItemBtn = document.getElementById("newItemBtn");
  const createModal = document.getElementById("createModal");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const cancelModalBtn = document.getElementById("cancelModalBtn");
  const createForm = document.getElementById("createForm");

  let activeCategory = "all";
  let activeQuery = "";

  function renderCategories() {
    const categories = Array.from(new Set(items.map(i => i.category))).filter(Boolean);
    filterChips.innerHTML = \`<button class="chip \${activeCategory === "all" ? "active" : ""}" data-category="all">All (\${items.length})</button>\`;
    categories.forEach(cat => {
      const count = items.filter(i => i.category === cat).length;
      const btn = document.createElement("button");
      btn.className = \`chip \${activeCategory === cat ? "active" : ""}\`;
      btn.dataset.category = cat;
      btn.textContent = \`\${cat} (\${count})\`;
      filterChips.appendChild(btn);
    });
  }

  function renderItems() {
    const filtered = items.filter(item => {
      const matchesCat = activeCategory === "all" || item.category.toLowerCase() === activeCategory.toLowerCase();
      const q = activeQuery.toLowerCase();
      const matchesQuery = !q ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tag.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });

    totalCountEl.textContent = items.length;
    cardsGrid.innerHTML = "";

    if (filtered.length === 0) {
      emptyState.classList.remove("hidden");
    } else {
      emptyState.classList.add("hidden");
      filtered.forEach(item => {
        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = \`
          <div class="card-top">
            <span class="card-category">\${item.category}</span>
            <span class="card-tag">\${item.tag}</span>
          </div>
          <h3 class="card-title">\${item.title}</h3>
          <p class="card-desc">\${item.description}</p>
          <div class="card-footer">
            <span style="font-size: 0.78rem; color: #64748b;">ID: \${item.id}</span>
            <button class="card-action-btn" data-id="\${item.id}">Delete</button>
          </div>
        \`;
        cardsGrid.appendChild(card);
      });
    }
  }

  filterChips.addEventListener("click", (e) => {
    const target = e.target;
    if (target.classList.contains("chip")) {
      activeCategory = target.dataset.category || "all";
      renderCategories();
      renderItems();
    }
  });

  searchInput.addEventListener("input", (e) => {
    activeQuery = e.target.value.trim();
    renderItems();
  });

  cardsGrid.addEventListener("click", (e) => {
    const target = e.target;
    if (target.classList.contains("card-action-btn")) {
      const id = target.dataset.id;
      if (id) {
        items = items.filter(i => i.id !== id);
        saveItems();
        renderCategories();
        renderItems();
      }
    }
  });

  function openModal() { createModal.classList.remove("hidden"); }
  function closeModal() {
    createModal.classList.add("hidden");
    createForm.reset();
  }

  newItemBtn.addEventListener("click", openModal);
  closeModalBtn.addEventListener("click", closeModal);
  cancelModalBtn.addEventListener("click", closeModal);
  createModal.addEventListener("click", (e) => {
    if (e.target === createModal) closeModal();
  });

  createForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("itemTitle").value.trim();
    const category = document.getElementById("itemCategory").value.trim();
    const tag = document.getElementById("itemTag").value.trim();
    const description = document.getElementById("itemDescription").value.trim();

    if (title && category && description) {
      const newItem = {
        id: "item-" + Date.now().toString(36),
        title,
        category,
        tag: tag || "Custom",
        description,
      };
      items.unshift(newItem);
      saveItems();
      closeModal();
      renderCategories();
      renderItems();
    }
  });

  // Initialize
  loadItems();
  renderCategories();
  renderItems();
})();`,
      },
    ],
  };
}

export function generateAutonomousPRD(rawPrompt: string, framework = "html"): string {
  const p = (rawPrompt || "").toLowerCase();

  const isMovie =
    p.includes("movie") ||
    p.includes("screening") ||
    p.includes("ticket") ||
    p.includes("theatre") ||
    p.includes("cinema") ||
    p.includes("mirchi") ||
    p.includes("film") ||
    p.includes("auditorium");

  if (isMovie) {
    return generateMoviePRD(rawPrompt);
  }

  const isKids =
    p.includes("daughter") ||
    p.includes("son") ||
    p.includes("kid") ||
    p.includes("child") ||
    p.includes("children") ||
    p.includes("bored") ||
    p.includes("simple game") ||
    p.includes("fun game") ||
    p.includes("balloon") ||
    p.includes("game");

  if (isKids) {
    return `# Product Requirements Document (PRD)

## 1. Executive Summary & Fun Purpose
- **Project Purpose**: A delightful, highly interactive, and colorful digital playground crafted for kids to play and explore when bored.
- **Core Value Proposition**: Transform boredom into joy with cheerful animations, intuitive touch-friendly games, and instant positive reinforcement.
- **Primary Recipient**: Children & Families.

## 2. Visual Aesthetic & Mood
- **Aesthetic Direction**: Vibrant candy rainbow palette (bubblegum pink, sunshine yellow, ocean cyan, playful purple, and mint).
- **Typography**: Fredoka & Outfit rounded fonts for playful readability.
- **Tone**: Warm, encouraging, energetic, and 100% kid-safe.

## 3. Core Functional Requirements (P0 Features)
- **F1: Balloon Popper Game**: Interactive floating balloons with physics wobble, popping sounds, and score multipliers.
- **F2: Magic Star Catcher**: Touch/mouse-controlled basket catching falling golden stars and rainbow candies.
- **F3: Cute Animal Memory Match**: 12 flip cards featuring adorable animals (🦄, 🐼, 🐶, 🐱, 🦁, 🐰) with victory celebration.
- **F4: Rainbow Magic Doodle Pad**: Drawing canvas with rainbow color cycling, glitter brushes, and emoji stamp tools.
- **F5: Web Audio Synthesizer**: Native sound effects for pops, chimes, and victory fanfares without external audio assets.

## 4. Architecture & Technical Structure
\`\`\`text
WonderPlay-Game-Land/
├── index.html       # Kid-friendly header, game selector tabs, arenas & confetti canvas
├── style.css        # Candy color tokens, responsive mobile queries, bouncy keyframes
└── script.js        # Web Audio API sound engine, mini-game controllers, score tracker
\`\`\`
`;
  }

  const isRomantic =
    !p.includes("food") &&
    !p.includes("restaurant") &&
    !/\b(eat|eating|eats|eaten)\b/i.test(p) &&
    !p.includes("game") &&
    !p.includes("movie") &&
    (/\b(girlfriend|boyfriend|love letter|valentine)\b/i.test(p) ||
      (/\b(miss you|romantic)\b/i.test(p) && !p.includes("code")));

  if (isRomantic) {
    return `# Product Requirements Document (PRD)

## 1. Executive Summary & Romantic Purpose
- **Project Purpose**: A deeply heartfelt, emotionally resonant "Miss You" interactive digital sanctuary created exclusively for the sender's beloved partner.
- **Core Value Proposition**: Transforming physical distance into an intimate, warm, and unforgettable digital experience filled with personal surprises, interactive love letters, and ambient romantic melodies.
- **Primary Recipient**: The Beloved Partner ("Girlfriend / Significant Other").

## 2. Emotional Tone & Visual Brand Positioning
- **Aesthetic Direction**: Velvet wine and deep romantic dusk night (#0f050b, #200d17) accented with vibrant rose (#ff4d6d, #c9184a), gentle blushing pinks (#ff758f), and warm candlelight gold (#ffd166).
- **Typography**: Google Fonts Playfair Display (editorial romantic serif) paired with Outfit (clean, elegant sans-serif).
- **Emotional Mood**: Tender, deeply personal, joyful, reassuring, and romantic.

## 3. Core Functional Requirements (P0 Features)
- **F1: Ambient 60fps Heart Particles Canvas**: Floating, swaying bezier hearts drifting upward with gentle interactive cursor/touch attraction.
- **F2: Touching Romantic Hero**: Evocative heading ("Every Moment Without You Feels Incomplete"), personal message, and quick action CTAs.
- **F3: Interactive Love Letter Modal**: Envelope with wax seal header unfolding into a full heartfelt love letter with smooth escape-key modal controls.
- **F4: Reasons Why I Miss You 3D Flip Cards**: Four interactive sentiment cards revealing memory details on click/hover.
- **F5: Polaroid Memory Photo Gallery**: Nostalgic polaroids with playful rotations and hover zoom effects.
- **F6: Virtual Hug Counter & Heart Explosions**: Interactive counter button triggering 18+ radial heart burst particles.
- **F7: Web Audio API Romantic Melody Synthesizer**: Built-in harmonic sine synthesizer playing gentle romantic chord arpeggios.

## 4. Architecture & Technical Structure
\`\`\`text
Forever-Miss-You/
├── index.html       # Semantic HTML5 layout, particle canvas, hero, flip cards & modal
├── style.css        # Velvet night design tokens, glassmorphism, 3D flip transforms
└── script.js        # Canvas particle engine, modal controller, audio synth & hug counter
\`\`\`
`;
  }

  const meta = deriveProjectIdentity(rawPrompt);

  return `# Product Requirements Document (PRD)

## 1. Executive Summary
- **Product Name**: ${meta.name}
- **Domain & Focus**: ${meta.domain}
- **Prompt Specifications**: ${rawPrompt}
- **Primary Objective**: Deliver a production-grade, highly responsive web application designed for ${meta.domain.toLowerCase()} with live client state management and rich aesthetics.

## 2. Aesthetic Direction & Brand Identity
- **Color Tokens**: Primary accent ${meta.accentColor} paired with secondary ${meta.secondaryColor} and dark glassmorphic cards.
- **Typography**: Outfit for high-impact headings and Inter for crisp, accessible UI typography.
- **Design Philosophy**: Polished dark mode with micro-interactions, responsive grid, and zero external runtime dependencies.

## 3. Core Functional Requirements
- **F1: Real-Time Search & Category Filters**: Client-side multi-parameter filtering across all items.
- **F2: Dynamic Item Management & Modals**: Interactive modal drawer allowing users to create custom records with real-time DOM hydration.
- **F3: Local-First State Persistence**: Complete client state stored in browser storage, isolated by unique application namespace.
- **F4: Live Operational Telemetry**: Dynamic count pills and category distribution badges computed in real time.

## 4. Architecture & Technical Structure
\`\`\`text
${meta.name}/
├── index.html       # Semantic layout, header controls, search filter panel, modal
├── style.css        # Glassmorphic tokens, responsive CSS grid, modal overlay styling
└── script.js        # Reactive state manager, filter listeners, localStorage synchronization
\`\`\`
`;
}

export function generateAutonomousImplementationPlan(rawPrompt: string, prd: string, framework = "html"): string {
  const p = (rawPrompt || "").toLowerCase();

  const isMovie =
    p.includes("movie") ||
    p.includes("screening") ||
    p.includes("ticket") ||
    p.includes("theatre") ||
    p.includes("cinema") ||
    p.includes("mirchi") ||
    p.includes("film") ||
    p.includes("auditorium");

  if (isMovie) {
    return generateMoviePlan(rawPrompt);
  }

  const isKids =
    p.includes("daughter") ||
    p.includes("son") ||
    p.includes("kid") ||
    p.includes("child") ||
    p.includes("children") ||
    p.includes("bored") ||
    p.includes("simple game") ||
    p.includes("fun game") ||
    p.includes("game");

  if (isKids) {
    return `# Technical Implementation Plan: WonderPlay Kids Playground

## 1. Architectural Foundation & Candy Tokens
- Setup bright candy CSS design variables (pink, yellow, cyan, purple).
- Google Fonts integration (Fredoka & Outfit).
- Responsive mobile viewport configuration.

## 2. Mini-Games Implementation & Styling
- 🎈 Balloon Popper: 60fps floating balloon physics, wobble keyframes, pop sparkles.
- ⭐ Star Catcher: Touch/mouse drag movement, falling item physics loop.
- 🐱 Animal Friends Memory: 3D flip transform card grid with shuffle and pair match detection.
- 🎨 Rainbow Magic Doodle Pad: Interactive drawing canvas with hue cycling and emoji stamp tool.

## 3. Web Audio Synthesizer & Client Logic
- Zero external assets: Web Audio API sine and triangle oscillator tone synthesizers for pops, chimes, and fanfare.
- Confetti celebration engine and star collection score tracker.
`;
  }

  const meta = deriveProjectIdentity(rawPrompt);

  return `# Technical Implementation Plan: ${meta.name}

## 1. Architectural Foundation & Color Tokens
- Design system token setup tailored to ${meta.domain} (Primary: ${meta.accentColor}, Background: ${meta.bgDark}).
- Typography integration with Google Fonts Outfit and Inter.
- Mobile-first responsive grid container setup.

## 2. Component Implementation & Styling
- Application header with brand badge and real-time item counter.
- Interactive search and filter chips bar with active state toggles.
- Glassmorphic card grid with delete and status action triggers.
- Accessible modal dialog for adding new items with client-side form validation.

## 3. Reactive State Management & Interactivity
- Local-first reactive state engine with isolated persistence key (\`${meta.name.toLowerCase().replace(/[^a-z0-9]/g, "_")}\`).
- Event listeners for live query searching and category chip filtering.
- Zero external runtime library dependencies for guaranteed offline/Vercel execution.
`;
}

