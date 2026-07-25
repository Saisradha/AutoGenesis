#!/usr/bin/env bash
# AutoGenesis System & Workspace Restore Script

set -e

BACKUP_PATH="$1"

if [ -z "$BACKUP_PATH" ]; then
    echo "❌ Error: Please specify the backup directory path."
    echo "Usage: ./scripts/restore.sh backups/system_20260726_000000"
    exit 1
fi

if [ ! -d "$BACKUP_PATH" ]; then
    echo "❌ Error: Backup directory '$BACKUP_PATH' does not exist."
    exit 1
fi

echo "🔄 Restoring AutoGenesis System from: $BACKUP_PATH..."

if [ -d "$BACKUP_PATH/workspaces" ]; then
    echo "  -> Restoring workspaces..."
    mkdir -p backend/workspaces
    cp -r "$BACKUP_PATH/workspaces/"* backend/workspaces/
fi

if [ -d "$BACKUP_PATH/docs" ]; then
    echo "  -> Restoring docs..."
    cp -r "$BACKUP_PATH/docs/"* docs/
fi

echo "✅ System Restoration Completed Successfully."
