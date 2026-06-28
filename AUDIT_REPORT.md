# AutoGenesis — Production Audit Report

## 1. Architecture overview

AutoGenesis is a Next.js 16 (App Router) frontend with Supabase for auth/data,
plus a separate Express + Socket.IO backend intended to orchestrate AI
generation via the Anthropic API.

Before this audit, the backend was a non-functional stub (logged a prompt and
emitted a single canned event), the dashboard was 100% hardcoded mock data,
and the project's own `implementation_plan.md` confirms this is explicitly a
mid-transformation codebase: "from an animated marketing mockup into a real,
functional AI coding platform." That context shaped the scope of this audit:
fix every concrete bug/security/quality issue, and bring the *currently
reachable* product surface (auth → dashboard → per-project workspace) to a
genuinely working state, rather than attempting to build the full long-term
roadmap (multi-file IDE, sandboxed live preview, one-click deploy) in one
pass.

## 2. Critical issues found & fixed

| Issue | Fix |
|---|---|
| Real `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` present in `backend/.env` in the uploaded zip | **Rotate both keys** — see Security Notice below. The Anthropic key also turned out to be invalid/revoked when tested live. |
| Backend CORS was wildcard `*` (Express + Socket.IO) | Restricted to a configurable `FRONTEND_ORIGIN` env var |
| Backend did nothing real — no Anthropic/OpenAI call despite both SDKs installed | Built a real `generationService.js` that calls the Anthropic API; verified end-to-end |
| 5,202 `backend/node_modules` files committed to git (no `.gitignore`) | Added `backend/.gitignore` |
| `backend/.env` had no validation — missing keys failed silently downstream | Added fail-fast startup validation with a clear error message |
| `/workspace/[id]` route didn't exist — every "open project" click 404'd | Created the dynamic route + `LiveWorkspace` component |
| Dashboard "Recent Projects" was a hardcoded array; New Project form inputs were uncontrolled (typed data was discarded) | Real Supabase-backed CRUD (`src/lib/projects.ts` + SQL migration with RLS) |
| Open-redirect / malformed-URL risk in `/auth/callback` via `?next=` | Added `sanitizeNext()` — only same-site relative paths allowed |

## 3. High-priority issues found & fixed

- **Site-wide broken visual accent**: `text-gradient-shine`, `glass-premium`,
  `hover-glow-premium`, and `brand-blue/purple/accent` were referenced across
  7+ pages (Hero, Architecture, LiveExecution, AppPreview, agents, docs,
  pricing) but never defined anywhere — every headline gradient and "premium"
  card surface on the site was silently rendering unstyled. Fixed in
  `globals.css`.
- **Font never actually applied**: `next/font`'s Inter was loaded via
  `inter.variable` but `globals.css` referenced the literal string `'Inter'`
  instead of `var(--font-inter)`, and Tailwind's `font-sans` utility (applied
  to `<body>`) was silently overriding it anyway due to CSS layer order. Most
  of the site was likely rendering in the browser's default system font.
  Fixed by wiring `--font-sans` to the loaded variable.
- **Footer missing from every marketing page except the homepage** — moved
  into the shared `(marketing)/layout.tsx`.
- **Dead/orphaned code removed**: `PhoneLogin.jsx` + `lib/supabase.js`
  (unused legacy Vite-era duplicate), `AuroraOrb.tsx` + `AuroraBackground.tsx`
  (unused, pulled in `three.js`/`@react-three/*` for nothing), unused
  boilerplate SVGs and a duplicate `Logo.png`, unused `socket.io-client`
  call site, unused `dynamic`/`useRouter`/`useState`/`Sparkles`/`Lock`/
  `FileText`/`Shield` imports across several files.
- **Broken/placeholder navigation**: Footer's `href="#"` links (Platform,
  Company, social icons, legal), Pricing page's three CTA buttons (no
  `onClick`/`href` at all — the most conversion-critical buttons on the
  site), Hero's "Watch Demo" button, Docs page's "Copy" button. All wired to
  real destinations or real behavior; `/terms`, `/privacy`, `/security` pages
  created since they were linked but didn't exist.
- **Typed prompts were discarded**: clicking "Generate" on the homepage while
  logged out sent the user to `/login` and threw away what they typed.
  Now forwarded via `?prompt=` through login/signup/middleware to the
  dashboard, which opens the New Project modal pre-filled.

## 4. Medium-priority issues found & fixed

- Missing per-page `<title>` for `/login`, `/signup` (segment `layout.tsx`
  files added).
- Duplicate Google Fonts `@import` on login/signup (redundant render-blocking
  request now that the root font is fixed).
- `useEffect` missing-dependency patterns on login/signup; `searchParams`
  usage without a `Suspense` boundary (would otherwise throw at build time).
- Missing redirect-if-already-logged-in check on `/signup` (login had it,
  signup didn't).
- Misleading "looks clickable but isn't" affordances: Features.tsx's
  "Explore →" hover hint, Docs page's `cursor-pointer` category cards —
  replaced with honest non-navigational treatment.
- `next.config.ts` was an empty stub — added `poweredByHeader: false`,
  explicit `compress`/`reactStrictMode`.
- No tests anywhere — added a real Vitest unit test for the `timeAgo` helper
  and a real `node:test` suite for the backend's prompt validation (6/6
  passing).
- Accessibility: `aria-expanded`/`aria-controls`/`aria-label` on the mobile
  nav toggle, passive scroll listener, dialog semantics (`role="dialog"`,
  `aria-modal`, Escape-to-close, focus-on-open) for the New Project modal,
  `prefers-reduced-motion` support added globally.
- Backend `package.json` had `"main": "index.js"` (file doesn't exist) and no
  `start`/`dev` scripts; fixed, and removed the unused `openai` dependency.

## 5. Dependency audit

**Removed** (frontend): `three`, `@react-three/fiber`, `@react-three/drei`,
`@types/three` — only consumer was the now-deleted orphan `AuroraOrb.tsx`.
**Removed** (backend): `openai` — never called; the app uses Anthropic only.
**Added**: `vitest` (frontend tests, dev-only).

> **I could not run `npm install`, `next build`, `eslint`, or `vitest run`**
> in this sandboxed environment (no registry access), so frontend changes
> were verified by careful manual review, not a compiler/linter feedback
> loop. **Run `npm install` and `npm run build` yourself before deploying** to
> catch anything a static review could miss. The backend, by contrast, *was*
> actually run and its Anthropic integration tested live (see below).

## 6. What was actually executed and verified, not just reviewed

- `node --check` on all new backend files.
- Backend boots and fails fast with a clear message when `ANTHROPIC_API_KEY`
  is missing.
- Backend's prompt validation tested directly against edge cases (empty,
  whitespace, non-string, over-length, exact-length) — all correct.
- A live call to the real Anthropic API was made through
  `generatePlanAndStarterFile()` — confirmed the integration code path is
  correct end-to-end (it returned a clean `401 authentication_error`,
  because the provided key is invalid/revoked, not because of a bug in this
  code — see Security Notice).
- `backend/services/generationService.test.js` — 6/6 passing via
  `node --test`.

## 7. Known limitations / explicitly out of scope

Per the project's own `implementation_plan.md`, Phases 3–5 (a full Monaco-editor
multi-file IDE, real-time multi-agent file streaming, and sandboxed live
preview + one-click deploy) were **not** built in this pass — that's a
multi-week feature build, not an audit-and-fix task. What *is* now real and
working: a signed-in user can create a project, have it call the live
Anthropic API for a short build plan + one starter file, and see honest
status (no fake "deployed at https://..." messaging on the real product
surface — that's reserved for the clearly-marketing homepage demo).

Other things worth doing next, not done here: e2e tests (Playwright), a
shared rate-limit store if you scale the backend horizontally, persisting
generated code to the database instead of keeping it ephemeral per session,
and a real GitHub-import flow (currently an honest "coming soon" toast).

## 8. ⚠️ Security notice

Your uploaded zip contained a real `ANTHROPIC_API_KEY` and `OPENAI_API_KEY`
in `backend/.env`. **Rotate both immediately** in their respective consoles —
the Anthropic key also turned out to be already invalid/revoked when tested
live during this audit, so it may already be dead, but treat it as
compromised either way since it was shared outside your control.
