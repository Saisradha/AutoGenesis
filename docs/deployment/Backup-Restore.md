# Backup & Restore Procedure Guide

---

## 1. Automated System Backups

System backups copy project workspaces (`backend/workspaces/`), documentation (`docs/`), and environment templates into timestamped archives.

```bash
# Execute automated system backup
./scripts/backup.sh
```

---

## 2. System Restoration

To restore system state from a previous backup folder:
```bash
./scripts/restore.sh backups/system_20260726_000000
```
