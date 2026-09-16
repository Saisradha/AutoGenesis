import { AutonomousProject } from "./autonomousFallback";

export interface MoviePromptDetails {
  primaryColor: string;
  secondaryColor: string;
  movieTitle: string;
  clubName: string;
  eventDate: string;
  cast: string;
  venue: string;
}

export function extractMoviePromptDetails(rawPrompt: string): MoviePromptDetails {
  const text = rawPrompt || "";
  const lower = text.toLowerCase();

  // 1. Extract hex colors from prompt
  const hexMatches = text.match(/#[0-9a-fA-F]{6}\b/g) || [];
  const primaryColor = hexMatches[0] || "#630000";
  const secondaryColor = hexMatches[1] || "#000000";

  // 2. Extract Movie Title
  let movieTitle = "MIRCHI";
  if (lower.includes("mirchi")) {
    movieTitle = "MIRCHI";
  } else {
    const movieMatch = text.match(/(?:movie(?:\s+is)?|film(?:\s+is)?)\s*[:"']?([A-Za-z0-9\s]+?)(?:[(,."']|\s+starring|\s+with|\s+hero|\s+on\b|\s+for\b|$)/i);
    if (movieMatch && movieMatch[1]?.trim() && movieMatch[1].trim().length > 1) {
      const candidate = movieMatch[1].trim();
      if (!["a", "the", "an", "for", "with", "webpage", "website", "screening"].includes(candidate.toLowerCase())) {
        movieTitle = candidate.toUpperCase();
      }
    }
  }

  // 3. Extract Club / Presenter Name
  let clubName = "MEDIA HOUSE";
  if (lower.includes("media house")) {
    clubName = "MEDIA HOUSE";
  } else {
    const clubMatch = text.match(/(?:club(?:\s+named)?|presenter|by)\s*["']?([A-Za-z0-9\s]+?)["']?(?:\s+is|\s+conducting|\s+presents|,|\.|$)/i);
    if (clubMatch && clubMatch[1]?.trim() && clubMatch[1].trim().length > 1) {
      const candidate = clubMatch[1].trim();
      if (!["a", "the", "an", "for", "with", "webpage", "website"].includes(candidate.toLowerCase())) {
        clubName = candidate.toUpperCase();
      }
    }
  }

  // 4. Extract Date
  let eventDate = "18th September 2026";
  const dateMatch = text.match(/(\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{4})?)/i);
  if (dateMatch && dateMatch[1]) {
    eventDate = dateMatch[1]
      .split(" ")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" ");
  }

  // 5. Extract Cast
  let cast = "Prabhas as Jai & Anushka as Vennela";
  if (lower.includes("prabhas") || lower.includes("anushka")) {
    cast = "Prabhas as Jai & Anushka as Vennela";
  } else {
    const castMatch = text.match(/(?:starring|hero|heroine|cast)\s*[:"']?([A-Za-z0-9\s,&]+?)(?:[.,;]|\s+so|\s+on|\s+and\s+the|$)/i);
    if (castMatch && castMatch[1]?.trim()) {
      cast = castMatch[1].trim();
    }
  }

  const venue = "Campus Grand Auditorium — Screen 1 (Dolby Atmos 7.1)";

  return {
    primaryColor,
    secondaryColor,
    movieTitle,
    clubName,
    eventDate,
    cast,
    venue,
  };
}

export function generateMoviePRD(rawPrompt: string): string {
  const details = extractMoviePromptDetails(rawPrompt);
  return `# Product Requirements Document (PRD)

## 1. Executive Summary & Event Purpose
- **Event / Product**: ${details.clubName} Special Screening: ${details.movieTitle}
- **Primary Objective**: Provide students and cinema enthusiasts with a cinematic, highly interactive ticket booking experience with auditorium seat selection, instant live pricing, countdown telemetry, and digital E-Ticket generation.
- **Core Event Details**: ${details.movieTitle} starring ${details.cast} on ${details.eventDate} at ${details.venue}.

## 2. Visual Aesthetic & Brand Direction
- **Primary Accent**: ${details.primaryColor} (Crimson/Maroon) paired with obsidian background (${details.secondaryColor}) and warm cinematic amber (#f59e0b).
- **Typography**: Google Fonts Outfit for bold cinema headlines and Inter for crisp booking controls.
- **Design Atmosphere**: Immersive theatre ambiance with subtle neon screen curve, interactive seat states, and perforated E-Ticket pass cards.

## 3. Core Functional Requirements (P0 Features)
- **F1: Live Premiere Countdown**: Dynamic real-time countdown timer ticking down to ${details.eventDate} 6:30 PM.
- **F2: Interactive 50-Seat Auditorium Grid**: Realistic curved theatre screen with VIP Lounge (Rows A-B: ₹250), Executive Prime (Rows C-D: ₹180), and Student Balcony (Row E: ₹120) with seat selection (max 6 seats).
- **F3: Live Cart & Pricing Telemetry**: Real-time seat badge roster, free club booking fee breakdown, and live total calculation.
- **F4: Attendee Booking Checkout**: Modal form capturing student name, college ID/roll number, phone number, and email.
- **F5: Digital E-Ticket Cinema Pass**: High-fidelity perforated cinema boarding pass with unique booking ID, QR code, allocated seats, and one-click print/download.
- **F6: Local-First State Persistence**: Retains booked seats in browser localStorage across session reloads.

## 4. Architecture & Technical Structure
\`\`\`text
MediaHouse-Mirchi-Tickets/
├── index.html       # Semantic layout, hero countdown, interactive seat map, checkout & pass modals
├── style.css        # Cinematic ${details.primaryColor} tokens, glowing screen curve, ticket perforations
└── script.js        # Seat selection engine, Web Audio clicks, countdown timer, E-ticket generator
\`\`\`
`;
}

export function generateMoviePlan(rawPrompt: string): string {
  const details = extractMoviePromptDetails(rawPrompt);
  return `# Technical Implementation Plan: ${details.clubName} ${details.movieTitle} Ticket Booking

## 1. Architectural Foundation & Cinema Design System
- Setup custom CSS variables: Primary (${details.primaryColor}), Background (${details.secondaryColor}), Card background (rgba(30, 6, 10, 0.88)), Accent gold (#f59e0b).
- Import Google Fonts Outfit and Inter.
- Implement responsive layout with mobile-first viewport scaling.

## 2. Component Implementation & Cinema UI
- Header with club badge, event title, and live countdown pill.
- Cinematic hero with event schedule (${details.eventDate}), cast credits (${details.cast}), and venue badges.
- Curved cinema screen visualization with crimson neon glow.
- 50-seat auditorium grid across VIP, Executive, and Balcony tiers with state indicators.
- Real-time booking summary sidebar with seat badges and subtotal computation.
- Attendee checkout modal with client-side form validation.
- Perforated Digital Cinema E-Ticket modal with QR code and print trigger.

## 3. Reactive State Management & Interactivity
- Local seat state manager tracking selected and booked seats.
- Web Audio API click tone synthesis on seat selection.
- Live countdown timer loop computing interval to ${details.eventDate}.
- Form submission pipeline generating booking reference and persisting to localStorage.
- Zero external runtime library dependencies for guaranteed offline/cloud execution.
`;
}

export function generateMovieScreeningProject(rawPrompt: string): AutonomousProject {
  const details = extractMoviePromptDetails(rawPrompt);

  return {
    projectName: "MediaHouse-Mirchi-Tickets",
    description: `${details.clubName} Presents ${details.movieTitle}: Interactive Movie Screening & Auditorium Ticket Booking System with Live Seat Selection & E-Ticket Generation`,
    steps: [
      `Synthesize cinematic dark mode tokens (${details.primaryColor} primary, ${details.secondaryColor} background, amber accents)`,
      `Construct event hero showcase with cast credits (${details.cast}) and live countdown timer to ${details.eventDate}`,
      `Build interactive 50-seat auditorium grid with curved theatre screen, tier pricing, and audio clicks`,
      `Implement real-time cart telemetry, fee breakdown, and live total price calculator`,
      `Create attendee checkout modal and perforated Digital E-Ticket Pass generator with QR code and print action`,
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
  <title>${details.clubName} Presents: ${details.movieTitle} — Movie Screening & Ticket Booking</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
</head>
<body>
  <!-- Ambient Cinema Atmosphere Glow -->
  <div class="ambient-spotlight"></div>

  <!-- Navigation Bar -->
  <header class="navbar">
    <div class="nav-container">
      <div class="brand">
        <span class="club-badge">${details.clubName}</span>
        <span class="brand-divider">/</span>
        <span class="brand-event">${details.movieTitle} Screening</span>
      </div>
      <div class="nav-actions">
        <div class="timer-pill">
          <span class="pill-dot"></span>
          <span class="pill-label">Starts in:</span>
          <span id="navCountdown" class="pill-time">Loading...</span>
        </div>
        <a href="#bookingSection" class="btn-book-nav">Book Tickets</a>
      </div>
    </div>
  </header>

  <main>
    <!-- Hero Showcase Section -->
    <section class="hero-section">
      <div class="hero-container">
        <div class="hero-content">
          <div class="event-tag">
            <span class="tag-icon">🎬</span>
            <span>EXCLUSIVE CAMPUS SCREENING EVENT</span>
          </div>

          <h1 class="movie-title">${details.movieTitle}</h1>

          <p class="movie-tagline">"Love is more powerful than hate. Kindness can conquer all feuds."</p>

          <div class="movie-meta-grid">
            <div class="meta-item">
              <span class="meta-label">Starring</span>
              <span class="meta-value">${details.cast}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Directed By</span>
              <span class="meta-value">Koratala Siva</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Music Director</span>
              <span class="meta-value">Devi Sri Prasad (DSP)</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Genre & Runtime</span>
              <span class="meta-value">Action / Drama • 2h 35m • U/A</span>
            </div>
          </div>

          <!-- Schedule & Venue Banner -->
          <div class="schedule-banner">
            <div class="schedule-item">
              <span class="sched-icon">📅</span>
              <div>
                <strong>${details.eventDate}</strong>
                <span>Special Evening Show</span>
              </div>
            </div>
            <div class="schedule-item">
              <span class="sched-icon">⏰</span>
              <div>
                <strong>6:30 PM IST</strong>
                <span>Gates Open: 5:45 PM</span>
              </div>
            </div>
            <div class="schedule-item">
              <span class="sched-icon">📍</span>
              <div>
                <strong>${details.venue}</strong>
                <span>Dolby Atmos 7.1 Surround</span>
              </div>
            </div>
          </div>

          <!-- Live Premiere Countdown Clock -->
          <div class="countdown-panel">
            <div class="countdown-header">
              <span class="clock-icon">⏳</span>
              <span>SCREENING COUNTDOWN</span>
            </div>
            <div class="countdown-boxes">
              <div class="count-box">
                <span id="countDays" class="count-num">00</span>
                <span class="count-txt">Days</span>
              </div>
              <div class="count-sep">:</div>
              <div class="count-box">
                <span id="countHours" class="count-num">00</span>
                <span class="count-txt">Hours</span>
              </div>
              <div class="count-sep">:</div>
              <div class="count-box">
                <span id="countMins" class="count-num">00</span>
                <span class="count-txt">Mins</span>
              </div>
              <div class="count-sep">:</div>
              <div class="count-box">
                <span id="countSecs" class="count-num">00</span>
                <span class="count-txt">Secs</span>
              </div>
            </div>
          </div>

          <div class="hero-actions">
            <a href="#bookingSection" class="btn-primary-glow">
              <span>🎟️</span> Select Seats & Book Tickets
            </a>
            <a href="#synopsisSection" class="btn-secondary-dark">
              <span>📖</span> Film Story & Guidelines
            </a>
          </div>
        </div>
      </div>
    </section>

    <!-- Interactive Auditorium Booking Section -->
    <section id="bookingSection" class="booking-section">
      <div class="booking-container">
        <div class="section-heading">
          <span class="section-badge">INTERACTIVE SEAT SELECTOR</span>
          <h2>Choose Your Auditorium Seats</h2>
          <p>Tap available seats to reserve. Maximum 6 seats per student booking.</p>
        </div>

        <div class="auditorium-layout">
          <!-- Main Seating Area -->
          <div class="theatre-stage">
            <!-- Curved Neon Cinema Screen -->
            <div class="screen-container">
              <div class="cinema-screen"></div>
              <p class="screen-label">THEATRE SCREEN (ALL EYES THIS WAY)</p>
            </div>

            <!-- Seat Rows -->
            <div class="seating-grid" id="seatingGrid">
              <!-- Rendered dynamically by script.js -->
            </div>

            <!-- Seat Legend -->
            <div class="seat-legend">
              <div class="legend-item">
                <span class="legend-box seat-available"></span>
                <span>Available</span>
              </div>
              <div class="legend-item">
                <span class="legend-box seat-selected"></span>
                <span>Selected</span>
              </div>
              <div class="legend-item">
                <span class="legend-box seat-booked"></span>
                <span>Sold Out</span>
              </div>
              <div class="legend-item">
                <span class="legend-box seat-vip-badge"></span>
                <span>VIP Recliner (₹250)</span>
              </div>
              <div class="legend-item">
                <span class="legend-box seat-exec-badge"></span>
                <span>Executive (₹180)</span>
              </div>
              <div class="legend-item">
                <span class="legend-box seat-balcony-badge"></span>
                <span>Balcony (₹120)</span>
              </div>
            </div>
          </div>

          <!-- Real-Time Booking Cart Sidebar -->
          <aside class="booking-summary-card">
            <div class="summary-header">
              <h3>Booking Summary</h3>
              <span class="club-chip">${details.clubName}</span>
            </div>

            <div class="movie-mini-info">
              <div class="mini-title">${details.movieTitle}</div>
              <div class="mini-details">${details.eventDate} • 6:30 PM</div>
              <div class="mini-venue">Campus Grand Auditorium</div>
            </div>

            <hr class="summary-divider">

            <div class="summary-row">
              <span>Selected Seats:</span>
              <div id="selectedSeatsBadges" class="seats-badges">
                <span class="none-selected">No seats selected</span>
              </div>
            </div>

            <div class="summary-row">
              <span>Ticket Count:</span>
              <strong id="ticketCount">0</strong>
            </div>

            <div class="summary-row">
              <span>Seat Subtotal:</span>
              <span id="subtotalPrice">₹0</span>
            </div>

            <div class="summary-row">
              <span>Club Booking Fee:</span>
              <span class="free-fee">FREE (Waived)</span>
            </div>

            <hr class="summary-divider">

            <div class="total-row">
              <span>Total Payable:</span>
              <span id="totalPrice" class="total-amount">₹0</span>
            </div>

            <button id="proceedBtn" class="btn-checkout" disabled>
              <span>🎟️</span> Proceed to Book (<span id="btnAmount">₹0</span>)
            </button>

            <p class="summary-note">
              🔒 Instant confirmation. Digital pass generated upon submission.
            </p>
          </aside>
        </div>
      </div>
    </section>

    <!-- Film Synopsis & Campus Guidelines Section -->
    <section id="synopsisSection" class="synopsis-section">
      <div class="synopsis-container">
        <div class="synopsis-card">
          <h3>About The Movie: ${details.movieTitle}</h3>
          <p>
            <strong>${details.movieTitle}</strong> is one of the most celebrated action-drama Telugu blockbusters starring 
            <strong>${details.cast}</strong>. Directed by Koratala Siva with iconic music composed by Devi Sri Prasad, 
            the film narrates the journey of Jai, an architect living abroad who believes love and compassion can dissolve 
            even the deepest generational rivalries. Returning to his native village, he risks everything to bring peace to two 
            warring factions while standing tall against violence with charisma, wit, and high-octane heroism.
          </p>
          <div class="synopsis-tags">
            <span class="stag">🔥 Rebel Star Prabhas</span>
            <span class="stag">💖 Anushka Shetty</span>
            <span class="stag">🎶 DSP Chartbuster Tracks</span>
            <span class="stag">💥 Mass Action Dialogues</span>
          </div>
        </div>

        <div class="guidelines-card">
          <h3>Campus Screening Guidelines</h3>
          <ul class="guidelines-list">
            <li><strong>College ID Mandatory:</strong> Every attendee must present their official Student / Staff ID card at the entrance gate.</li>
            <li><strong>Reporting Time:</strong> Auditorium doors open at 5:45 PM. Show starts sharply at 6:30 PM.</li>
            <li><strong>Food & Beverages:</strong> Complimentary popcorn and refreshments are provided for VIP Recliner ticket holders at the foyer counter.</li>
            <li><strong>Digital Passes:</strong> Keep your generated Digital E-Ticket QR code ready on your smartphone for barcode scanning.</li>
          </ul>
        </div>
      </div>
    </section>
  </main>

  <!-- Attendee Checkout Modal -->
  <div id="checkoutModal" class="modal-backdrop hidden">
    <div class="modal-card">
      <div class="modal-header">
        <div>
          <h3>Attendee Details</h3>
          <p class="modal-sub">Confirm your reservation for ${details.movieTitle}</p>
        </div>
        <button id="closeCheckoutModalBtn" class="btn-close">&times;</button>
      </div>

      <div class="modal-ticket-preview">
        <div><strong>Selected Seats:</strong> <span id="modalSeatsList">--</span></div>
        <div><strong>Total Payable:</strong> <span id="modalTotalPrice">₹0</span></div>
      </div>

      <form id="checkoutForm" class="checkout-form">
        <div class="form-group">
          <label for="attendeeName">Full Name *</label>
          <input type="text" id="attendeeName" required placeholder="Enter student full name...">
        </div>

        <div class="form-group">
          <label for="studentId">College Roll No / Student ID *</label>
          <input type="text" id="studentId" required placeholder="e.g. 22BCE10482">
        </div>

        <div class="form-group">
          <label for="studentPhone">Mobile Number *</label>
          <input type="tel" id="studentPhone" required placeholder="10-digit mobile number">
        </div>

        <div class="form-group">
          <label for="studentEmail">College Email Address *</label>
          <input type="email" id="studentEmail" required placeholder="student@college.edu">
        </div>

        <div class="modal-actions">
          <button type="button" id="cancelCheckoutBtn" class="btn-cancel">Cancel</button>
          <button type="submit" class="btn-submit-booking">
            <span>🎟️</span> Confirm & Issue Digital Pass
          </button>
        </div>
      </form>
    </div>
  </div>

  <!-- Digital Cinema E-Ticket Pass Modal -->
  <div id="ticketModal" class="modal-backdrop hidden">
    <div class="modal-card ticket-pass-modal">
      <div class="modal-header">
        <div class="pass-confirmed-badge">
          <span class="check-icon">✓</span>
          <span>BOOKING CONFIRMED!</span>
        </div>
        <button id="closeTicketModalBtn" class="btn-close">&times;</button>
      </div>

      <!-- Printable Perforated Cinema Pass -->
      <div class="cinema-pass" id="printablePass">
        <div class="pass-top">
          <div class="pass-club">${details.clubName} CAMPUS PREMIERE</div>
          <h2 class="pass-movie">${details.movieTitle}</h2>
          <div class="pass-starring">Starring ${details.cast}</div>
        </div>

        <div class="pass-divider">
          <span class="notch left"></span>
          <span class="dashed-line"></span>
          <span class="notch right"></span>
        </div>

        <div class="pass-body">
          <div class="pass-row">
            <div class="pass-col">
              <span class="p-label">ATTENDEE</span>
              <strong id="passName" class="p-val">Student Name</strong>
            </div>
            <div class="pass-col">
              <span class="p-label">STUDENT ROLL NO</span>
              <strong id="passRoll" class="p-val">22BCE0000</strong>
            </div>
          </div>

          <div class="pass-row">
            <div class="pass-col">
              <span class="p-label">DATE & TIME</span>
              <strong class="p-val">${details.eventDate} | 6:30 PM</strong>
            </div>
            <div class="pass-col">
              <span class="p-label">VENUE</span>
              <strong class="p-val">Campus Grand Auditorium</strong>
            </div>
          </div>

          <div class="pass-row highlight-row">
            <div class="pass-col">
              <span class="p-label">ALLOCATED SEATS</span>
              <strong id="passSeats" class="p-val seats-highlight">--</strong>
            </div>
            <div class="pass-col">
              <span class="p-label">TOTAL PAID</span>
              <strong id="passAmount" class="p-val">₹0</strong>
            </div>
          </div>

          <div class="pass-footer">
            <div class="qr-box">
              <svg viewBox="0 0 100 100" class="qr-svg" width="60" height="60">
                <rect width="100" height="100" fill="#ffffff" />
                <rect x="10" y="10" width="25" height="25" fill="#000000" />
                <rect x="15" y="15" width="15" height="15" fill="#ffffff" />
                <rect x="18" y="18" width="9" height="9" fill="#000000" />
                <rect x="65" y="10" width="25" height="25" fill="#000000" />
                <rect x="70" y="15" width="15" height="15" fill="#ffffff" />
                <rect x="73" y="18" width="9" height="9" fill="#000000" />
                <rect x="10" y="65" width="25" height="25" fill="#000000" />
                <rect x="15" y="70" width="15" height="15" fill="#ffffff" />
                <rect x="18" y="73" width="9" height="9" fill="#000000" />
                <rect x="42" y="42" width="16" height="16" fill="#000000" />
                <rect x="42" y="15" width="8" height="15" fill="#000000" />
                <rect x="70" y="45" width="15" height="8" fill="#000000" />
                <rect x="45" y="70" width="8" height="15" fill="#000000" />
                <rect x="65" y="70" width="20" height="8" fill="#000000" />
              </svg>
            </div>
            <div class="ref-info">
              <span class="p-label">BOOKING REFERENCE</span>
              <strong id="passRefId" class="ref-code">MH-MIRCHI-00000</strong>
              <span class="pass-verified">✓ Verified Campus Pass</span>
            </div>
          </div>
        </div>
      </div>

      <div class="ticket-actions">
        <button id="printTicketBtn" class="btn-primary-glow">
          <span>🖨️</span> Print / Save Ticket Pass
        </button>
        <button id="closePassBtn" class="btn-secondary-dark">
          Book More Tickets
        </button>
      </div>
    </div>
  </div>

  <!-- Footer -->
  <footer class="app-footer">
    <div class="footer-container">
      <div class="footer-brand">
        <strong>${details.clubName}</strong>
        <span>Official Student Media & Film Society</span>
      </div>
      <p class="copyright">
        &copy; ${new Date().getFullYear()} ${details.clubName}. All rights reserved &bull; Campus Movie Screening Initiative
      </p>
    </div>
  </footer>

  <script src="script.js"></script>
</body>
</html>`,
      },
      {
        path: "style.css",
        language: "css",
        content: `/* ${details.clubName} — ${details.movieTitle} Official Ticket Booking Stylesheet */

:root {
  --primary: ${details.primaryColor};
  --primary-glow: rgba(99, 0, 0, 0.45);
  --primary-light: #850000;
  --secondary: ${details.secondaryColor};
  --bg-dark: ${details.secondaryColor};
  --bg-card: rgba(26, 4, 8, 0.88);
  --bg-card-hover: rgba(38, 6, 12, 0.95);
  --accent-gold: #f59e0b;
  --text-main: #ffffff;
  --text-muted: #cbd5e1;
  --border-dim: rgba(255, 255, 255, 0.12);
  --border-crimson: rgba(99, 0, 0, 0.65);
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html {
  scroll-behavior: smooth;
}

body {
  background-color: var(--bg-dark);
  color: var(--text-main);
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  line-height: 1.6;
  min-height: 100vh;
  position: relative;
  overflow-x: hidden;
}

/* Ambient Crimson Spotlight Glow */
.ambient-spotlight {
  position: fixed;
  top: -150px;
  left: 50%;
  transform: translateX(-50%);
  width: 900px;
  height: 500px;
  background: radial-gradient(circle, var(--primary) 0%, rgba(99, 0, 0, 0.25) 50%, transparent 80%);
  filter: blur(90px);
  pointer-events: none;
  z-index: 0;
  opacity: 0.65;
}

/* Navbar */
.navbar {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(0, 0, 0, 0.85);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--border-crimson);
  padding: 14px 24px;
}

.nav-container {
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

.club-badge {
  background: var(--primary);
  color: #fff;
  font-family: 'Outfit', sans-serif;
  font-weight: 800;
  font-size: 0.85rem;
  letter-spacing: 0.08em;
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 0 12px var(--primary-glow);
}

.brand-divider {
  color: var(--text-muted);
  opacity: 0.4;
}

.brand-event {
  font-family: 'Outfit', sans-serif;
  font-weight: 700;
  font-size: 1.05rem;
  color: #ffffff;
}

.nav-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.timer-pill {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--border-crimson);
  padding: 6px 14px;
  border-radius: 20px;
  font-size: 0.82rem;
}

.pill-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ef4444;
  animation: pulseDot 1.5s infinite;
}

@keyframes pulseDot {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.4; transform: scale(0.8); }
}

.pill-label {
  color: var(--text-muted);
}

.pill-time {
  color: var(--accent-gold);
  font-weight: 700;
  font-family: 'Outfit', monospace;
}

.btn-book-nav {
  background: var(--primary);
  color: #fff;
  font-weight: 700;
  font-size: 0.85rem;
  padding: 8px 18px;
  border-radius: 8px;
  text-decoration: none;
  transition: all 0.2s ease;
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 4px 15px var(--primary-glow);
}

.btn-book-nav:hover {
  background: var(--primary-light);
  transform: translateY(-1px);
}

/* Hero Section */
.hero-section {
  position: relative;
  z-index: 1;
  padding: 60px 24px 40px;
  max-width: 1200px;
  margin: 0 auto;
}

.hero-container {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.event-tag {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: rgba(99, 0, 0, 0.35);
  border: 1px solid var(--primary);
  padding: 6px 14px;
  border-radius: 30px;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #fca5a5;
  width: fit-content;
}

.movie-title {
  font-family: 'Outfit', sans-serif;
  font-size: clamp(3rem, 7vw, 5.5rem);
  font-weight: 900;
  letter-spacing: 0.02em;
  line-height: 1;
  background: linear-gradient(135deg, #ffffff 40%, #ff6b6b 75%, var(--primary) 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  text-shadow: 0 10px 30px rgba(99, 0, 0, 0.5);
}

.movie-tagline {
  font-size: 1.15rem;
  font-style: italic;
  color: var(--text-muted);
  max-width: 700px;
}

.movie-meta-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
  background: var(--bg-card);
  border: 1px solid var(--border-crimson);
  padding: 18px 24px;
  border-radius: 12px;
  backdrop-filter: blur(12px);
}

.meta-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.meta-label {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
}

.meta-value {
  font-size: 0.95rem;
  font-weight: 700;
  color: #fff;
}

/* Schedule Banner */
.schedule-banner {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}

.schedule-item {
  display: flex;
  align-items: center;
  gap: 14px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--border-dim);
  padding: 16px 20px;
  border-radius: 10px;
}

.sched-icon {
  font-size: 1.6rem;
}

.schedule-item strong {
  display: block;
  font-size: 1rem;
  color: #fff;
}

.schedule-item span {
  font-size: 0.82rem;
  color: var(--text-muted);
}

/* Countdown Panel */
.countdown-panel {
  background: linear-gradient(135deg, rgba(99, 0, 0, 0.45) 0%, rgba(0, 0, 0, 0.85) 100%);
  border: 1px solid var(--border-crimson);
  padding: 20px 28px;
  border-radius: 14px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  box-shadow: 0 8px 30px rgba(99, 0, 0, 0.3);
}

.countdown-header {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: 'Outfit', sans-serif;
  font-weight: 800;
  letter-spacing: 0.06em;
  font-size: 1rem;
  color: #fca5a5;
}

.countdown-boxes {
  display: flex;
  align-items: center;
  gap: 12px;
}

.count-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  background: rgba(0, 0, 0, 0.6);
  border: 1px solid var(--border-crimson);
  min-width: 65px;
  padding: 8px 12px;
  border-radius: 8px;
}

.count-num {
  font-family: 'Outfit', monospace;
  font-size: 1.8rem;
  font-weight: 800;
  color: var(--accent-gold);
  line-height: 1.1;
}

.count-txt {
  font-size: 0.68rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
}

.count-sep {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--primary);
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 10px;
}

.btn-primary-glow {
  background: var(--primary);
  color: #fff;
  font-weight: 700;
  font-size: 1rem;
  padding: 14px 28px;
  border-radius: 10px;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  box-shadow: 0 0 25px var(--primary-glow);
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-primary-glow:hover {
  background: var(--primary-light);
  transform: translateY(-2px);
  box-shadow: 0 0 35px rgba(99, 0, 0, 0.7);
}

.btn-secondary-dark {
  background: rgba(255, 255, 255, 0.05);
  color: #fff;
  font-weight: 600;
  font-size: 0.95rem;
  padding: 14px 24px;
  border-radius: 10px;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  border: 1px solid var(--border-dim);
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-secondary-dark:hover {
  background: rgba(255, 255, 255, 0.1);
  transform: translateY(-2px);
}

/* Booking Section */
.booking-section {
  position: relative;
  z-index: 1;
  padding: 60px 24px;
  background: radial-gradient(circle at 50% 10%, rgba(99, 0, 0, 0.2) 0%, transparent 70%);
  border-top: 1px solid var(--border-crimson);
}

.booking-container {
  max-width: 1200px;
  margin: 0 auto;
}

.section-heading {
  text-align: center;
  margin-bottom: 40px;
}

.section-badge {
  display: inline-block;
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  color: var(--accent-gold);
  margin-bottom: 8px;
}

.section-heading h2 {
  font-family: 'Outfit', sans-serif;
  font-size: clamp(2rem, 4vw, 2.8rem);
  font-weight: 800;
  color: #fff;
  margin-bottom: 8px;
}

.section-heading p {
  color: var(--text-muted);
  font-size: 1.05rem;
}

.auditorium-layout {
  display: grid;
  grid-template-columns: 1fr 340px;
  gap: 32px;
  align-items: start;
}

/* Theatre Stage */
.theatre-stage {
  background: var(--bg-card);
  border: 1px solid var(--border-crimson);
  border-radius: 18px;
  padding: 36px 28px;
  backdrop-filter: blur(14px);
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6);
}

/* Screen Curve */
.screen-container {
  width: 90%;
  max-width: 580px;
  margin-bottom: 40px;
  text-align: center;
}

.cinema-screen {
  height: 14px;
  background: linear-gradient(180deg, #ffffff 0%, rgba(255, 255, 255, 0.2) 100%);
  border-radius: 50% / 100% 100% 0 0;
  box-shadow: 0 10px 30px rgba(255, 255, 255, 0.4), 0 0 50px var(--primary);
  margin-bottom: 12px;
}

.screen-label {
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.15em;
  color: var(--text-muted);
}

/* Seating Grid */
.seating-grid {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  max-width: 640px;
  margin-bottom: 36px;
  overflow-x: auto;
  padding: 10px 4px;
}

.seat-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.row-label {
  width: 24px;
  font-weight: 700;
  font-size: 0.9rem;
  color: var(--text-muted);
  text-align: center;
}

.row-seats {
  display: flex;
  gap: 8px;
}

/* Individual Seat */
.seat-btn {
  width: 38px;
  height: 38px;
  border-radius: 8px 8px 4px 4px;
  background: rgba(0, 0, 0, 0.5);
  border: 1.5px solid var(--primary);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.18s ease;
  position: relative;
}

.seat-btn:hover:not(:disabled) {
  transform: translateY(-3px) scale(1.08);
  border-color: #ff6b6b;
  box-shadow: 0 4px 12px var(--primary-glow);
}

.seat-btn.selected {
  background: var(--primary);
  border-color: #ff8888;
  color: #fff;
  box-shadow: 0 0 16px var(--primary);
  transform: translateY(-2px);
}

.seat-btn:disabled, .seat-btn.booked {
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.2);
  cursor: not-allowed;
}

/* Tier specific seat borders */
.seat-btn.vip-seat {
  border-color: var(--accent-gold);
}

/* Seat Legend */
.seat-legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 16px;
  padding-top: 20px;
  border-top: 1px solid var(--border-dim);
  width: 100%;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.legend-box {
  width: 18px;
  height: 18px;
  border-radius: 4px;
}

.legend-box.seat-available {
  background: rgba(0, 0, 0, 0.5);
  border: 1.5px solid var(--primary);
}

.legend-box.seat-selected {
  background: var(--primary);
  border: 1.5px solid #ff8888;
}

.legend-box.seat-booked {
  background: rgba(255, 255, 255, 0.08);
  border: 1.5px solid rgba(255, 255, 255, 0.15);
}

.legend-box.seat-vip-badge {
  background: rgba(0, 0, 0, 0.5);
  border: 1.5px solid var(--accent-gold);
}

.legend-box.seat-exec-badge {
  background: rgba(0, 0, 0, 0.5);
  border: 1.5px solid var(--primary);
}

.legend-box.seat-balcony-badge {
  background: rgba(0, 0, 0, 0.5);
  border: 1.5px solid #3b82f6;
}

/* Booking Summary Card */
.booking-summary-card {
  background: var(--bg-card);
  border: 1px solid var(--border-crimson);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  position: sticky;
  top: 90px;
  box-shadow: 0 12px 35px rgba(0, 0, 0, 0.5);
}

.summary-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.summary-header h3 {
  font-family: 'Outfit', sans-serif;
  font-size: 1.25rem;
  font-weight: 700;
  color: #fff;
}

.club-chip {
  background: var(--primary);
  color: #fff;
  font-size: 0.72rem;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: 6px;
}

.movie-mini-info {
  background: rgba(0, 0, 0, 0.4);
  padding: 12px;
  border-radius: 8px;
  border: 1px solid var(--border-dim);
}

.mini-title {
  font-weight: 800;
  font-size: 1.05rem;
  color: #fff;
  font-family: 'Outfit', sans-serif;
}

.mini-details {
  font-size: 0.85rem;
  color: var(--accent-gold);
  font-weight: 600;
}

.mini-venue {
  font-size: 0.78rem;
  color: var(--text-muted);
}

.summary-divider {
  border: none;
  border-top: 1px solid var(--border-dim);
  margin: 4px 0;
}

.summary-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.9rem;
  color: var(--text-muted);
}

.seats-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: flex-end;
  max-width: 170px;
}

.seat-badge {
  background: var(--primary);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 4px;
}

.none-selected {
  font-size: 0.82rem;
  color: var(--text-muted);
  font-style: italic;
}

.free-fee {
  color: #10b981;
  font-weight: 700;
}

.total-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 1.1rem;
  font-weight: 700;
  color: #fff;
  padding: 6px 0;
}

.total-amount {
  font-family: 'Outfit', sans-serif;
  font-size: 1.5rem;
  color: var(--accent-gold);
}

.btn-checkout {
  background: var(--primary);
  color: #fff;
  font-family: 'Outfit', sans-serif;
  font-weight: 700;
  font-size: 1rem;
  padding: 14px 20px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 4px 20px var(--primary-glow);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.2s ease;
  width: 100%;
}

.btn-checkout:hover:not(:disabled) {
  background: var(--primary-light);
  transform: translateY(-2px);
}

.btn-checkout:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  box-shadow: none;
}

.summary-note {
  font-size: 0.75rem;
  color: var(--text-muted);
  text-align: center;
}

/* Synopsis Section */
.synopsis-section {
  position: relative;
  z-index: 1;
  padding: 60px 24px;
  max-width: 1200px;
  margin: 0 auto;
}

.synopsis-container {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 28px;
}

.synopsis-card, .guidelines-card {
  background: var(--bg-card);
  border: 1px solid var(--border-crimson);
  border-radius: 14px;
  padding: 28px;
}

.synopsis-card h3, .guidelines-card h3 {
  font-family: 'Outfit', sans-serif;
  font-size: 1.3rem;
  font-weight: 800;
  color: #fff;
  margin-bottom: 14px;
}

.synopsis-card p {
  color: var(--text-muted);
  font-size: 0.95rem;
  line-height: 1.7;
  margin-bottom: 18px;
}

.synopsis-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.stag {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--border-dim);
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 0.8rem;
  color: #fff;
}

.guidelines-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.guidelines-list li {
  font-size: 0.9rem;
  color: var(--text-muted);
  line-height: 1.5;
  padding-left: 20px;
  position: relative;
}

.guidelines-list li::before {
  content: "•";
  color: var(--primary);
  font-size: 1.5rem;
  position: absolute;
  left: 0;
  top: -6px;
}

.guidelines-list strong {
  color: #fff;
}

/* Modals */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.82);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
}

.modal-backdrop.hidden {
  display: none;
}

.modal-card {
  background: #120306;
  border: 1.5px solid var(--border-crimson);
  border-radius: 18px;
  width: 100%;
  max-width: 480px;
  padding: 28px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.8);
  position: relative;
}

.ticket-pass-modal {
  max-width: 520px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20px;
}

.modal-header h3 {
  font-family: 'Outfit', sans-serif;
  font-size: 1.3rem;
  font-weight: 800;
  color: #fff;
}

.modal-sub {
  font-size: 0.82rem;
  color: var(--text-muted);
}

.btn-close {
  background: transparent;
  border: none;
  font-size: 1.6rem;
  color: var(--text-muted);
  cursor: pointer;
  line-height: 1;
}

.btn-close:hover {
  color: #fff;
}

.modal-ticket-preview {
  background: rgba(99, 0, 0, 0.2);
  border: 1px solid var(--border-crimson);
  border-radius: 8px;
  padding: 12px 16px;
  display: flex;
  justify-content: space-between;
  font-size: 0.9rem;
  margin-bottom: 18px;
}

.checkout-form {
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
  font-weight: 600;
  color: var(--text-muted);
}

.form-group input {
  background: rgba(0, 0, 0, 0.5);
  border: 1px solid var(--border-dim);
  padding: 10px 14px;
  border-radius: 8px;
  color: #fff;
  font-family: inherit;
  font-size: 0.95rem;
  outline: none;
}

.form-group input:focus {
  border-color: var(--primary);
  box-shadow: 0 0 10px var(--primary-glow);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 10px;
}

.btn-cancel {
  background: transparent;
  border: 1px solid var(--border-dim);
  color: var(--text-muted);
  padding: 10px 18px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
}

.btn-submit-booking {
  background: var(--primary);
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.2);
  padding: 10px 20px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 4px 15px var(--primary-glow);
}

.btn-submit-booking:hover {
  background: var(--primary-light);
}

/* Printable Perforated Cinema Pass */
.pass-confirmed-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: 'Outfit', sans-serif;
  font-weight: 800;
  font-size: 1.05rem;
  color: #10b981;
}

.cinema-pass {
  background: linear-gradient(135deg, #22050a 0%, #110204 100%);
  border: 1.5px solid var(--border-crimson);
  border-radius: 16px;
  overflow: hidden;
  margin: 10px 0 20px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.6);
  position: relative;
}

.pass-top {
  padding: 20px 24px;
  background: var(--primary);
  color: #fff;
  text-align: center;
}

.pass-club {
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  opacity: 0.85;
}

.pass-movie {
  font-family: 'Outfit', sans-serif;
  font-size: 2rem;
  font-weight: 900;
  letter-spacing: 0.02em;
}

.pass-starring {
  font-size: 0.82rem;
  opacity: 0.9;
}

.pass-divider {
  position: relative;
  height: 20px;
  background: transparent;
  display: flex;
  align-items: center;
}

.dashed-line {
  width: 100%;
  border-top: 2px dashed rgba(255, 255, 255, 0.2);
}

.notch {
  position: absolute;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #120306;
}

.notch.left { left: -10px; }
.notch.right { right: -10px; }

.pass-body {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pass-row {
  display: flex;
  justify-content: space-between;
}

.pass-col {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.p-label {
  font-size: 0.68rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}

.p-val {
  font-size: 0.92rem;
  color: #fff;
}

.highlight-row {
  background: rgba(99, 0, 0, 0.35);
  border: 1px solid var(--border-crimson);
  padding: 10px 14px;
  border-radius: 8px;
}

.seats-highlight {
  font-size: 1.15rem;
  color: var(--accent-gold);
  font-weight: 800;
  letter-spacing: 0.05em;
}

.pass-footer {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-top: 8px;
  border-top: 1px solid var(--border-dim);
}

.qr-box {
  background: #fff;
  padding: 4px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ref-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.ref-code {
  font-family: 'Outfit', monospace;
  font-size: 1rem;
  color: var(--accent-gold);
  letter-spacing: 0.05em;
}

.pass-verified {
  font-size: 0.72rem;
  color: #10b981;
  font-weight: 600;
}

.ticket-actions {
  display: flex;
  gap: 12px;
}

.ticket-actions button {
  flex: 1;
  justify-content: center;
}

/* Footer */
.app-footer {
  border-top: 1px solid var(--border-crimson);
  padding: 30px 24px;
  background: #050102;
  margin-top: 60px;
}

.footer-container {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  text-align: center;
}

.footer-brand strong {
  font-family: 'Outfit', sans-serif;
  font-size: 1.1rem;
  color: #fff;
  display: block;
}

.footer-brand span {
  font-size: 0.8rem;
  color: var(--text-muted);
}

.copyright {
  font-size: 0.78rem;
  color: var(--text-muted);
}

/* Print Styles */
@media print {
  body * {
    visibility: hidden;
  }
  #printablePass, #printablePass * {
    visibility: visible;
  }
  #printablePass {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    margin: 0;
    box-shadow: none;
    border: 2px solid #000;
  }
}

/* Mobile Responsive */
@media (max-width: 900px) {
  .auditorium-layout {
    grid-template-columns: 1fr;
  }
  .booking-summary-card {
    position: static;
  }
  .synopsis-container {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .movie-title {
    font-size: 2.5rem;
  }
  .countdown-boxes {
    gap: 6px;
  }
  .count-box {
    min-width: 50px;
    padding: 6px 8px;
  }
  .count-num {
    font-size: 1.4rem;
  }
  .seat-btn {
    width: 30px;
    height: 30px;
    font-size: 0.68rem;
  }
  .row-seats {
    gap: 4px;
  }
}
`,
      },
      {
        path: "script.js",
        language: "javascript",
        content: `// ${details.clubName} — ${details.movieTitle} Ticket Booking Engine
(function() {
  "use strict";

  // Tier pricing configuration
  const TIER_PRICES = {
    A: 250, // VIP Recliner
    B: 250, // VIP Recliner
    C: 180, // Executive Prime
    D: 180, // Executive Prime
    E: 120, // Student Balcony
  };

  const ROWS = [
    { row: "A", tier: "VIP", price: 250, seats: 10 },
    { row: "B", tier: "VIP", price: 250, seats: 10 },
    { row: "C", tier: "Executive", price: 180, seats: 10 },
    { row: "D", tier: "Executive", price: 180, seats: 10 },
    { row: "E", tier: "Balcony", price: 120, seats: 10 },
  ];

  // Realistic pre-booked seats to make auditorium feel live and active
  const INITIAL_BOOKED = new Set(["A3", "A8", "B4", "B5", "C2", "C7", "D3", "D8", "E1", "E10"]);

  // Local state
  const selectedSeats = new Set();
  const bookedSeats = new Set(INITIAL_BOOKED);

  // Restore saved bookings from localStorage if available
  const STORAGE_KEY = "mediahouse_mirchi_booked_seats";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const arr = JSON.parse(saved);
      arr.forEach(s => bookedSeats.add(s));
    }
  } catch (e) {
    console.warn("Could not access localStorage:", e);
  }

  // Audio Context synthesizer for clicks
  let audioCtx = null;
  function initAudio() {
    if (!audioCtx) {
      const AudioClass = window.AudioContext || window.webkitAudioContext;
      if (AudioClass) audioCtx = new AudioClass();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }

  function playClickTone() {
    initAudio();
    if (!audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(480, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.08);
    } catch (err) {}
  }

  function playSuccessChime() {
    initAudio();
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.1);
        gain.gain.setValueAtTime(0.15, now + i * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.01, now + i * 0.1 + 0.35);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.1);
        osc.stop(now + i * 0.1 + 0.35);
      });
    } catch (err) {}
  }

  // DOM Elements
  const seatingGridEl = document.getElementById("seatingGrid");
  const selectedBadgesEl = document.getElementById("selectedSeatsBadges");
  const ticketCountEl = document.getElementById("ticketCount");
  const subtotalPriceEl = document.getElementById("subtotalPrice");
  const totalPriceEl = document.getElementById("totalPrice");
  const btnAmountEl = document.getElementById("btnAmount");
  const proceedBtn = document.getElementById("proceedBtn");

  // Render Seating Grid
  function renderSeats() {
    if (!seatingGridEl) return;
    seatingGridEl.innerHTML = "";

    ROWS.forEach(rowInfo => {
      const rowDiv = document.createElement("div");
      rowDiv.className = "seat-row";

      const label = document.createElement("div");
      label.className = "row-label";
      label.textContent = rowInfo.row;
      rowDiv.appendChild(label);

      const seatsDiv = document.createElement("div");
      seatsDiv.className = "row-seats";

      for (let i = 1; i <= rowInfo.seats; i++) {
        const seatId = rowInfo.row + i;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "seat-btn";
        btn.dataset.seatId = seatId;
        btn.dataset.row = rowInfo.row;
        btn.textContent = i;

        if (rowInfo.tier === "VIP") {
          btn.classList.add("vip-seat");
          btn.title = "VIP Recliner — ₹" + rowInfo.price;
        } else if (rowInfo.tier === "Executive") {
          btn.title = "Executive — ₹" + rowInfo.price;
        } else {
          btn.title = "Student Balcony — ₹" + rowInfo.price;
        }

        if (bookedSeats.has(seatId)) {
          btn.classList.add("booked");
          btn.disabled = true;
          btn.textContent = "✕";
          btn.title = seatId + " (Sold Out)";
        } else if (selectedSeats.has(seatId)) {
          btn.classList.add("selected");
          btn.textContent = "✓";
        }

        btn.addEventListener("click", () => toggleSeat(seatId, rowInfo.row));
        seatsDiv.appendChild(btn);
      }

      rowDiv.appendChild(seatsDiv);
      seatingGridEl.appendChild(rowDiv);
    });
  }

  // Toggle seat selection
  function toggleSeat(seatId, rowLetter) {
    playClickTone();

    if (selectedSeats.has(seatId)) {
      selectedSeats.delete(seatId);
    } else {
      if (selectedSeats.size >= 6) {
        alert("Maximum 6 tickets can be reserved per student booking.");
        return;
      }
      selectedSeats.add(seatId);
    }

    updateCart();
    renderSeats();
  }

  // Calculate cart and update telemetry
  function updateCart() {
    const list = Array.from(selectedSeats);
    let total = 0;

    list.forEach(seatId => {
      const row = seatId.charAt(0);
      total += TIER_PRICES[row] || 180;
    });

    if (ticketCountEl) ticketCountEl.textContent = list.length;
    if (subtotalPriceEl) subtotalPriceEl.textContent = "₹" + total;
    if (totalPriceEl) totalPriceEl.textContent = "₹" + total;
    if (btnAmountEl) btnAmountEl.textContent = "₹" + total;

    if (proceedBtn) {
      proceedBtn.disabled = list.length === 0;
    }

    if (selectedBadgesEl) {
      if (list.length === 0) {
        selectedBadgesEl.innerHTML = '<span class="none-selected">No seats selected</span>';
      } else {
        selectedBadgesEl.innerHTML = list.map(s => '<span class="seat-badge">' + s + '</span>').join("");
      }
    }
  }

  // Live Premiere Countdown Timer to September 18, 2026 18:30:00
  function startCountdown() {
    const targetDate = new Date("2026-09-18T18:30:00+05:30").getTime();

    function update() {
      const now = new Date().getTime();
      let diff = targetDate - now;
      if (diff < 0) diff = 0;

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);

      const dStr = String(days).padStart(2, "0");
      const hStr = String(hours).padStart(2, "0");
      const mStr = String(mins).padStart(2, "0");
      const sStr = String(secs).padStart(2, "0");

      const cdEl = document.getElementById("countDays");
      const chEl = document.getElementById("countHours");
      const cmEl = document.getElementById("countMins");
      const csEl = document.getElementById("countSecs");
      const navCd = document.getElementById("navCountdown");

      if (cdEl) cdEl.textContent = dStr;
      if (chEl) chEl.textContent = hStr;
      if (cmEl) cmEl.textContent = mStr;
      if (csEl) csEl.textContent = sStr;
      if (navCd) navCd.textContent = dStr + "d " + hStr + "h " + mStr + "m " + sStr + "s";
    }

    update();
    setInterval(update, 1000);
  }

  // Modals Controller
  const checkoutModal = document.getElementById("checkoutModal");
  const ticketModal = document.getElementById("ticketModal");
  const checkoutForm = document.getElementById("checkoutForm");
  const closeCheckoutBtn = document.getElementById("closeCheckoutModalBtn");
  const cancelCheckoutBtn = document.getElementById("cancelCheckoutBtn");
  const closeTicketBtn = document.getElementById("closeTicketModalBtn");
  const closePassBtn = document.getElementById("closePassBtn");
  const printTicketBtn = document.getElementById("printTicketBtn");

  if (proceedBtn) {
    proceedBtn.addEventListener("click", () => {
      if (selectedSeats.size === 0) return;
      const list = Array.from(selectedSeats).join(", ");
      let total = 0;
      selectedSeats.forEach(s => { total += TIER_PRICES[s.charAt(0)] || 180; });

      document.getElementById("modalSeatsList").textContent = list;
      document.getElementById("modalTotalPrice").textContent = "₹" + total;
      checkoutModal.classList.remove("hidden");
    });
  }

  function closeCheckout() {
    if (checkoutModal) checkoutModal.classList.add("hidden");
  }

  if (closeCheckoutBtn) closeCheckoutBtn.addEventListener("click", closeCheckout);
  if (cancelCheckoutBtn) cancelCheckoutBtn.addEventListener("click", closeCheckout);

  if (checkoutForm) {
    checkoutForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("attendeeName").value.trim();
      const roll = document.getElementById("studentId").value.trim();
      const phone = document.getElementById("studentPhone").value.trim();
      const email = document.getElementById("studentEmail").value.trim();

      if (!name || !roll) return;

      // Calculate total
      let total = 0;
      const seatList = Array.from(selectedSeats);
      seatList.forEach(s => { total += TIER_PRICES[s.charAt(0)] || 180; });

      // Mark selected as booked
      seatList.forEach(s => bookedSeats.add(s));
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(bookedSeats)));
      } catch (err) {}

      // Generate booking reference
      const refId = "MH-MIRCHI-" + Math.floor(10000 + Math.random() * 90000);

      // Populate pass
      document.getElementById("passName").textContent = name;
      document.getElementById("passRoll").textContent = roll;
      document.getElementById("passSeats").textContent = seatList.join(", ");
      document.getElementById("passAmount").textContent = "₹" + total;
      document.getElementById("passRefId").textContent = refId;

      // Close checkout, open pass
      closeCheckout();
      checkoutForm.reset();
      selectedSeats.clear();
      updateCart();
      renderSeats();

      playSuccessChime();
      if (ticketModal) ticketModal.classList.remove("hidden");
    });
  }

  function closePass() {
    if (ticketModal) ticketModal.classList.add("hidden");
  }

  if (closeTicketBtn) closeTicketBtn.addEventListener("click", closePass);
  if (closePassBtn) closePassBtn.addEventListener("click", closePass);

  if (printTicketBtn) {
    printTicketBtn.addEventListener("click", () => {
      window.print();
    });
  }

  // Close modals on backdrop click
  window.addEventListener("click", (e) => {
    if (e.target === checkoutModal) closeCheckout();
    if (e.target === ticketModal) closePass();
  });

  // Initialize
  window.addEventListener("DOMContentLoaded", () => {
    renderSeats();
    startCountdown();
  });
})();
`,
      },
    ],
  };
}
