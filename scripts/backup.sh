#!/usr/bin/env bash
# AutoGenesis System & Workspace Backup Script

set -e

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="backups/system_$TIMESTAMP"

echo "📦 Creating AutoGenesis System Backup: $BACKUP_DIR..."
mkdir -p "$BACKUP_DIR"

# 1. Backup Workspaces
if [ -d "backend/workspaces" ]; then
    echo "  -> Backing up workspaces..."
    cp -r backend/workspaces "$BACKUP_DIR/workspaces"
fi

# 2. Backup Documentation
if [ -d "docs" ]; then
    echo "  -> Backing up docs..."
    cp -r docs "$BACKUP_DIR/docs"
fi

# 3. Backup Configs
echo "  -> Backing up configurations..."
cp .env.example "$BACKUP_DIR/.env.example" 2>/dev/null || true
cp docker-compose.prod.yml "$BACKUP_DIR/docker-compose.prod.yml" 2>/dev/null || true

echo "✅ Backup Completed Successfully: $BACKUP_DIR"
