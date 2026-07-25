# Folder Structure & Directory Map

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Tech Stack](file:///c:/Mini-project_/AutoGenesis/docs/Tech-Stack.md)

---

The AutoGenesis repository is organized as a monorepo-style structure split between the Next.js frontend (`src/`) and Express backend (`backend/`).

```
AutoGenesis/
├── docs/                        # Complete SaaS Documentation Suite
├── src/                         # Next.js 16 Frontend Root
│   ├── app/                     # App Router Routes & Pages
│   │   ├── (marketing)/         # Public landing page components & layout
│   │   ├── api/                 # Next.js API route handlers
│   │   │   ├── ai/              # AI proxy & streaming endpoints
│   │   │   ├── chat/            # Chat refactoring endpoints
│   │   │   ├── company/         # Enterprise metadata endpoints
│   │   │   ├── deployment/      # Deployment trigger endpoints
│   │   │   ├── generate/        # Project generation REST route
│   │   │   ├── git/             # Git repository sync API
│   │   │   ├── project/         # Project CRUD endpoints
│   │   │   ├── terminal/        # Terminal command execution route
│   │   │   └── workspace/       # Workspace file state endpoints
│   │   ├── auth/                # Auth callback & session routes
│   │   ├── dashboard/           # User dashboard page
│   │   ├── login/               # Login authentication view
│   │   ├── signup/              # Signup registration view
│   │   ├── workspace/           # Interactive live browser workspace page
│   │   ├── globals.css          # TailwindCSS v4 & global theme variables
│   │   └── layout.tsx           # Root layout component with HTML body & providers
│   ├── components/              # Shared React UI Components
│   │   ├── dashboard/           # Dashboard project cards & modals
│   │   ├── qa/                  # Quality assurance & testing panels
│   │   ├── workspace/           # Live Workspace sub-components
│   │   │   ├── AIChatSidebar.tsx
│   │   │   ├── DiffViewer.tsx
│   │   │   ├── FileExplorer.tsx
│   │   │   ├── LivePreview.tsx
│   │   │   ├── MonacoEditorWrapper.tsx
│   │   │   └── SettingsModal.tsx
│   │   ├── AppPreview.tsx       # Marketing interactive preview
│   │   ├── Architecture.tsx     # Marketing architecture section
│   │   ├── Features.tsx         # Marketing feature grid
│   │   ├── Hero.tsx             # Marketing Hero section
│   │   ├── HeroParticles.tsx    # Canvas background animation
│   │   ├── LiveWorkspace.tsx    # Main Live Workspace coordinator
│   │   └── NetworkBackground.tsx# Interactive background node network
│   ├── lib/                     # Client utilities & Supabase SDK client initialization
│   ├── proxy.ts                 # Dev server proxy handler
│   ├── types/                   # TypeScript interface definitions
│   └── utils/                   # Helper functions & state formatters
├── backend/                     # Express 5 Standalone Server Root
│   ├── ai/                      # AI Synthesis Engine Submodules
│   │   ├── analyzer.js          # Code AST dependency analyzer
│   │   ├── docEngine.js         # Automated doc compiler
│   │   ├── editor.js            # Code file generator
│   │   ├── healer.js            # Syntax auto-repairer
│   │   ├── memory.js            # Conversation memory state
│   │   ├── patcher.js           # Surgical code diff patcher
│   │   ├── planner.js           # Project blueprint planner
│   │   └── promptBuilder.js     # OpenRouter system prompt formatter
│   ├── memory/                  # Vector / long-term memory utilities
│   ├── middleware/              # Express auth & error middlewares
│   ├── services/                # Project storage & Git execution services
│   ├── workspaces/              # Active user project disk storage
│   ├── server.js                # Express + Socket.io main server entry point
│   ├── package.json             # Backend dependencies
│   └── .env.example             # Backend environment template
├── supabase/                    # Supabase Database Specs & Migrations
│   └── migrations/              # SQL migration files (0001 to 0011)
├── public/                      # Static branding assets & icons
├── AGENTS.md                    # Agent guidelines & rules
├── next.config.ts               # Next.js build configuration
├── package.json                 # Monorepo root dependencies & scripts
├── tsconfig.json                # Root TypeScript configuration
└── vitest.config.ts             # Vitest test framework configuration
```

---

[Next: Installation ➔](file:///c:/Mini-project_/AutoGenesis/docs/Installation.md)
