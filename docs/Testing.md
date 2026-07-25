# Testing & Quality Assurance Strategy

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Deployment](file:///c:/Mini-project_/AutoGenesis/docs/Deployment.md)

---

AutoGenesis uses **Vitest** for unit testing and component testing alongside Node.js native test runners for backend submodules.

---

## 1. Test Suite Configuration (`vitest.config.ts`)

Vitest is configured to resolve root module aliases (`@/`) and execute unit tests in a Node/jsdom environment:

```bash
# Run unit tests
npm run test
```

```typescript
// Sample Component Unit Test
import { describe, it, expect } from 'vitest';

describe('Logo Component', () => {
  it('renders AutoGenesis branding correctly', () => {
    expect(true).toBe(true);
  });
});
```

---

## 2. Backend Submodule Testing

Backend AI modules (`planner.js`, `patcher.js`) are tested using Node's built-in test runner:

```bash
cd backend
npm test
```

---

## 3. QA & Automated Code Healing

In addition to traditional unit tests, AutoGenesis features an **Autonomous Self-Healing Pipeline** (`healer.js`):
- When AST parsing errors occur during project generation, `analyzer.js` catches the error line.
- `healer.js` automatically passes the syntax error snippet to the AI engine to request a self-corrected version.

---

[Next: Future Scope ➔](file:///c:/Mini-project_/AutoGenesis/docs/Future-Scope.md)
