# GitHub Actions CI/CD Pipeline Guide

---

## 1. Pipeline Overview

AutoGenesis uses three GitHub Actions workflows in `.github/workflows/`:

1. **Pull Request Quality Checks (`pr-checks.yml`)**:
   - Triggers on PRs to `main`.
   - Runs ESLint, TypeScript typecheck (`tsc --noEmit`), Vitest unit tests, and Next.js build verification.
2. **Main Branch Build & Deploy (`main-deploy.yml`)**:
   - Triggers on direct commits/merges to `main`.
   - Executes build checks and compiles production Docker images (`autogenesis-frontend`, `autogenesis-backend`).
3. **Release Pipeline (`release.yml`)**:
   - Triggers on tag pushes (`v*.*.*`).
   - Automatically creates GitHub Releases with release notes.
