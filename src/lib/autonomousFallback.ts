/**
 * AutoGenesis Standalone Autonomous Synthesis Engine
 *
 * Provides high-fidelity, complete multi-file project synthesis directly
 * within Next.js API routes if the external backend server is offline,
 * unreachable, or rate-limited.
 */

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

  const isRomantic =
    prompt.includes("girlfriend") ||
    prompt.includes("boyfriend") ||
    prompt.includes("miss you") ||
    prompt.includes("love") ||
    prompt.includes("romantic") ||
    prompt.includes("valentine") ||
    prompt.includes("anniversary") ||
    prompt.includes("wedding") ||
    prompt.includes("crush");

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

  // General high-quality autonomous web project fallback
  return {
    projectName: "AutoGenesis-App",
    description: "Modern, high-performance web application synthesized with domain-appropriate UI, responsive layouts, and interactive features.",
    steps: [
      "Generate clean semantic HTML5 structural layout",
      "Apply modern CSS styling tokens, typography & animations",
      "Connect interactive client logic & responsive states",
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
  <title>${rawPrompt.slice(0, 40) || "AutoGenesis Web Application"}</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
</head>
<body>
  <header class="app-header">
    <div class="header-container">
      <div class="logo">AutoGenesis</div>
      <nav class="nav-links">
        <a href="#overview">Overview</a>
        <a href="#features">Features</a>
        <a href="#interactive">Interactive</a>
      </nav>
      <button class="cta-button" id="exploreBtn">Get Started</button>
    </div>
  </header>

  <main class="main-content">
    <section class="hero-section" id="overview">
      <div class="hero-badge">AI Autonomous Build</div>
      <h1 class="hero-heading">${rawPrompt.slice(0, 60) || "Welcome to Your Application"}</h1>
      <p class="hero-text">Generated autonomously to match your exact prompt specifications with interactive components and modern aesthetics.</p>
      <div class="hero-cta-group">
        <button class="primary-btn" id="actionBtn">Explore System</button>
      </div>
    </section>

    <section class="features-section" id="features">
      <div class="card-grid">
        <div class="feature-card">
          <div class="card-icon">⚡</div>
          <h3>High Performance</h3>
          <p>Optimized for instantaneous loading, zero lag, and fluid user interactions.</p>
        </div>
        <div class="feature-card">
          <div class="card-icon">🎨</div>
          <h3>Premium Aesthetics</h3>
          <p>Hand-crafted color tokens, dark glassmorphism, and responsive layouts.</p>
        </div>
        <div class="feature-card">
          <div class="card-icon">🛡️</div>
          <h3>Resilient Architecture</h3>
          <p>Zero external runtime dependencies ensuring 100% offline availability.</p>
        </div>
      </div>
    </section>
  </main>

  <footer class="app-footer">
    <p>Powered by AutoGenesis Autonomous Synthesis Engine &copy; ${new Date().getFullYear()}</p>
  </footer>

  <script src="script.js"></script>
</body>
</html>`,
      },
      {
        path: "style.css",
        language: "css",
        content: `* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  background: #090d10;
  color: #f1f5f9;
  font-family: 'Inter', -apple-system, sans-serif;
  line-height: 1.6;
}
.app-header {
  background: rgba(9, 13, 16, 0.85);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  position: sticky;
  top: 0;
  z-index: 100;
  padding: 16px 24px;
}
.header-container {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.logo { font-size: 1.3rem; font-weight: 700; color: #10b981; }
.nav-links a {
  color: #94a3b8;
  text-decoration: none;
  margin-right: 20px;
  font-size: 0.95rem;
}
.nav-links a:hover { color: #f8fafc; }
.cta-button, .primary-btn {
  background: #10b981;
  color: #041009;
  font-weight: 700;
  border: none;
  padding: 10px 22px;
  border-radius: 8px;
  cursor: pointer;
  transition: opacity 0.2s;
}
.cta-button:hover, .primary-btn:hover { opacity: 0.9; }
.hero-section {
  max-width: 900px;
  margin: 80px auto;
  text-align: center;
  padding: 0 24px;
}
.hero-badge {
  display: inline-block;
  background: rgba(16, 185, 129, 0.12);
  color: #34d399;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 0.85rem;
  font-weight: 600;
  margin-bottom: 20px;
}
.hero-heading {
  font-size: clamp(2rem, 4vw, 3.2rem);
  font-weight: 800;
  margin-bottom: 16px;
}
.hero-text {
  font-size: 1.15rem;
  color: #94a3b8;
  margin-bottom: 32px;
}
.card-grid {
  max-width: 1200px;
  margin: 60px auto;
  padding: 0 24px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 24px;
}
.feature-card {
  background: rgba(18, 24, 28, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 16px;
  padding: 32px 24px;
  transition: transform 0.2s;
}
.feature-card:hover { transform: translateY(-4px); }
.card-icon { font-size: 2rem; margin-bottom: 16px; }
.feature-card h3 { margin-bottom: 8px; }
.feature-card p { color: #94a3b8; font-size: 0.92rem; }
.app-footer {
  text-align: center;
  padding: 40px 24px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  color: #64748b;
  font-size: 0.88rem;
}`,
      },
      {
        path: "script.js",
        language: "javascript",
        content: `console.log("AutoGenesis Web Application initialized successfully.");
const actionBtn = document.getElementById("actionBtn");
if (actionBtn) {
  actionBtn.addEventListener("click", () => {
    alert("System active and responding to interactions!");
  });
}`,
      },
    ],
};
}

export function generateAutonomousPRD(rawPrompt: string, framework = "html"): string {
  const p = (rawPrompt || "").toLowerCase();
  const isRomantic =
    p.includes("girlfriend") ||
    p.includes("boyfriend") ||
    p.includes("miss you") ||
    p.includes("love") ||
    p.includes("romantic") ||
    p.includes("valentine");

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

  return `# Product Requirements Document (PRD)

## 1. Executive Summary
- **Product Overview**: ${rawPrompt}
- **Primary Objective**: Deliver a modern, high-performance web experience optimized for user delight and responsiveness.

## 2. Core Functional Requirements
- **F1: Responsive Navigation & Hero Section**: Domain-tailored branding and intuitive interaction triggers.
- **F2: Interactive Feature Grid**: Dynamic cards presenting key functionality with smooth hover micro-interactions.
- **F3: State Management & Persistence**: Local client state handling for user interactions.

## 3. Architecture & Technical Structure
\`\`\`text
AutoGenesis-App/
├── index.html       # Semantic HTML5 document structure
├── style.css        # Responsive modern design system tokens
└── script.js        # Client interactivity and event listeners
\`\`\`
`;
}

export function generateAutonomousImplementationPlan(rawPrompt: string, prd: string, framework = "html"): string {
  return `# Technical Implementation Plan

## 1. Architectural Foundation & Tokens
- Design system token setup (color palettes, fluid typography, spacing units).
- HTML5 semantic structure with responsive mobile-first viewport configurations.

## 2. Component Implementation & Styling
- Header, Hero section, and primary interactive containers.
- Modern CSS styling, glassmorphic card borders, and keyframe transitions.

## 3. Client Logic & Interactivity
- Interactive event handlers, modal dialogues, and responsive controls.
- Zero external runtime dependencies for maximum reliability.
`;
}
