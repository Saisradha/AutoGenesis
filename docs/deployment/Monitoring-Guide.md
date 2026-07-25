# Monitoring & Observability Guide

---

## 1. Metrics Collector Engine

AutoGenesis exports system, WebSocket, and AI performance metrics at `/metrics` via `backend/services/metricsService.js`.

### Key Metrics Tracked
- `autogenesis_process_uptime_seconds`: Express server uptime.
- `autogenesis_active_websockets`: Active real-time Socket.io clients.
- `autogenesis_ai_generations_total`: Cumulative AI prompt generation requests.
- `autogenesis_ai_generation_avg_duration_ms`: Average AI response latency.
- `autogenesis_ai_tokens_consumed_total`: Cumulative AI token consumption.

---

## 2. Grafana Dashboard Integration

Grafana dashboards can import the pre-built specification located at `monitoring/grafana/dashboards/autogenesis-dashboard.json`.
