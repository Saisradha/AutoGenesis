/**
 * Prometheus & OpenTelemetry Monitoring Service
 * Exposes real-time system, websocket, and AI generation metrics in Prometheus exposition format.
 */

const os = require('os');

// Internal Counters & Metrics
const metricsState = {
  httpRequestsTotal: 0,
  activeWebsockets: 0,
  aiGenerationsTotal: 0,
  aiGenerationFailuresTotal: 0,
  aiGenerationDurationSumMs: 0,
  tokensConsumedTotal: 0,
};

function recordHttpRequest() {
  metricsState.httpRequestsTotal++;
}

function setWebSocketCount(count) {
  metricsState.activeWebsockets = count;
}

function recordAiGeneration(durationMs, tokenCount = 0, isSuccess = true) {
  metricsState.aiGenerationsTotal++;
  metricsState.aiGenerationDurationSumMs += durationMs;
  metricsState.tokensConsumedTotal += tokenCount;
  if (!isSuccess) {
    metricsState.aiGenerationFailuresTotal++;
  }
}

function generatePrometheusMetrics() {
  const freeMem = os.freemem();
  const totalMem = os.totalmem();
  const cpuLoad = os.loadavg()[0] || 0;
  const uptime = Math.floor(process.uptime());

  const avgAiDurationMs = metricsState.aiGenerationsTotal > 0
    ? (metricsState.aiGenerationDurationSumMs / metricsState.aiGenerationsTotal).toFixed(2)
    : 0;

  return `# HELP autogenesis_process_uptime_seconds Total uptime of the Express backend in seconds.
# TYPE autogenesis_process_uptime_seconds gauge
autogenesis_process_uptime_seconds ${uptime}

# HELP autogenesis_memory_free_bytes Free system memory in bytes.
# TYPE autogenesis_memory_free_bytes gauge
autogenesis_memory_free_bytes ${freeMem}

# HELP autogenesis_memory_total_bytes Total system memory in bytes.
# TYPE autogenesis_memory_total_bytes gauge
autogenesis_memory_total_bytes ${totalMem}

# HELP autogenesis_cpu_load_1m 1-minute system CPU load average.
# TYPE autogenesis_cpu_load_1m gauge
autogenesis_cpu_load_1m ${cpuLoad.toFixed(2)}

# HELP autogenesis_http_requests_total Total HTTP REST requests handled.
# TYPE autogenesis_http_requests_total counter
autogenesis_http_requests_total ${metricsState.httpRequestsTotal}

# HELP autogenesis_active_websockets Current connected Socket.io websocket clients.
# TYPE autogenesis_active_websockets gauge
autogenesis_active_websockets ${metricsState.activeWebsockets}

# HELP autogenesis_ai_generations_total Total AI generation requests handled.
# TYPE autogenesis_ai_generations_total counter
autogenesis_ai_generations_total ${metricsState.aiGenerationsTotal}

# HELP autogenesis_ai_generation_failures_total Total failed AI generation requests.
# TYPE autogenesis_ai_generation_failures_total counter
autogenesis_ai_generation_failures_total ${metricsState.aiGenerationFailuresTotal}

# HELP autogenesis_ai_generation_avg_duration_ms Average AI generation duration in milliseconds.
# TYPE autogenesis_ai_generation_avg_duration_ms gauge
autogenesis_ai_generation_avg_duration_ms ${avgAiDurationMs}

# HELP autogenesis_ai_tokens_consumed_total Estimated AI tokens consumed.
# TYPE autogenesis_ai_tokens_consumed_total counter
autogenesis_ai_tokens_consumed_total ${metricsState.tokensConsumedTotal}
`;
}

module.exports = {
  recordHttpRequest,
  setWebSocketCount,
  recordAiGeneration,
  generatePrometheusMetrics,
};
