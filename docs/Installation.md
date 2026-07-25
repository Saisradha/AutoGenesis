# Installation Guide

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Folder Structure](file:///c:/Mini-project_/AutoGenesis/docs/Folder-Structure.md)

---

## Prerequisites

Before installing and running AutoGenesis locally, ensure your environment meets the following requirements:

- **Node.js**: Version `>= 20.0.0` (Recommended: Node `v20.x` or `v22.x`)
- **Package Manager**: `npm` (v10+ included with Node)
- **Git**: Installed and accessible in terminal PATH
- **OpenRouter Account**: Free key from [openrouter.ai](https://openrouter.ai)
- **Supabase Account**: Project URL & Anon Key from [supabase.com](https://supabase.com)

---

## Installation Steps

### Step 1: Clone the Repository
```bash
git clone https://github.com/Saisradha/AutoGenesis.git
cd AutoGenesis
```

### Step 2: Install Monorepo Root Dependencies
```bash
npm install
```

### Step 3: Install Backend Dependencies
```bash
cd backend
npm install
cd ..
```

---

## Environment Setup

### 1. Root Frontend Environment (`.env.local`)
Create `.env.local` in the root directory:
```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

### 2. Backend Environment (`backend/.env`)
Create `.env` in the `backend/` directory:
```env
PORT=5000
OPENROUTER_API_KEY=<your_openrouter_api_key>
AI_MODEL=google/gemini-2.0-flash-exp:free
FRONTEND_ORIGIN=http://localhost:3000
APP_URL=http://localhost:3000
```

---

## Running the Application

### Development Mode (Concurrent Execution)
Run both Next.js frontend (`port 3000`) and Express backend (`port 5000`) with a single command:
```bash
npm run dev
```

### Production Build & Launch
To verify production compilation:
```bash
# 1. Build Next.js bundle
npm run build

# 2. Start Next.js production server
npm run start

# 3. In a separate terminal, start Express backend
cd backend && npm start
```

---

[Next: Environment Variables ➔](file:///c:/Mini-project_/AutoGenesis/docs/Environment.md)
