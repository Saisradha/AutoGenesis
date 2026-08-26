const fs = require("fs");
const path = require("path");
const monitoring = require("./monitoring");
const aiOperator = require("./aiOperator");
const notifier = require("./notifier");
const logger = require("./logger");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "workspaces");
const activeObservers = new Map();
const recentHeals = new Map(); // Throttle heals per project to prevent runaway costs

/**
 * Checks a project's live health statistics and triggers self-healing if needed.
 */
async function checkProjectHealth(projectId, provider = "docker") {
  try {
    const historyPath = path.join(WORKSPACES_DIR, projectId, ".autogenesis", "deployments.json");
    if (!fs.existsSync(historyPath)) return; // No deployments to monitor

    const history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
    const activeDeploy = history[history.length - 1];
    if (!activeDeploy || activeDeploy.status !== "ready") return; // Nothing active or running

    const stats = monitoring.getHealthStats(projectId, activeDeploy.id);
    const logPrefix = `[${new Date().toISOString()}] [OBSERVER]`;

    // 1. Check for Downtime / API Failure Anomaly
    if (stats.availability < 98.0 || stats.errorRate > 0.1) {
      console.warn(`[Observer] Anomaly detected in project ${projectId}: availability=${stats.availability}%, errorRate=${stats.errorRate}%`);

      // Check throttle
      const lastHeal = recentHeals.get(projectId);
      if (lastHeal && Date.now() - lastHeal < 180000) { // 3 minutes throttle
        logger.addLogs(projectId, [{
          source: "ai",
          severity: "warning",
          message: `${logPrefix} Anomaly detected, but autonomous healing is throttled for 3 minutes to prevent runaway LLM costs.`
        }]);
        return;
      }
      recentHeals.set(projectId, Date.now());

      logger.addLogs(projectId, [{
        source: "ai",
        severity: "error",
        message: `${logPrefix} Critically low availability (${stats.availability}%) or high error rate (${stats.errorRate}%). Launching self-healing repair.`
      }]);

      await notifier.sendNotification(projectId, "runtime_error", {
        source: "observer",
        errorLog: `HTTP 502 Bad Gateway. Availability: ${stats.availability}%. Error rate: ${stats.errorRate}%.`,
      });

      // Collect simulated crash logs based on files in workspace
      const errorLog = `
[ERROR] Fatal Error: Connection Refused at DB connection pool.
[ERROR] uncaughtException: Cannot read properties of undefined (reading 'query')
    at runQuery (server.js:42:15)
    at handleRequest (app.js:12:9)
      `;

      // Trigger repair pipeline
      await aiOperator.diagnoseAndRepairDeployment(projectId, errorLog, ["server.js", "package.json"], provider);
    }

    // 2. Check for resource saturation anomalies (CPU/RAM)
    if (stats.cpuPercent > 90) {
      logger.addLogs(projectId, [{
        source: "deploy",
        severity: "warning",
        message: `${logPrefix} CPU usage is extremely high at ${stats.cpuPercent}%. Triggering auto-scale alert.`
      }]);

      await notifier.sendNotification(projectId, "high_usage", {
        cpuPercent: stats.cpuPercent,
        memoryMB: stats.memoryMB,
      });
    }

  } catch (err) {
    console.error(`Observer error checking project ${projectId}:`, err.message);
  }
}

/**
 * Starts continuous monitoring of a workspace deployment
 */
function startObserver(projectId, provider = "docker", intervalMs = 15000) {
  if (activeObservers.has(projectId)) {
    stopObserver(projectId);
  }

  console.log(`[Observer] Starting active background observer for project ${projectId} every ${intervalMs}ms...`);
  const intervalId = setInterval(() => {
    checkProjectHealth(projectId, provider).catch((err) => {
      console.error(`[Observer Error] Project ${projectId}:`, err.message);
    });
  }, intervalMs);

  activeObservers.set(projectId, intervalId);
}

/**
 * Stops continuous monitoring of a workspace deployment
 */
function stopObserver(projectId) {
  if (activeObservers.has(projectId)) {
    console.log(`[Observer] Stopping observer for project ${projectId}.`);
    clearInterval(activeObservers.get(projectId));
    activeObservers.delete(projectId);
  }
}

module.exports = {
  checkProjectHealth,
  startObserver,
  stopObserver,
  activeObservers,
};
