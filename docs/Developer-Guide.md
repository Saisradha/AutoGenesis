# Developer Contribution Guide

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Troubleshooting](file:///c:/Mini-project_/AutoGenesis/docs/Troubleshooting.md)

---

Welcome to the **AutoGenesis Developer Guide**. This document provides guidelines, code standards, and workflows for engineers contributing to the AutoGenesis codebase.

---

## 1. Code Style & Naming Conventions

- **React Components**: Use PascalCase (e.g. `LiveWorkspace.tsx`, `MonacoEditorWrapper.tsx`). Store in `src/components/`.
- **API Routes**: Use lower-camelCase folder structure under `src/app/api/<feature>/route.ts`.
- **Backend Submodules**: Store in `backend/ai/` as modular CommonJS / ES modules (e.g. `planner.js`, `patcher.js`).
- **CSS / Styling**: Prefer utility-first TailwindCSS v4 classes over inline styles or raw CSS files.

---

## 2. Mandatory Git Workflow & Commit Rules

When contributing code changes to AutoGenesis:

1. **Atomic Commits**: Make a Git commit after every single completed logical task.
2. **Conventional Commit Standard**:
   ```
   feat(component): add new file explorer node
   fix(backend): correct prompt builder JSON schema
   docs: update API documentation
   ```
3. **Pre-Commit Verification**: Run `npm run lint` and `npm run test` before pushing to `main` or opening a PR.

---

## 3. Pull Request Checklist

Before submitting a Pull Request:
- [ ] Code follows project TypeScript strict mode guidelines.
- [ ] New components include error boundaries where applicable.
- [ ] Database migrations are added sequentially to `supabase/migrations/`.
- [ ] Documentation inside `/docs` is updated to reflect structural changes.
- [ ] Build passes cleanly without type errors (`npm run build`).

---

[Back to Top ➔](file:///c:/Mini-project_/AutoGenesis/docs/README.md)
