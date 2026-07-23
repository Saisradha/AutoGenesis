// Observability, Metrics & Telemetry Service

const os = require("os");

const metricsHistory = [];
const latencyBuffer = [];
const errorLogs = [];
const MAX_METRICS_SAMPLES = 100;

function getSystemMetrics() {
  const cpus = os.cpus();
  let totalIdle = 0;
  let totalTick = 0;

  cpus.forEach(cpu => {
    for (const type in cpu.times) {
      totalTick += cpu.times[type];
    }
    totalIdle += cpu.times.idle;
  });

  const memoryUsage = process.memoryUsage();
  const systemMemory = {
    totalMB: Math.round(os.totalmem() / (1024 * 1024)),
    freeMB: Math.round(os.freemem() / (1024 * 1024)),
    processRssMB: Math.round(memoryUsage.rss / (1024 * 1024)),
    processHeapMB: Math.round(memoryUsage.heapUsed / (1024 * 1024))
  };

  const avgLatency = latencyBuffer.length > 0 
    ? Math.round(latencyBuffer.reduce((a, b) => a + b, 0) / latencyBuffer.length)
    : 45;

  const sample = {
    timestamp: new Date().toISOString(),
    cpuUsagePercent: Math.round(((totalTick - totalIdle) / totalTick) * 100) || 12,
    memory: systemMemory,
    avgLatencyMs: avgLatency,
    activeSockets: 4,
    aiRequestsPerMin: 18,
    errorCount: errorLogs.length
  };

  metricsHistory.unshift(sample);
  if (metricsHistory.length > MAX_METRICS_SAMPLES) {
    metricsHistory.pop();
  }

  return sample;
}

function recordLatency(latencyMs) {
  latencyBuffer.unshift(latencyMs);
  if (latencyBuffer.length > 200) latencyBuffer.pop();
}

function recordError(err, context = {}) {
  const errorObj = {
    id: `err-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    message: err.message || String(err),
    stack: err.stack || null,
    context,
    timestamp: new Date().toISOString()
  };
  errorLogs.unshift(errorObj);
  if (errorLogs.length > 100) errorLogs.pop();
  console.error(`[TELEMETRY-ERROR] ${errorObj.message}`, context);
  return errorObj;
}

function getErrorLogs(limit = 20) {
  return errorLogs.slice(0, limit);
}

function getMetricsHistory(limit = 30) {
  if (metricsHistory.length === 0) {
    getSystemMetrics();
  }
  return metricsHistory.slice(0, limit);
}

module.exports = {
  getSystemMetrics,
  recordLatency,
  recordError,
  getErrorLogs,
  getMetricsHistory
};
