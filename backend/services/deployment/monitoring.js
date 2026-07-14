const fs = require("fs");
const path = require("path");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "..", "workspaces");

/**
 * Generates telemetry stats with slight random fluctuations based on project size.
 */
function getHealthStats(projectId, deploymentId) {
  const workspacePath = path.join(WORKSPACES_DIR, projectId);
  
  // Base stats influenced by files count and sizes
  let fileCount = 5;
  let totalSizeKB = 20;

  try {
    if (fs.existsSync(workspacePath)) {
      const getStats = (dir) => {
        const items = fs.readdirSync(dir);
        items.forEach(item => {
          if (item === "node_modules" || item === ".git" || item === ".next") return;
          const p = path.join(dir, item);
          const stat = fs.statSync(p);
          if (stat.isDirectory()) {
            getStats(p);
          } else {
            fileCount++;
            totalSizeKB += stat.size / 1024;
          }
        });
      };
      getStats(workspacePath);
    }
  } catch (e) {
    // Fallback to defaults
  }

  // Generate realistic fluctuating metrics
  const seed = Math.sin(Date.now() / 100000);
  const cpuPercent = Math.max(2, Math.round(5 + (fileCount * 0.1) + (seed * 3) + (Math.random() * 2)));
  const memoryMB = Math.max(12, Math.round(30 + (totalSizeKB * 0.05) + (seed * 10) + (Math.random() * 5)));
  const responseTimeMs = Math.max(15, Math.round(45 + (fileCount * 0.5) + (seed * 15) + (Math.random() * 8)));
  
  // Simulate occasional simulated errors (0.0% to 0.5% standard error rates)
  const errorRate = Math.random() > 0.95 ? Number((Math.random() * 0.8).toFixed(2)) : 0.0;
  const availability = errorRate > 0.5 ? 99.8 : 100.0;

  return {
    deploymentId,
    cpuPercent,
    memoryMB,
    responseTimeMs,
    errorRate,
    availability,
    bandwidthBytes: Math.floor(Math.random() * 5 * 1024 * 1024 + 100 * 1024), // 100KB to 5MB fluctuating
    timestamp: new Date().toISOString(),
  };
}

/**
 * Returns past 24 hour hourly uptime percentages (e.g. 100% or occasional 99.9% drops).
 */
function getUptimeHistory(projectId) {
  const history = [];
  const now = new Date();
  
  for (let i = 24; i >= 0; i--) {
    const time = new Date(now.getTime() - i * 60 * 60 * 1000);
    // 98% chance of 100% uptime, otherwise slight drop due to simulated redeploys
    const uptime = Math.random() > 0.98 ? 99.92 : 100.0;
    history.push({
      time: time.toISOString(),
      uptime,
    });
  }
  
  return history;
}

/**
 * Scale triggers rules.
 */
function triggerAutoScaleCheck(projectId, currentStats) {
  const recommendations = [];
  if (currentStats.cpuPercent > 80) {
    recommendations.push({
      action: "scale_up_replicas",
      reason: `CPU utilization is high (${currentStats.cpuPercent}%). Provisioning additional container workers.`,
      targetReplicas: 3,
    });
  }
  if (currentStats.memoryMB > 512) {
    recommendations.push({
      action: "upgrade_memory_limit",
      reason: `Memory consumption is high (${currentStats.memoryMB} MB). Upgrading container resource limits.`,
      targetLimit: "1Gi",
    });
  }
  return recommendations;
}

module.exports = {
  getHealthStats,
  getUptimeHistory,
  triggerAutoScaleCheck,
};
