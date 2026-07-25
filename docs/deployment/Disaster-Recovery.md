# Disaster Recovery & Incident Response Plan

---

## 1. Incident Severity Matrix

| Level | Impact | Action Required |
| :--- | :--- | :--- |
| **SEV-1 (Critical)** | Entire platform down / Database unreachable | Execute immediate rollback `./scripts/rollback.sh` or restore from backup `./scripts/restore.sh`. |
| **SEV-2 (Major)** | AI generation engine degraded or rate limited | Switch `AI_MODEL` fallback model or restart backend process. |
| **SEV-3 (Minor)** | Non-critical UI glitch or static asset caching issue | Deploy fix via standard GitHub PR flow. |

---

## 2. Disaster Recovery Protocol

1. **Step 1**: Check diagnostic logs (`docker-compose -f docker-compose.prod.yml logs`).
2. **Step 2**: If code regression occurred, execute `./scripts/rollback.sh HEAD~1`.
3. **Step 3**: If data corruption occurred, restore workspace and docs via `./scripts/restore.sh <backup_path>`.
