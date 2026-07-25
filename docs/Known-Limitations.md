# Known System Limitations

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Future Scope](file:///c:/Mini-project_/AutoGenesis/docs/Future-Scope.md)

---

This document transparently lists current architectural boundaries and empirical limitations within the AutoGenesis platform.

---

## Technical Limitations Inventory

| Category | Current Limitation | Workaround / Mitigation |
| :--- | :--- | :--- |
| **In-Browser Transpilation** | Sucrase transpiles React/JSX/TSX into ES modules, but cannot execute native C++ Node binaries or server-side npm packages | Use standard browser-compatible npm packages or fallback to REST backend mock APIs |
| **Free Model Rate Limits** | OpenRouter free models (`gemini-2.0-flash-exp:free`) enforce per-minute rate limits during heavy prompt bursts | Configure secondary API keys or set `AI_MODEL` to fallback model endpoints |
| **Browser Memory Bounds** | Large projects with 100+ files may increase Monaco Editor memory consumption in single browser tabs | Limit active open editor tabs to < 15 files simultaneously |
| **Local File System Sync** | Workspace files written to `backend/workspaces/` rely on local disk access in non-containerized local dev runs | Deploy backend as a containerized persistent volume service in cloud setups |

---

[Next: Troubleshooting ➔](file:///c:/Mini-project_/AutoGenesis/docs/Troubleshooting.md)
