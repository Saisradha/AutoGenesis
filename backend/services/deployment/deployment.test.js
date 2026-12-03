const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "workspaces");
const testProjectId = "test-project-99";
const testWorkspacePath = path.join(WORKSPACES_DIR, testProjectId);

// Helper to set up test workspace files
function setupTestWorkspace() {
  if (!fs.existsSync(testWorkspacePath)) {
    fs.mkdirSync(testWorkspacePath, { recursive: true });
  }
  fs.writeFileSync(path.join(testWorkspacePath, "package.json"), JSON.stringify({
    name: "test-project-99",
    version: "1.0.0",
    scripts: {
      lint: "echo 'lint passed'",
      test: "echo 'test passed'",
      build: "echo 'build passed'"
    }
  }, null, 2));
}

// Helper to clean up test workspace
function teardownTestWorkspace() {
  if (fs.existsSync(testWorkspacePath)) {
    fs.rmSync(testWorkspacePath, { recursive: true, force: true });
  }
}

test.before(() => {
  setupTestWorkspace();
});

test.after(() => {
  teardownTestWorkspace();
});

test("Deployment Engine - Adapter mapping and deploy", async () => {
  const { getAdapter } = require("./adapters");
  const adapter = getAdapter("docker");
  
  assert.equal(adapter.name, "docker");
  
  const result = await adapter.deploy(testProjectId, "production");
  assert.ok(result.id.startsWith("dep-"));
  assert.equal(result.provider, "docker");
  assert.equal(result.status, "ready");
  assert.equal(result.environment, "production");
  assert.ok(result.url.includes("test-project-99") || result.cloudTargetUrl.includes("test-project-99.local.docker"));
});

test("Vercel cloud operations require the authenticated workspace route", () => {
  const { getAdapter } = require("./adapters");
  assert.throws(() => getAdapter("vercel"), /workspace Deploy panel/);
});

test("Deployment Engine - Stop, Restart, and Destroy", async () => {
  const { getAdapter } = require("./adapters");
  const adapter = getAdapter("docker");
  
  // Set up deployments.json mock data
  const autogenesisDir = path.join(testWorkspacePath, ".autogenesis");
  if (!fs.existsSync(autogenesisDir)) {
    fs.mkdirSync(autogenesisDir, { recursive: true });
  }
  const deployId = "dep-test-123";
  fs.writeFileSync(path.join(autogenesisDir, "deployments.json"), JSON.stringify([
    { id: deployId, provider: "docker", status: "ready" }
  ], null, 2));

  const stopResult = await adapter.stop(testProjectId, deployId);
  assert.equal(stopResult.status, "stopped");

  const restartResult = await adapter.restart(testProjectId, deployId);
  assert.equal(restartResult.status, "ready");

  const deleteResult = await adapter.destroy(testProjectId, deployId);
  assert.equal(deleteResult.status, "deleted");
});

test("Logs System - Write and query with search/severity filters", () => {
  const logger = require("./logger");
  
  logger.clearLogs(testProjectId);
  
  const logsToInsert = [
    { source: "frontend", severity: "info", message: "Starting dev server" },
    { source: "backend", severity: "error", message: "Database connection failed" },
    { source: "ai", severity: "warning", message: "Refactoring obsolete properties" }
  ];

  logger.addLogs(testProjectId, logsToInsert);

  const allLogs = logger.getLogs(testProjectId);
  assert.ok(allLogs.length >= 3);

  // Filter by severity
  const errorLogs = logger.getLogs(testProjectId, { severity: "error" });
  assert.equal(errorLogs.length, 1);
  assert.ok(errorLogs[0].message.includes("Database connection failed"));

  // Filter by search text
  const aiSearchLogs = logger.getLogs(testProjectId, { search: "refactoring" });
  assert.equal(aiSearchLogs.length, 1);
  assert.ok(aiSearchLogs[0].message.includes("Refactoring obsolete properties"));
});

test("Notifier - Web, Slack, and Discord mock alerts configurations", async () => {
  const notifier = require("./notifier");
  
  const initialConfig = notifier.loadConfig(testProjectId);
  assert.equal(initialConfig.discordWebhookUrl, "");

  const newConfig = {
    discordWebhookUrl: "https://discord.com/api/webhooks/test-1",
    slackWebhookUrl: "https://hooks.slack.com/services/test-2",
    emailTo: "admin@test.com",
    channels: { email: true, discord: true, slack: true, web: true }
  };

  notifier.saveConfig(testProjectId, newConfig);
  const loaded = notifier.loadConfig(testProjectId);
  assert.equal(loaded.discordWebhookUrl, "https://discord.com/api/webhooks/test-1");

  const notifyResult = await notifier.sendNotification(testProjectId, "deployment_success", {
    deploymentId: "dep-mock-99",
    url: "https://live-test.vercel.app"
  });
  assert.ok(notifyResult);

  const notificationsList = notifier.loadNotifications(testProjectId);
  assert.ok(notificationsList.length > 0);
  assert.equal(notificationsList[notificationsList.length - 1].type, "deployment_success");
});

test("Cost Estimator - Structural file audit and trend estimations", () => {
  const costEstimator = require("./costEstimator");
  
  const estims = costEstimator.estimateHostingCosts(testProjectId);
  assert.equal(estims.projectId, testProjectId);
  assert.ok(estims.monthlyTotal >= 0);
  assert.ok(estims.yearlyTotal >= 0);
  assert.ok(estims.history.length > 0);
  assert.ok(Array.isArray(estims.recommendations));
});

test("AI Self-Healing Operator - Pipeline mock analysis and patches", async () => {
  const aiOperator = require("./aiOperator");
  const monitoring = require("./monitoring");
  
  const originalKey = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "mock-openrouter-key";

  const originalGetHealthStats = monitoring.getHealthStats;
  monitoring.getHealthStats = () => ({
    availability: 100.0,
    errorRate: 0.0,
    cpuPercent: 15,
    memoryMB: 52,
    responseTimeMs: 20,
    activeUsers: 8,
    requestsPerSecond: 3.2,
    bandwidthBytes: 24500,
    database: { querySpeedMs: 3, connections: 10, cacheHitRate: 99.8, slowQueries: 0 }
  });

  // Set up a mock fetch globally to return a simulated OpenRouter repair patch payload
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    if (url.includes("openrouter.ai")) {
      return {
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                explanation: "Fix database connect error by setting pool parameters",
                files: [{
                  path: "server.js",
                  content: "console.log('Fixed DB parameters pool');"
                }]
              })
            }
          }]
        })
      };
    }
    return originalFetch(url, options);
  };

  try {
    const errorLog = "Fatal Error: Connection Refused at DB connection pool";
    const repairResult = await aiOperator.diagnoseAndRepairDeployment(testProjectId, errorLog, ["server.js"], "docker");
    
    assert.ok(repairResult.success);
    assert.equal(repairResult.diagnosis, "Fix database connect error by setting pool parameters");
    assert.ok(repairResult.patchesApplied.includes("server.js"));
  } finally {
    // Restore fetch, key, and health stats
    global.fetch = originalFetch;
    process.env.OPENROUTER_API_KEY = originalKey;
    monitoring.getHealthStats = originalGetHealthStats;
  }
});
