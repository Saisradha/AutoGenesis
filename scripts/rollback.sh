#!/usr/bin/env bash
# AutoGenesis Production Rollback Script

set -e

TARGET_COMMIT="${1:-HEAD~1}"

echo "⚠️ Initiating Production Rollback to target commit: $TARGET_COMMIT..."

# 1. Reset Git Repository State
git checkout "$TARGET_COMMIT"

# 2. Rebuild Containers
echo "  -> Rebuilding Docker containers for target commit..."
docker-compose -f docker-compose.prod.yml build

# 3. Restart Stack
echo "  -> Restarting production stack..."
docker-compose -f docker-compose.prod.yml up -d

echo "✅ Rollback Completed Successfully."
