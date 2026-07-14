const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "..", "workspaces");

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
 * Base mock adapter to handle Vercel, Netlify, Cloudflare, Render, Railway, Docker, Kubernetes.
 */
class BaseAdapter {
  constructor(name) {
    this.name = name;
  }

  async deploy(projectId, envVars = {}) {
    const workspacePath = path.join(WORKSPACES_DIR, projectId);
    const buildResult = validateBuild(workspacePath);
    
    if (!buildResult.success) {
      throw new Error(`Build compilation failed: ${buildResult.error}`);
    }

    const deployId = `dep-${Date.now().toString(36)}`;
    const suffix = {
      vercel: "vercel.app",
      netlify: "netlify.app",
      cloudflare: "pages.dev",
      render: "onrender.com",
      railway: "railway.app",
      docker: "local.docker",
      kubernetes: "local.k8s",
    }[this.name] || "local.net";

    const cleanProjectName = projectId.toLowerCase().replace(/[^a-z0-9]/g, "-");
    const url = `https://${cleanProjectName}.${suffix}`;

    return {
      id: deployId,
      url,
      provider: this.name,
      status: "ready",
      buildTimeMs: buildResult.duration,
      bandwidthUsedBytes: Math.floor(Math.random() * 50 * 1024 * 1024), // 0-50MB mock bandwidth
      storageUsedBytes: Math.floor(Math.random() * 200 * 1024 * 1024), // 0-200MB mock storage
      region: "us-east-1",
      timestamp: new Date().toISOString(),
    };
  }

  async redeploy(projectId, deploymentId) {
    return this.deploy(projectId);
  }

  async destroy(projectId, deploymentId) {
    return {
      id: deploymentId,
      provider: this.name,
      status: "destroyed",
      timestamp: new Date().toISOString(),
    };
  }

  async status(projectId, deploymentId) {
    return {
      id: deploymentId,
      provider: this.name,
      status: "ready",
      uptimeSeconds: Math.floor(Math.random() * 3600),
    };
  }

  async logs(projectId, deploymentId) {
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
  netlify: new BaseAdapter("netlify"),
  cloudflare: new BaseAdapter("cloudflare"),
  render: new BaseAdapter("render"),
  railway: new BaseAdapter("railway"),
  docker: new BaseAdapter("docker"),
  kubernetes: new BaseAdapter("kubernetes"),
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
};
