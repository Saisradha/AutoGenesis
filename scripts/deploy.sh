#!/usr/bin/env bash
# AutoGenesis One-Command Production Deployment Script

set -e

echo "🚀 Starting AutoGenesis Production Deployment..."

# 1. Pull Latest Main Branch
echo "  -> Pulling latest commits from GitHub origin/main..."
git pull origin main

# 2. Run Quality Audit & Tests
echo "  -> Executing quality checks..."
npm run lint
npm run test
cd backend && npm test && cd ..

# 3. Build Production Containers
echo "  -> Building production Docker images..."
docker-compose -f docker-compose.prod.yml build

# 4. Deploy Containers
echo "  -> Launching production stack..."
docker-compose -f docker-compose.prod.yml up -d

# 5. Run Health Check
echo "  -> Verifying deployment health..."
sleep 5
./scripts/healthcheck.sh

echo "🎉 Deployment Completed Successfully!"
