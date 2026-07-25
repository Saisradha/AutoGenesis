#!/usr/bin/env bash
# AutoGenesis System Health Check Script

set -e

BACKEND_URL="${BACKEND_URL:-http://localhost:5000}"
FRONTEND_URL="${FRONTEND_URL:-http://localhost:3000}"

echo "🔍 Running AutoGenesis Production Health Diagnostics..."

# 1. Backend Health Check
echo -n "  -> Checking Express Backend ($BACKEND_URL/api/company/status)... "
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BACKEND_URL/api/company/status" || echo "000")
if [ "$HTTP_STATUS" -eq 200 ]; then
    echo "✅ [200 OK]"
else
    echo "❌ [FAILED: HTTP $HTTP_STATUS]"
    exit 1
fi

# 2. Prometheus Metrics Check
echo -n "  -> Checking Prometheus Metrics Endpoint ($BACKEND_URL/metrics)... "
METRICS_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BACKEND_URL/metrics" || echo "000")
if [ "$METRICS_STATUS" -eq 200 ]; then
    echo "✅ [200 OK]"
else
    echo "❌ [FAILED: HTTP $METRICS_STATUS]"
    exit 1
fi

echo "🎉 All Production Health Checks Passed!"
