# AutoGenesis Production Deployment Guide

---

## 1. Overview

This guide provides end-to-end instructions for deploying **AutoGenesis** to production using multi-stage Docker containers, Nginx reverse proxying, Supabase PostgreSQL, and automated CI/CD pipelines.

---

## 2. Infrastructure Architecture

```mermaid
graph TD
    User[Internet Clients] --> Nginx[Nginx Reverse Proxy: Ports 80 / 443]
    
    Nginx -->|/ (Static & SSR)| NextJS[Frontend Container: Next.js 16 - Port 3000]
    Nginx -->|/api/ & /socket.io/| Express[Backend Container: Express 5 Socket.io - Port 5000]
    
    Express --> OpenRouter[OpenRouter AI Platform]
    NextJS --> Supabase[(Supabase PostgreSQL + SSR Auth)]
    Express --> Supabase
```

---

## 3. Quick Start One-Command Deployment

Run the automated deployment script from the project root:
```bash
./scripts/deploy.sh
```

This script automatically:
1. Pulls the latest commits from `origin/main`.
2. Runs unit and integration test suites.
3. Compiles production multi-stage Docker images (`docker-compose.prod.yml`).
4. Launches the container stack with health checks.
5. Executes `./scripts/healthcheck.sh` to confirm 200 OK statuses.

---

## 4. Manual Step-by-Step Deployment

### Step 1: Configure Environment Variables
Copy `.env.production.example` to `.env` in root and `backend/.env`:
```bash
cp .env.production.example .env
cp .env.production.example backend/.env
```

### Step 2: Build & Start Production Stack
```bash
docker-compose -f docker-compose.prod.yml up --build -d
```

### Step 3: Verify Running Services
```bash
docker-compose -f docker-compose.prod.yml ps
```

---

## 5. Rollback Instructions

If an issue is detected post-deployment, execute:
```bash
./scripts/rollback.sh HEAD~1
```
