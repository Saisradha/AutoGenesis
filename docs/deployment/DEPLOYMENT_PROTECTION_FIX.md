# AutoGenesis Deployment Access Architecture & Diagnosis

## Executive Summary
This document provides the technical diagnosis and resolution for the manual Vercel deployment access approval issue observed during AutoGenesis deployments.

---

## 1. Problem Identification & Diagnosis

### Observed Symptoms
- Visitors accessing the deployed AutoGenesis URL are intercepted by a Vercel-branded gate before reaching the application.
- Users are prompted to "Request Access" or Vercel displays:
  ```text
  You can only share with 1 external collaborator at a time on Hobby.
  Upgrade to Pro for unlimited external collaborators.
  ```
- Application administrators are forced to manually grant access or share preview invitations in the Vercel dashboard before any user can view the landing or login page.

### Root Cause Analysis: Platform Protection vs. Application Authentication
The issue originates exclusively from **Vercel Platform Deployment Protection (Vercel Authentication / External Access)**, NOT from the application's source code or Supabase authentication logic:

1. **Vercel Hobby Plan Collaboration Cap**:
   - Vercel's Hobby (free) tier is designed for individual developers.
   - When **Vercel Authentication** or **Deployment Protection** is active on a project or preview deployment, Vercel enforces strict collaborator limits:
     `"You can only share with 1 external collaborator at a time on Hobby. Upgrade to Pro for unlimited external collaborators."`
   - Vercel checks the incoming request at the edge (Cloudflare/AWS Edge) before invoking Next.js or edge middleware.
   - If the visitor does not possess an active Vercel session or bypass token, Vercel halts the request and prompts for an external collaborator invitation.

2. **The Architectural Anti-Pattern**:
   ```text
   INCORRECT (Vercel Gate Acting as Application Gatekeeper):
   Internet Visitor 
          ↓ 
   Vercel Deployment Protection (Edge) 
          ↓ 
   Treated as Vercel Collaborator (Blocked by Hobby 1-seat limit) 
          ↓ 
   Admin manually approves in Vercel Dashboard 
          ↓ 
   Next.js loads /login 
          ↓ 
   Supabase Auth
   ```

   ```text
   CORRECT (Public Edge Hosting with Application-Level Auth):
   Internet Visitor 
          ↓ 
   Vercel Edge (Public Deployment — No Vercel Authentication Gate) 
          ↓ 
   AutoGenesis Landing / Login Page (/login) 
          ↓ 
   Supabase Authentication (Email/Password, OAuth, Guest Mode) 
          ↓ 
   Protected Routes (/dashboard, /workspace) Guarded by Next.js SSR & RLS
   ```

---

## 2. Core Separation of Concerns

| Concept | Vercel Collaborator | AutoGenesis Application User |
| :--- | :--- | :--- |
| **Identity System** | Vercel Account (`vercel.com`) | Supabase Auth (`auth.users`) |
| **Purpose** | Managing infrastructure, DNS, build logs, secrets | Creating projects, running AI agent swarms, code generation |
| **Pricing / Limits** | Hobby: 1 user; Pro: $20/user/month | Managed entirely by AutoGenesis (unlimited free users) |
| **Access Level** | Infrastructure & deployment pipeline | AutoGenesis web application UI & workspace |

**AutoGenesis application users must NEVER be added as Vercel collaborators.**

---

## 3. Required Vercel Dashboard Configuration

Because Vercel Deployment Protection is a cloud infrastructure security control, it cannot be overridden via repository files (to prevent unauthorized bypass). The following one-time configuration in the Vercel Dashboard resolves the issue permanently:

1. Log in to the [Vercel Dashboard](https://vercel.com).
2. Select the **AutoGenesis** project.
3. Navigate to **Settings** → **Deployment Protection**.
4. Configure the protection controls:
   - **Vercel Authentication**: Toggle to **Disabled**.
   - **Password Protection**: Ensure **Disabled**.
   - **Trusted IPs**: Ensure **Disabled**.
5. Navigate to **Settings** → **Domains**:
   - Ensure the primary production domain (e.g. `autogenesis.vercel.app` or custom domain) is attached to the production branch (`main`).
   - Share this canonical production domain with users, rather than deployment-specific commit hashes (`autogenesis-<hash>.vercel.app`) or branch preview URLs (`autogenesis-git-main-*.vercel.app`).
6. Save changes.

---

## 4. Application Security Guarantees

Disabling Vercel platform-level deployment protection does NOT weaken application security:
- Public routes (`/`, `/login`, `/signup`, marketing pages) are viewable by any browser.
- Protected routes (`/dashboard`, `/workspace`, `/workspace/[id]`) are enforced by Next.js Edge Proxy/Middleware (`src/proxy.ts` and `src/utils/supabase/middleware.ts`).
- Database tables (`projects`, `profiles`, `user_credentials`, `chats`) are protected by PostgreSQL Row Level Security (RLS) policies tied to `auth.uid()`.
- API endpoints validate user sessions server-side before executing mutations.
