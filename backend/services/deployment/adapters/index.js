const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "workspaces");

/**
 * Helper to run local build/compilation check before deploying.
 */
function validateBuild(workspacePath) {
  const startTime = Date.now();
  try {
    if (fs.existsSync(path.join(workspacePath, "tsconfig.json"))) {
      execSync("npx tsc --noEmit", { cwd: workspacePath, stdio: "pipe" });
    } else if (fs.existsSync(path.join(workspacePath, "package.json"))) {
      execSync("npm run build", { cwd: workspacePath, stdio: "pipe" });
    }
    return { success: true, duration: Date.now() - startTime };
  } catch (err) {
    return {
      success: false,
      duration: Date.now() - startTime,
      error: err.stderr ? err.stderr.toString().trim() : err.message,
    };
  }
}

/**
 * Persists deployment record status updates to local deployments.json history
 */
function updateDeploymentStatus(projectId, deploymentId, status) {
  try {
    const historyPath = path.join(WORKSPACES_DIR, projectId, ".autogenesis", "deployments.json");
    if (fs.existsSync(historyPath)) {
      const history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
      const idx = history.findIndex(d => d.id === deploymentId);
      if (idx !== -1) {
        history[idx].status = status;
        fs.writeFileSync(historyPath, JSON.stringify(history, null, 2), "utf8");
        return true;
      }
    }
  } catch (e) {
    console.error("Failed to update deployment status in deployments.json:", e);
  }
  return false;
}

/**
 * Base mock adapter to handle Vercel, Railway, Render, Docker, Docker Compose, Kubernetes, AWS, Azure, Google Cloud.
 */
class BaseAdapter {
  constructor(name) {
    this.name = name;
  }

  async deploy(projectId, environment = "production", envVars = {}) {
    const workspacePath = path.join(WORKSPACES_DIR, projectId);
    const buildResult = validateBuild(workspacePath);
    
    if (!buildResult.success) {
      throw new Error(`Build compilation failed: ${buildResult.error}`);
    }

    const deployId = `dep-${Date.now().toString(36)}`;
    const suffix = {
      vercel: "vercel.app",
      railway: "railway.app",
      render: "onrender.com",
      docker: "local.docker",
      "docker-compose": "local.docker-compose",
      kubernetes: "local.k8s",
      aws: "amazonaws.com",
      azure: "azurewebsites.net",
      gcp: "run.app",
      netlify: "netlify.app",
      cloudflare: "pages.dev",
    }[this.name] || "local.net";

    const cleanProjectName = projectId.toLowerCase().replace(/[^a-z0-9]/g, "-");
    const url = environment === "production" 
      ? `https://${cleanProjectName}.${suffix}`
      : `https://${cleanProjectName}-${environment}-${deployId.substring(4)}.${suffix}`;

    // Read environment keys & domain configs to display in deploy phase
    const envManager = require("../envManager");
    const domainManager = require("../domainManager");
    const secrets = envManager.getSecretsList(projectId);
    const domains = domainManager.getDomains(projectId);

    // Save build/run logs
    const logger = require("../logger");
    const logPrefix = `[${new Date().toISOString()}]`;
    const logs = [
      `${logPrefix} [SYSTEM] Initializing deployment adapter for ${this.name} (${environment} environment)...`,
      `${logPrefix} [SYSTEM] Loaded ${secrets.length} environment secrets from envManager.`,
      `${logPrefix} [SYSTEM] Loaded ${domains.length} domain configurations.`,
      `${logPrefix} [BUILD] Checking TSConfig/Lint rules...`,
      `${logPrefix} [BUILD] Compiling production build target...`,
      `${logPrefix} [BUILD] Compilation succeeded in ${buildResult.duration}ms.`,
      `${logPrefix} [DEPLOY] Provisioning serverless functions/container instance...`,
      `${logPrefix} [DEPLOY] Mapping active domains...`,
      ...domains.map(d => `${logPrefix} [DEPLOY] Linked custom domain: ${d.domain} (verified: ${d.verified})`),
      `${logPrefix} [DEPLOY] Performing routing check for endpoint: ${url}`,
      `${logPrefix} [DEPLOY] Route configured successfully. Deployment is ready.`,
    ];

    if (logger && typeof logger.addLogs === "function") {
      logger.addLogs(projectId, logs.map(msg => ({
        source: "deploy",
        severity: "info",
        message: msg
      })));
    }

    return {
      id: deployId,
      url,
      provider: this.name,
      status: "ready",
      environment,
      buildTimeMs: buildResult.duration,
      bandwidthUsedBytes: Math.floor(Math.random() * 50 * 1024 * 1024), // 0-50MB mock bandwidth
      storageUsedBytes: Math.floor(Math.random() * 200 * 1024 * 1024), // 0-200MB mock storage
      region: "us-east-1",
      timestamp: new Date().toISOString(),
    };
  }

  async redeploy(projectId, deploymentId) {
    // Read previous environment/branch from history if available
    let environment = "production";
    try {
      const historyPath = path.join(WORKSPACES_DIR, projectId, ".autogenesis", "deployments.json");
      if (fs.existsSync(historyPath)) {
        const history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
        const record = history.find(h => h.id === deploymentId);
        if (record && record.environment) environment = record.environment;
      }
    } catch (e) {}

    return this.deploy(projectId, environment);
  }

  async stop(projectId, deploymentId) {
    updateDeploymentStatus(projectId, deploymentId, "stopped");
    const logger = require("../logger");
    if (logger && typeof logger.addLogs === "function") {
      logger.addLogs(projectId, [{
        source: "deploy",
        severity: "warning",
        message: `[${new Date().toISOString()}] [SYSTEM] Deployment ${deploymentId} stopped by operator.`
      }]);
    }
    return {
      id: deploymentId,
      provider: this.name,
      status: "stopped",
      timestamp: new Date().toISOString(),
    };
  }

  async restart(projectId, deploymentId) {
    updateDeploymentStatus(projectId, deploymentId, "ready");
    const logger = require("../logger");
    if (logger && typeof logger.addLogs === "function") {
      logger.addLogs(projectId, [{
        source: "deploy",
        severity: "info",
        message: `[${new Date().toISOString()}] [SYSTEM] Deployment ${deploymentId} restarted. Container uptime reset.`
      }]);
    }
    return {
      id: deploymentId,
      provider: this.name,
      status: "ready",
      timestamp: new Date().toISOString(),
    };
  }

  async destroy(projectId, deploymentId) {
    updateDeploymentStatus(projectId, deploymentId, "deleted");
    const logger = require("../logger");
    if (logger && typeof logger.addLogs === "function") {
      logger.addLogs(projectId, [{
        source: "deploy",
        severity: "warning",
        message: `[${new Date().toISOString()}] [SYSTEM] Deployment ${deploymentId} deleted. Releasing public endpoints.`
      }]);
    }
    return {
      id: deploymentId,
      provider: this.name,
      status: "deleted",
      timestamp: new Date().toISOString(),
    };
  }

  async status(projectId, deploymentId) {
    let status = "ready";
    try {
      const historyPath = path.join(WORKSPACES_DIR, projectId, ".autogenesis", "deployments.json");
      if (fs.existsSync(historyPath)) {
        const history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
        const record = history.find(h => h.id === deploymentId);
        if (record) status = record.status;
      }
    } catch (e) {}

    return {
      id: deploymentId,
      provider: this.name,
      status: status,
      uptimeSeconds: status === "ready" ? Math.floor(Math.random() * 3600 + 600) : 0,
    };
  }

  async logs(projectId, deploymentId) {
    // Read from centralized logs service if available, otherwise return standard deployment sequence
    const logger = require("../logger");
    if (logger && typeof logger.getLogs === "function") {
      const allLogs = logger.getLogs(projectId);
      if (allLogs && allLogs.length > 0) {
        return allLogs.map(l => l.message);
      }
    }

    return [
      `[${new Date().toISOString()}] [SYSTEM] Initializing container deployment adapter for ${this.name}...`,
      `[${new Date().toISOString()}] [BUILD] Installing dependencies...`,
      `[${new Date().toISOString()}] [BUILD] Compiling production build target...`,
      `[${new Date().toISOString()}] [BUILD] Bundle size: ${Math.floor(Math.random() * 200 + 50)} KB`,
      `[${new Date().toISOString()}] [DEPLOY] Uploading assets to edge router networks...`,
      `[${new Date().toISOString()}] [DEPLOY] Route configured successfully. Deployment is ready.`,
    ];
  }

  async rollback(projectId, deploymentId) {
    updateDeploymentStatus(projectId, deploymentId, "rolled_back");
    const logger = require("../logger");
    if (logger && typeof logger.addLogs === "function") {
      logger.addLogs(projectId, [{
        source: "deploy",
        severity: "info",
        message: `[${new Date().toISOString()}] [SYSTEM] Rolled back workspace container deployment targeting snapshot ID ${deploymentId}.`
      }]);
    }
    return {
      id: deploymentId,
      provider: this.name,
      status: "rolled_back",
      timestamp: new Date().toISOString(),
    };
  }
}

// Instantiate adapters mapping
const adapters = {
  vercel: new BaseAdapter("vercel"),
  railway: new BaseAdapter("railway"),
  render: new BaseAdapter("render"),
  docker: new BaseAdapter("docker"),
  "docker-compose": new BaseAdapter("docker-compose"),
  kubernetes: new BaseAdapter("kubernetes"),
  aws: new BaseAdapter("aws"),
  azure: new BaseAdapter("azure"),
  gcp: new BaseAdapter("gcp"),
  netlify: new BaseAdapter("netlify"),
  cloudflare: new BaseAdapter("cloudflare"),
};

function getAdapter(provider) {
  const clean = provider.toLowerCase();
  if (adapters[clean]) {
    return adapters[clean];
  }
  throw new Error(`Unsupported deployment provider: ${provider}`);
}

module.exports = {
  getAdapter,
  adapters,
  BaseAdapter,
};

