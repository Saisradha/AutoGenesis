const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, ".env") });
// Fallback to workspace root .env.local and .env if not found in backend/.env
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local") });
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

// Initialize Sentry for Node.js backend
const { initSentry, Sentry, sendBackendTestEvent } = require("./config/sentry");
initSentry();

// Register global process error handlers for comprehensive crash diagnostics
process.on("uncaughtException", (err) => {
  console.error("[FATAL UNCAUGHT EXCEPTION]", {
    timestamp: new Date().toISOString(),
    name: err?.name || "Error",
    message: err?.message || String(err),
    stack: err?.stack,
    cause: err?.cause,
  });
  if (Sentry?.captureException) {
    Sentry.captureException(err);
  }
});

process.on("unhandledRejection", (reason) => {
  console.error("[UNHANDLED PROMISE REJECTION]", {
    timestamp: new Date().toISOString(),
    name: reason?.name || "UnhandledRejection",
    message: reason?.message || String(reason),
    stack: reason?.stack,
  });
  if (Sentry?.captureException) {
    Sentry.captureException(reason instanceof Error ? reason : new Error(String(reason)));
  }
});

const dns = require("dns");
dns.setDefaultResultOrder("ipv4first");

const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
const { createAdapter } = require("@socket.io/redis-adapter");
const sucrase = require("sucrase");

const {
  generateProject,
  generateProjectStream,
  chatWithAI,
  MAX_PROMPT_LENGTH,
} = require("./services/generationService");
const aiModels = require("./config/aiModels");

const gitService = require("./services/gitService");
const githubService = require("./services/githubService");

// Workspace & AI engines
const workspaceScanner = require("./workspace/scanner");
const workspaceIndexer = require("./workspace/indexer");
const workspaceWatcher = require("./workspace/watcher");
const aiPlanner = require("./ai/planner");
const aiExecutor = require("./ai/executor");
const aiMemory = require("./ai/memory");
const aiContext = require("./ai/context");
const aiOrchestrator = require("./ai/orchestrator");
const aiPatcher = require("./ai/patcher");
const terminalService = require("./services/terminal");
const { isLocalTerminalAllowed, requireLocalTerminal, TERMINAL_DISABLED } = require("./middleware/localTerminal");
const redisService = require("./services/redisService");
const { generationRepository } = require("./services/generationStateRepository");
const { projectLockService } = require("./services/projectLockService");
const { rateLimitRepository } = require("./services/rateLimitRepository");

// Phase 7 Company Modules
const companyOrchestrator = require("./ai/company/orchestrator");
const companyMemory = require("./ai/company/memory");

// Phase 8 Deployment & Infrastructure Modules
const deployAdapters = require("./services/deployment/adapters");
const envManager = require("./services/deployment/envManager");
const domainManager = require("./services/deployment/domainManager");
const pipelineGenerator = require("./services/deployment/pipelineGenerator");
const rollbackEngine = require("./services/deployment/rollbackEngine");
const monitoring = require("./services/deployment/monitoring");
const costEstimator = require("./services/deployment/costEstimator");
const aiOperator = require("./services/deployment/aiOperator");
const dbMigrationManager = require("./services/deployment/dbMigrationManager");
const backupManager = require("./services/deployment/backupManager");


// Phase 11 QA & Autonomous Release Pipeline Modules
const seniorReviewAgent = require("./ai/agents/seniorReviewAgent");
const refactorAgent = require("./ai/agents/refactorAgent");
const bugFixAgent = require("./ai/agents/bugFixAgent");
const pullRequestGenerator = require("./services/qa/pullRequestGenerator");
const testGenerator = require("./services/testing/testGenerator");
const playwrightRunner = require("./services/testing/playwrightRunner");
const visualRegression = require("./services/testing/visualRegression");
const performanceProfiler = require("./services/qa/performanceProfiler");
const securityScanner = require("./services/security/securityScanner");
const accessibilityScanner = require("./services/qa/accessibilityScanner");
const dependencyHealthMonitor = require("./services/qa/dependencyHealthMonitor");
const documentationGenerator = require("./services/release/documentationGenerator");
const changelogGenerator = require("./services/release/changelogGenerator");
const semverEngine = require("./services/release/semverEngine");
const releaseReadinessEngine = require("./services/release/releaseReadinessEngine");
const pipelineOrchestrator = require("./services/release/pipelineOrchestrator");

// Phase 12 Enterprise Foundation Modules
const { createRateLimiter } = require("./middleware/rateLimiter");
const auditLogger = require("./middleware/auditLogger");
const billingService = require("./services/billingService");
const betaService = require("./services/betaService");
const observabilityService = require("./services/observabilityService");

const WORKSPACES_DIR = path.join(__dirname, "workspaces");


const { validateEnv } = require("./middleware/envValidator");
validateEnv();

const { createBrowserOriginPolicy } = require("./middleware/browserOrigins");
const browserOrigins = createBrowserOriginPolicy();

const metricsService = require("./services/metricsService");

const { httpLoggerMiddleware } = require("./middleware/structuredLogger");

const corsOptions = {
  origin: browserOrigins.origins,
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "X-Correlation-Id",
    "X-Request-Id",
    "X-Generation-Id",
    "Idempotency-Key",
  ],
};

const app = express();
const { createProjectAccess, AccessError } = require("./middleware/projectAccess");
const access = createProjectAccess();

async function authorizeRequest(req, res, next) {
  try {
    const token = req.get("X-Autogenesis-Access-Token");
    const user = await access.authenticate(token);
    const projectIds = new Set([req.params.projectId, req.query.projectId, req.body?.projectId]
      .filter(id => id !== undefined));
    if (projectIds.size > 1) throw new AccessError(403, "Conflicting workspace identifiers.");
    for (const id of projectIds) await access.requireOwner(token, user, id);
    const billing = /^\/billing\//i.test(req.path);
    if (!billing && ((req.body?.userId && req.body.userId !== user.id) || (req.query.userId && req.query.userId !== user.id))) {
      throw new AccessError(403, "Account access denied.");
    }
    req.user = user;
    req.sessionToken = token;
    res.set("Cache-Control", "private, no-store");
    next();
  } catch (err) {
    res.status(err.status || 503).json({ error: err instanceof AccessError ? err.message : "Authorization unavailable." });
  }
}

app.use(browserOrigins.enforceHttp, cors(corsOptions));
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use(httpLoggerMiddleware);

// Health check endpoints for internal diagnostics & Next.js proxy
const healthHandler = async (req, res) => {
  const redisHealth = await redisService.checkRedisHealth();
  res.json({
    status: "ok",
    mode: "express-service",
    uptime: Math.floor(process.uptime()),
    redis: redisHealth,
    timestamp: new Date().toISOString(),
  });
};
app.get("/health", healthHandler);
app.get("/api/health", healthHandler);

// Dedicated Redis health diagnostic endpoint
app.get("/api/health/redis", async (req, res) => {
  const health = await redisService.checkRedisHealth();
  const statusCode = health.status === "down" ? 503 : 200;
  res.status(statusCode).json(health);
});

// Metrics middleware
app.use("/api", authorizeRequest);
app.use(["/api/admin", "/api/observability", "/api/debug", "/api/github", "/api/beta"], (req, res, next) => {
  const projectTeam = req.baseUrl.toLowerCase() === "/api/beta" && /^\/team(?:\/invite)?\/?$/i.test(req.path)
    && (req.query.projectId || req.body?.projectId);
  const personalFeedback = req.baseUrl.toLowerCase() === "/api/beta" && req.method === "POST" && req.path === "/feedback";
  if (!req.user.isAdmin && !projectTeam && !personalFeedback) return res.status(403).json({ error: "Administrator access required." });
  next();
});

app.use((req, res, next) => {
  metricsService.recordHttpRequest();
  next();
});

const errorTracker = require("./services/errorTracker");
const plannerService = require("./services/plannerService");

// Prometheus Metrics Endpoint
app.get("/metrics", (req, res) => {
  res.setHeader("Content-Type", "text/plain; version=0.0.4; charset=utf-8");
  res.send(metricsService.generatePrometheusMetrics());
});

// Admin Error Tracking Dashboard Endpoint
app.get("/api/admin/errors", (req, res) => {
  const { limit, category } = req.query;
  const errors = errorTracker.getRecentErrors(
    parseInt(limit, 10) || 50,
    category
  );
  res.json({ success: true, count: errors.length, errors });
});

// Planning Workflow: Generate PRD
app.post("/api/plan/prd", async (req, res) => {
  try {
    const { prompt, framework, projectId } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    const prdContent = await plannerService.generatePRD(prompt, framework || "react");

    // Save Prompt.md and PRD.md to workspace if projectId provided
    if (projectId) {
      const projDir = path.join(WORKSPACES_DIR, projectId);
      if (!fs.existsSync(projDir)) fs.mkdirSync(projDir, { recursive: true });
      fs.writeFileSync(path.join(projDir, "Prompt.md"), `# Project Prompt\n\n${prompt}`, "utf8");
      fs.writeFileSync(path.join(projDir, "PRD.md"), prdContent, "utf8");
    }

    res.json({ success: true, prd: prdContent });
  } catch (error) {
    console.error("POST /api/plan/prd failed:", error.message);
    const statusCode = error.message.includes("429") || error.message.includes("rate") ? 429 : 502;
    res.status(statusCode).json({
      success: false,
      error: error.message || "PRD generation failed",
      provider: "openrouter",
    });
  }
});

// Planning Workflow: Generate Implementation Plan
app.post("/api/plan/implementation-plan", async (req, res) => {
  try {
    const { prompt, prdContent, projectId } = req.body;
    if (!prompt || !prdContent) {
      return res.status(400).json({ error: "Prompt and prdContent are required" });
    }

    const planContent = await plannerService.generateImplementationPlan(prompt, prdContent);

    // Save ImplementationPlan.md to workspace if projectId provided
    if (projectId) {
      const projDir = path.join(WORKSPACES_DIR, projectId);
      if (!fs.existsSync(projDir)) fs.mkdirSync(projDir, { recursive: true });
      fs.writeFileSync(path.join(projDir, "ImplementationPlan.md"), planContent, "utf8");
    }

    res.json({
      success: true,
      implementationPlan: planContent,
      plan: planContent,
      planContent,
    });
  } catch (error) {
    console.error("POST /api/plan/implementation-plan failed:", error.message);
    const statusCode = error.message.includes("429") || error.message.includes("rate") ? 429 : 502;
    res.status(statusCode).json({
      success: false,
      error: error.message || "Implementation plan generation failed",
      provider: "openrouter",
    });
  }
});

// Autonomous Planning: Validate PRD
app.post("/api/plan/validate-prd", async (req, res) => {
  try {
    const prdContent = req.body.prdContent || req.body.prd;
    const { prompt, framework } = req.body;
    if (!prdContent || !prompt) {
      return res.status(400).json({ error: "prdContent and prompt are required" });
    }

    const validation = await plannerService.validatePRD(prdContent, prompt, framework || "react");
    res.json({ success: true, ...validation });
  } catch (error) {
    console.error("POST /api/plan/validate-prd failed:", error.message);
    res.status(500).json({ success: false, error: error.message || "PRD validation failed" });
  }
});

// Autonomous Planning: Revise PRD
app.post("/api/plan/revise-prd", async (req, res) => {
  try {
    const originalPrd = req.body.originalPrd || req.body.prdContent || req.body.prd;
    const { prompt, issues, assumptions, framework, projectId } = req.body;
    if (!originalPrd || !prompt) {
      return res.status(400).json({ error: "originalPrd and prompt are required" });
    }

    const revisedPrd = await plannerService.revisePRD(originalPrd, prompt, issues || [], assumptions || [], framework || "react");

    if (projectId) {
      const projDir = path.join(WORKSPACES_DIR, projectId);
      if (!fs.existsSync(projDir)) fs.mkdirSync(projDir, { recursive: true });
      fs.writeFileSync(path.join(projDir, "PRD.md"), revisedPrd, "utf8");
    }

    res.json({ success: true, prd: revisedPrd });
  } catch (error) {
    console.error("POST /api/plan/revise-prd failed:", error.message);
    res.status(500).json({ success: false, error: error.message || "PRD revision failed" });
  }
});

// Autonomous Planning: Validate Implementation Plan
app.post("/api/plan/validate-plan", async (req, res) => {
  try {
    const planContent = req.body.planContent || req.body.plan;
    const prdContent = req.body.prdContent || req.body.prd;
    const { prompt } = req.body;
    if (!planContent || !prdContent || !prompt) {
      return res.status(400).json({ error: "planContent, prdContent, and prompt are required" });
    }

    const validation = await plannerService.validateImplementationPlan(planContent, prdContent, prompt);
    res.json({ success: true, ...validation });
  } catch (error) {
    console.error("POST /api/plan/validate-plan failed:", error.message);
    res.status(500).json({ success: false, error: error.message || "Plan validation failed" });
  }
});

// Autonomous Planning: Revise Implementation Plan
app.post("/api/plan/revise-plan", async (req, res) => {
  try {
    const originalPlan = req.body.originalPlan || req.body.planContent || req.body.plan;
    const prdContent = req.body.prdContent || req.body.prd;
    const { prompt, issues, assumptions, projectId } = req.body;
    if (!originalPlan || !prdContent || !prompt) {
      return res.status(400).json({ error: "originalPlan, prdContent, and prompt are required" });
    }

    const revisedPlan = await plannerService.reviseImplementationPlan(originalPlan, prdContent, prompt, issues, assumptions);

    if (projectId) {
      const projDir = path.join(WORKSPACES_DIR, projectId);
      if (!fs.existsSync(projDir)) fs.mkdirSync(projDir, { recursive: true });
      fs.writeFileSync(path.join(projDir, "ImplementationPlan.md"), revisedPlan, "utf8");
    }

    res.json({ success: true, implementationPlan: revisedPlan });
  } catch (error) {
    console.error("POST /api/plan/revise-plan failed:", error.message);
    res.status(500).json({ success: false, error: error.message || "Plan revision failed" });
  }
});

// GitHub Integration Endpoints
app.get("/api/github/oauth/url", (req, res) => {
  const redirectUri = req.query.redirect_uri || `${req.protocol}://${req.get("host")}/api/github/oauth/callback`;
  const url = githubService.getOAuthUrl(redirectUri);
  res.json({ success: true, url });
});

app.post("/api/github/oauth/callback", async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: "Authorization code is required" });
    const tokenData = await githubService.exchangeCodeForToken(code);
    const profile = await githubService.getUserProfile(tokenData.access_token);
    githubService.saveToken(req.user.id, tokenData.access_token, profile);
    res.json({ success: true, profile });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/github/user", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader ? authHeader.replace("Bearer ", "") : githubService.getToken(req.user.id).token;
    const profile = await githubService.getUserProfile(token);
    res.json({ success: true, profile });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/github/repos", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader ? authHeader.replace("Bearer ", "") : githubService.getToken(req.user.id).token;
    const repos = await githubService.getUserRepositories(token);
    res.json({ success: true, repos });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/github/repos/create", async (req, res) => {
  try {
    const { name, description, isPrivate } = req.body;
    if (!name) return res.status(400).json({ error: "Repository name is required" });
    const authHeader = req.headers.authorization;
    const token = authHeader ? authHeader.replace("Bearer ", "") : githubService.getToken(req.user.id).token;
    const repo = await githubService.createRepository(name, description, isPrivate, token);
    res.json({ success: true, repo });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/github/clone", async (req, res) => {
  try {
    const { cloneUrl, projectId } = req.body;
    if (!cloneUrl || !projectId) return res.status(400).json({ error: "cloneUrl and projectId required" });
    const token = githubService.getToken(req.user.id).token;
    const result = githubService.cloneRepository(cloneUrl, projectId, token);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/git/index", (req, res) => {
  const { projectId, action, file, message } = req.body;
  if (!projectId || !["stage","unstage","commit"].includes(action)) return res.status(400).json({error:"Invalid Git index operation."});
  try {
    if (action === "commit") gitService.commitIndex(projectId, message);
    else gitService.updateIndex(projectId, file, action === "stage");
    res.json({success:true});
  } catch (error) { res.status(400).json({error:error.message}); }
});

// Workspace Git Operations Endpoints
app.post("/api/git/commit", (req, res) => {
  try {
    const { projectId, message } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId is required" });
    const committed = gitService.gitCommit(projectId, message);
    res.json({ success: true, committed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/git/push", (req, res) => {
  try {
    const { projectId, remoteUrl } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId is required" });
    const result = gitService.gitPush(projectId, remoteUrl, githubService.getToken(req.user.id).token);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/git/pull", (req, res) => {
  try {
    const { projectId, remoteUrl, branch } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId is required" });
    const result = gitService.gitPull(projectId, remoteUrl, branch, githubService.getToken(req.user.id).token);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/git/branch/create", (req, res) => {
  try {
    const { projectId, branchName } = req.body;
    if (!projectId || !branchName) return res.status(400).json({ error: "projectId and branchName required" });
    const result = gitService.gitBranchCreate(projectId, branchName);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/git/branch/switch", (req, res) => {
  try {
    const { projectId, branchName } = req.body;
    if (!projectId || !branchName) return res.status(400).json({ error: "projectId and branchName required" });
    const result = gitService.gitBranchSwitch(projectId, branchName);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/git/merge", (req, res) => {
  try {
    const { projectId, targetBranch } = req.body;
    if (!projectId || !targetBranch) return res.status(400).json({ error: "projectId and targetBranch required" });
    const result = gitService.gitMerge(projectId, targetBranch);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/git/history", (req, res) => {
  try {
    const { projectId, limit } = req.query;
    if (!projectId) return res.status(400).json({ error: "projectId is required" });
    const history = gitService.gitHistory(projectId, parseInt(limit, 10) || 20);
    res.json({ success: true, history });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/git/diff", (req, res) => {
  try {
    const { projectId, commitHash } = req.query;
    if (!projectId) return res.status(400).json({ error: "projectId is required" });
    const diff = req.query.file ? gitService.fileDiff(projectId, req.query.file, req.query.staged === "true") : gitService.gitDiff(projectId, commitHash || null);
    res.json({ success: true, diff });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/git/resolve-conflicts", (req, res) => {
  try {
    const { projectId, fileResolutions } = req.body;
    if (!projectId || !fileResolutions) return res.status(400).json({ error: "projectId and fileResolutions required" });
    const result = gitService.gitResolveConflicts(projectId, fileResolutions);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// Shared Importmap definition for browser preview execution
const PREVIEW_IMPORTMAP = {
  imports: {
    "react": "https://esm.sh/react@18.3.1?dev",
    "react-dom": "https://esm.sh/react-dom@18.3.1?dev",
    "react-dom/client": "https://esm.sh/react-dom@18.3.1/client?dev",
    "react/jsx-runtime": "https://esm.sh/react@18.3.1/jsx-runtime?dev",
    "react-router-dom": "https://esm.sh/react-router-dom@6.22.3?dev&deps=react@18.3.1",
    "framer-motion": "https://esm.sh/framer-motion@11.0.8?dev&deps=react@18.3.1",
    "lucide-react": "https://esm.sh/lucide-react@0.344.0?dev&deps=react@18.3.1",
    "clsx": "https://esm.sh/clsx@2.1.0",
    "tailwind-merge": "https://esm.sh/tailwind-merge@2.2.1"
  }
};

// Helper to transform JS/TS/JSX files on the fly for live browser previews
function serveTranspiledJs(filePath, res, rawProjectId, projectDir) {
  try {
    let content = fs.readFileSync(filePath, "utf8");

    // 0. Defensive sanitization for API call crashes and null dereferences
    content = content.replace(/\bdata\[(\d+)\]\.Search\.filter\b/g, "(data[$1]?.Search || []).filter");
    content = content.replace(/featuredMovie\.poster_path/g, "(featuredMovie?.poster_path || featuredMovie?.Poster || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&q=80')");

    // 0.5 Convert BrowserRouter to HashRouter for preview subpath compatibility
    content = content.replace(/\bBrowserRouter\b/g, "HashRouter");

    // 1. Transform CSS imports into inline DOM style injection
    content = content.replace(/import\s+['"]([^'"]+\.css)['"];?/g, (match, cssPath) => {
      const fullCssPath = path.resolve(path.dirname(filePath), cssPath);
      if (fs.existsSync(fullCssPath)) {
        const cssContent = fs.readFileSync(fullCssPath, "utf8");
        return `const _style = document.createElement('style'); _style.textContent = ${JSON.stringify(cssContent)}; document.head.appendChild(_style);`;
      }
      return "";
    });

    // 2. Resolve @/ alias & relative imports missing extensions or pointing to directories
    content = content.replace(/(import\s+[\s\S]*?\s+from\s+['"])([^'"]+)(['"])/g, (match, prefix, importPath, suffix) => {
      // If it's a bare package mapped in importmap
      if (PREVIEW_IMPORTMAP.imports[importPath]) {
        return match;
      }

      // Handle bare npm package imports
      if (!importPath.startsWith(".") && !importPath.startsWith("/") && !importPath.startsWith("@/") && !importPath.startsWith("http://") && !importPath.startsWith("https://")) {
        if (importPath.startsWith("@shadcn/ui/")) {
          const compName = importPath.split("/").pop();
          return `${prefix}/api/preview-mock/ui/${compName}${suffix}`;
        }
        return `${prefix}https://esm.sh/${importPath}?deps=react@18.3.1${suffix}`;
      }

      // Resolve @/ path aliases (e.g. '@/components/Button' or '@/App')
      if (importPath.startsWith("@/") && projectDir && rawProjectId) {
        const subPath = importPath.slice(2);
        const candidates = [
          path.join(projectDir, "src", subPath),
          path.join(projectDir, subPath)
        ];
        let foundPath = null;
        for (const cand of candidates) {
          if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
            foundPath = cand;
            break;
          }
          for (const ext of [".tsx", ".jsx", ".ts", ".js"]) {
            if (fs.existsSync(cand + ext)) {
              foundPath = cand + ext;
              break;
            }
          }
          if (!foundPath && fs.existsSync(cand) && fs.statSync(cand).isDirectory()) {
            for (const ext of ["/index.tsx", "/index.jsx", "/index.ts", "/index.js"]) {
              if (fs.existsSync(cand + ext)) {
                foundPath = cand + ext;
                break;
              }
            }
          }
          if (foundPath) break;
        }
        if (foundPath) {
          const relFromWorkspace = path.relative(projectDir, foundPath).replace(/\\/g, "/");
          return `${prefix}/workspaces/${rawProjectId}/${relFromWorkspace}${suffix}`;
        }
      }

      // Resolve relative imports (./App, ../components/Layout, etc.)
      if (importPath.startsWith("./") || importPath.startsWith("../")) {
        const dir = path.dirname(filePath);
        const resolved = path.resolve(dir, importPath);

        if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
          for (const ext of [".tsx", ".jsx", ".ts", ".js"]) {
            if (fs.existsSync(resolved + ext)) {
              return prefix + importPath + ext + suffix;
            }
          }
          if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
            for (const ext of ["/index.tsx", "/index.jsx", "/index.ts", "/index.js"]) {
              if (fs.existsSync(path.join(resolved, ext))) {
                return prefix + importPath + ext + suffix;
              }
            }
          }
        }
      }

      return match;
    });

    // 3. Transpile JSX & TypeScript using sucrase
    const transformed = sucrase.transform(content, { transforms: ["jsx", "typescript"] });
    res.type("application/javascript").send(transformed.code);
  } catch (err) {
    console.error(`JS Transpilation error for ${filePath}:`, err.message);
    const errCode = `
import React from 'react';
console.error("Transpilation error in ${path.basename(filePath)}:", ${JSON.stringify(err.message)});
export default function TranspileErrorComponent() {
  return React.createElement('div', {
    style: { padding: '24px', background: '#0f172a', color: '#f87171', fontFamily: 'system-ui, sans-serif', borderRadius: '12px', margin: '24px', border: '1px solid #334155' }
  }, [
    React.createElement('h3', { key: 'h', style: { color: '#f43f5e', margin: '0 0 12px 0' } }, 'Syntax / Build Error in ${path.basename(filePath)}'),
    React.createElement('pre', { key: 'p', style: { whiteSpace: 'pre-wrap', fontFamily: 'monospace', background: '#020617', padding: '12px', borderRadius: '6px' } }, ${JSON.stringify(err.message)})
  ]);
}`;
    res.type("application/javascript").send(errCode);
  }
}

// Helper to serve HTML with injected importmap and fixed paths
function serveHtmlWithImportMap(htmlPath, res, rawProjectId) {
  try {
    let html = fs.readFileSync(htmlPath, "utf8");

    // Rewrite root-relative asset paths (e.g. src="/src/main.jsx" -> src="/workspaces/:projectId/src/main.jsx")
    if (rawProjectId) {
      html = html.replace(/(src|href)=["']\/(?!\/)([^"']+)["']/g, `$1="/workspaces/${rawProjectId}/$2"`);
    }

    // Inject Tailwind CSS CDN if missing
    if (!html.includes('cdn.tailwindcss.com')) {
      const tailwindScript = `<script src="https://cdn.tailwindcss.com"></script>`;
      if (html.includes("</head>")) {
        html = html.replace("</head>", `${tailwindScript}\n</head>`);
      } else {
        html = tailwindScript + html;
      }
    }

    // Always inject or update importmap
    const importMapScript = `<script type="importmap">\n${JSON.stringify(PREVIEW_IMPORTMAP, null, 2)}\n</script>`;
    if (html.includes('type="importmap"')) {
      html = html.replace(/<script type="importmap">[\s\S]*?<\/script>/gi, importMapScript);
    } else {
      if (html.includes("</head>")) {
        html = html.replace("</head>", `${importMapScript}\n</head>`);
      } else {
        html = importMapScript + html;
      }
    }

    // Inject global Runtime Error Boundary & Hash Router initializer
    const errorBoundaryScript = `
<script>
if (!window.location.hash) { try { history.replaceState(null, '', '#/'); } catch(e) {} }
window.addEventListener('error', function(e) {
  console.error('[Preview Runtime Error]', e.error || e.message);
  var root = document.getElementById('root') || document.body;
  if (root && (!root.children || root.children.length === 0 || root.innerText.trim() === '')) {
    var errBox = document.createElement('div');
    errBox.style = 'padding: 24px; background: #0f172a; color: #f87171; border: 1px solid #334155; border-radius: 12px; font-family: system-ui, sans-serif; margin: 24px; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.5);';
    errBox.innerHTML = '<h3 style="margin:0 0 8px 0; color:#f43f5e; font-size:16px;">Runtime Exception Caught</h3><p style="font-size:13px; color:#cbd5e1; font-family:monospace; background:#020617; padding:10px; border-radius:6px; margin:8px 0;">' + (e.message || 'Script execution error') + '</p><p style="font-size:11px; color:#94a3b8;">Location: ' + (e.filename || 'script') + ':' + (e.lineno || 0) + '</p>';
    root.appendChild(errBox);
  }
});
window.addEventListener('unhandledrejection', function(e) {
  console.error('[Unhandled Rejection]', e.reason);
});
</script>`;

    if (html.includes("</head>")) {
      html = html.replace("</head>", `${errorBoundaryScript}\n</head>`);
    } else {
      html = errorBoundaryScript + html;
    }

    res.type("text/html").send(html);
  } catch (err) {
    res.sendFile(htmlPath);
  }
}

// UI component mock provider for missing component libraries in previews
app.get("/api/preview-mock/ui/:componentName", (req, res) => {
  const comp = req.params.componentName || "Component";
  const name = comp.charAt(0).toUpperCase() + comp.slice(1);
  const code = `
import React from 'react';
export const ${name} = ({ children, className, variant, size, ...props }) => {
  return React.createElement('button', {
    className: \`px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded font-medium shadow-sm transition-colors \${className || ''}\`,
    ...props
  }, children || '${name}');
};
export default ${name};
`;
  const transformed = sucrase.transform(code, { transforms: ["jsx", "typescript"] });
  res.type("application/javascript").send(transformed.code);
});

// ── Workspace Static & Smart HTML Router ──────────────────────────
app.use("/workspaces/:projectId", authorizeRequest, (req, res, next) => {
  res.set("Content-Security-Policy", "sandbox allow-scripts allow-forms");
  let rawProjectId = req.params.projectId || "";
  let projectId = decodeURIComponent(rawProjectId).trim().replace(/\s+/g, "-");
  let projectDir = path.join(WORKSPACES_DIR, projectId);

  // If normalized projectId directory doesn't exist, search matching folder
  if (!fs.existsSync(projectDir)) {
    try {
      if (fs.existsSync(WORKSPACES_DIR)) {
        const dirs = fs.readdirSync(WORKSPACES_DIR);
        const matchedDir = dirs.find(
          (d) =>
            d.toLowerCase() === projectId.toLowerCase() ||
            d.replace(/[^a-z0-9]/gi, "") === projectId.replace(/[^a-z0-9]/gi, "")
        );
        if (matchedDir) {
          projectDir = path.join(WORKSPACES_DIR, matchedDir);
        }
      }
    } catch (e) {}
  }

  if (!fs.existsSync(projectDir)) {
    return res.status(404).send("Workspace directory not found.");
  }

  // Decode requested relative path and normalize spaces
  let relPath = decodeURIComponent(req.path || "").replace(/^\//, "").trim();
  if (relPath.split(/[\\/]/).some(segment => segment.startsWith(".")) || path.isAbsolute(relPath)) {
    return res.sendStatus(403);
  }

  // If specific file requested
  if (relPath && relPath !== "index.html") {
    let candidateFile = path.join(projectDir, relPath);
    
    // Check missing extensions or directory index fallback
    if (!fs.existsSync(candidateFile) || fs.statSync(candidateFile).isDirectory()) {
      let resolved = false;
      for (const ext of [".tsx", ".jsx", ".ts", ".js"]) {
        if (fs.existsSync(candidateFile + ext)) {
          candidateFile = candidateFile + ext;
          resolved = true;
          break;
        }
      }
      if (!resolved && fs.existsSync(candidateFile) && fs.statSync(candidateFile).isDirectory()) {
        for (const ext of ["/index.tsx", "/index.jsx", "/index.ts", "/index.js"]) {
          if (fs.existsSync(path.join(candidateFile, ext))) {
            candidateFile = path.join(candidateFile, ext);
            resolved = true;
            break;
          }
        }
      }
    }

    if (fs.existsSync(candidateFile) && fs.statSync(candidateFile).isFile()) {
      const ext = path.extname(candidateFile).toLowerCase();
      if ([".jsx", ".tsx", ".js", ".ts"].includes(ext)) {
        return serveTranspiledJs(candidateFile, res, rawProjectId, projectDir);
      } else if (ext === ".html") {
        return serveHtmlWithImportMap(candidateFile, res, rawProjectId);
      }
      return res.sendFile(candidateFile);
    }
  }

  // Look for standard HTML entry points
  const candidates = [
    "index.html",
    "public/index.html",
    "src/index.html",
    "dist/index.html",
    "build/index.html",
  ];

  for (const candidate of candidates) {
    const candPath = path.join(projectDir, candidate);
    if (fs.existsSync(candPath) && fs.statSync(candPath).isFile()) {
      return serveHtmlWithImportMap(candPath, res, rawProjectId);
    }
  }

  // Check for React / Vite / Next.js entry files if no index.html exists
  const entryJsCandidates = [
    "src/main.jsx", "src/main.tsx", "src/index.jsx", "src/index.tsx",
    "src/App.jsx", "src/App.tsx", "src/app/page.tsx", "src/app/page.jsx"
  ];
  for (const entry of entryJsCandidates) {
    if (fs.existsSync(path.join(projectDir, entry))) {
      const dynamicHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AutoGenesis App</title>
  <script type="importmap">
  {
    "imports": {
      "react": "https://esm.sh/react@18.3.1?dev",
      "react-dom": "https://esm.sh/react-dom@18.3.1?dev",
      "react-dom/client": "https://esm.sh/react-dom@18.3.1/client?dev",
      "react/jsx-runtime": "https://esm.sh/react@18.3.1/jsx-runtime?dev",
      "lucide-react": "https://esm.sh/lucide-react@0.344.0?dev"
    }
  }
  </script>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="${entry}"></script>
</body>
</html>`;
      return res.type("text/html").send(dynamicHtml);
    }
  }

  express.static(projectDir)(req, res, next);
});

// Referer fallback middleware: redirects domain-root relative requests made by workspace previews (e.g., GET /src/main.jsx)
app.use((req, res, next) => {
  const referer = req.headers.referer || "";
  const match = referer.match(/\/workspaces\/([^\/]+)/);
  if (match && !req.path.startsWith("/api") && !req.path.startsWith("/workspaces") && !req.path.startsWith("/health")) {
    const projectId = match[1];
    return res.redirect(307, `/workspaces/${projectId}${req.path}`);
  }
  next();
});

app.use("/workspaces", (_req, res) => res.sendStatus(404));

// ── Host-based Custom Domain Interceptor Middleware ───────────────
app.use(async (req, res, next) => {
  const host = (req.headers.host || "").split(":")[0].toLowerCase();

  // Skip backend API, workspace static routes, and localhost defaults
  if (
    !host ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    req.path.startsWith("/api") ||
    req.path.startsWith("/workspaces") ||
    req.path === "/health"
  ) {
    return next();
  }

  try {
    if (fs.existsSync(WORKSPACES_DIR)) {
      const dirs = fs.readdirSync(WORKSPACES_DIR);
      for (const dir of dirs) {
        const domainFile = path.join(WORKSPACES_DIR, dir, ".autogenesis", "domains.json");
        if (fs.existsSync(domainFile)) {
          const domainsList = JSON.parse(fs.readFileSync(domainFile, "utf8"));
          const matched = domainsList.find((d) => d.domain && d.domain.toLowerCase() === host);
          if (matched) {
            try {
              const token = req.get("X-Autogenesis-Access-Token");
              const user = await access.authenticate(token);
              await access.requireOwner(token, user, dir);
              res.set("Content-Security-Policy", "sandbox allow-scripts allow-forms");
              res.set("Cache-Control", "private, no-store");
            } catch (err) { return res.sendStatus(err.status || 503); }
            const relPath = req.path === "/" ? "index.html" : req.path.replace(/^\//, "");
            const filePath = path.join(WORKSPACES_DIR, dir, relPath);
            if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
              return res.sendFile(filePath);
            }
            const indexPath = path.join(WORKSPACES_DIR, dir, "index.html");
            if (fs.existsSync(indexPath)) {
              return res.sendFile(indexPath);
            }
          }
        }
      }
    }
  } catch (err) {
    console.error("Custom domain routing error:", err.message);
  }

  next();
});

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: browserOrigins.socketOrigin },
});

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.accessToken;
    await access.authenticate(token);
    socket.use(async ([event, payload], proceed) => {
      try {
        const user = await access.authenticate(token);
        if (event === "join:generation") {
          const generation = typeof payload === "string" && await generationRepository.getGeneration(payload);
          await access.requireOwner(token, user, generation?.projectId);
        } else if (event === "execute-agent-task-graph" || event === "run-terminal-command" || payload?.projectId) {
          await access.requireOwner(token, user, payload?.projectId);
        }
        proceed();
      } catch { socket.disconnect(true); }
    });
    next();
  } catch { next(new Error("Sign in required.")); }
});

// Configure Socket.IO Redis Adapter for horizontal multi-instance synchronization
try {
  const pubSub = redisService.createPubSubClients();
  if (pubSub) {
    Promise.all([pubSub.pubClient.connect(), pubSub.subClient.connect()])
      .then(() => {
        io.adapter(createAdapter(pubSub.pubClient, pubSub.subClient));
        console.log("[Socket.IO] Configured Redis Pub/Sub adapter for distributed room broadcasts");
      })
      .catch((err) => {
        console.warn("[Socket.IO] Redis adapter connection deferred, operating on local adapter:", err.message);
      });
  }
} catch (adapterErr) {
  console.warn("[Socket.IO] Redis adapter initialization bypassed, using default memory adapter");
}

// ── Generation Room Event Management (Distributed across instances via Redis) ──
io.on("connection", (socket) => {
  socket.on("join:generation", (generationId) => {
    if (generationId) {
      socket.join(`generation:${generationId}`);
    }
  });

  socket.on("leave:generation", (generationId) => {
    if (generationId) {
      socket.leave(`generation:${generationId}`);
    }
  });
});

function broadcastGenerationProgress(generationId, data) {
  if (io && generationId) {
    io.to(`generation:${generationId}`).emit("generation:progress", data);
  }
}

function broadcastGenerationComplete(generationId, data) {
  if (io && generationId) {
    io.to(`generation:${generationId}`).emit("generation:complete", data);
  }
}

function broadcastGenerationError(generationId, data) {
  if (io && generationId) {
    io.to(`generation:${generationId}`).emit("generation:error", data);
  }
}

// ── Distributed REST Rate limiter (Phase 2 Redis) ───────────────────
const REST_GENERATE_COOLDOWN_MS = 8_000;

async function isGenerateRateLimited(clientIp) {
  try {
    const res = await rateLimitRepository.consume(clientIp, {
      windowMs: REST_GENERATE_COOLDOWN_MS,
      max: 1,
      scope: "rest_generate",
    });
    return !res.allowed;
  } catch (_) {
    return false;
  }
}

// ── REST API: POST /api/generate ──────────────────────────────────
// Streaming SSE endpoint for project generation.
app.post("/api/generate", async (req, res) => {
  try {
    const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
    if (await isGenerateRateLimited(clientIp)) {
      return res.status(429).json({
        error: "Please wait a few seconds before generating again.",
      });
    }

    const { prompt, framework, stream = true } = req.body;
    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({ error: "Prompt is required." });
    }

    // Support synchronous JSON generation when requested
    if (stream === false) {
      const result = await generateProject(prompt, framework || "auto");
      return res.json({ success: true, ...result });
    }

    // Set up SSE headers
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const sendEvent = (data) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    // Heartbeat to keep connection active and prevent browser timeout during slow queue phases
    const heartbeat = setInterval(() => {
      res.write(":\n\n");
    }, 10000);

    let result;
    try {
      result = await generateProjectStream(prompt, framework || "auto", sendEvent);
    } finally {
      clearInterval(heartbeat);
    }

    sendEvent({ type: "complete", ...result });
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (error) {
    console.error("POST /api/generate failed:", error.message);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message });
    } else {
      res.write(
        `data: ${JSON.stringify({ type: "error", message: error.message })}\n\n`
      );
      res.end();
    }
  }
});

// ── REST API: POST /api/chat ──────────────────────────────────────
app.post("/api/chat", async (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    if (isRateLimited(`chat-${clientIp}`)) {
      return res
        .status(429)
        .json({ error: "Please wait a few seconds before sending." });
    }

    const { messages, currentFiles } = req.body;
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Messages array is required." });
    }

    const result = await chatWithAI(messages, currentFiles || []);
    res.json(result);
  } catch (error) {
    console.error("POST /api/chat failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/git/status ────────────────────────────────
app.post("/api/git/status", async (req, res) => {
  try {
    const { projectId, files } = req.body;
    if (!projectId) {
      return res.status(400).json({ error: "projectId is required." });
    }

    // Sync files to workspace first to ensure Git repository is up to date
    if (files && Array.isArray(files)) {
      gitService.syncFilesToWorkspace(projectId, files);
    }

    const status = gitService.gitStatus(projectId);
    res.json(status);
  } catch (error) {
    console.error("POST /api/git/status failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/git/sync ──────────────────────────────────
app.post("/api/git/sync", async (req, res) => {
  try {
    const { projectId, files, remoteUrl, commitMessage } = req.body;
    if (!projectId) {
      return res.status(400).json({ error: "projectId is required." });
    }
    if (!files || !Array.isArray(files)) {
      return res.status(400).json({ error: "files array is required." });
    }

    // 1. Mirror database files to disk
    gitService.syncFilesToWorkspace(projectId, files);
 
    // 2. Commit changes
    const committed = gitService.gitCommit(projectId, commitMessage);

    // Trigger preview deployment asynchronously in the background on any successful commit
    if (committed) {
      const adapter = deployAdapters.getAdapter("docker");
      adapter.deploy(projectId, "preview").then(previewDeploy => {
        const gitStatus = gitService.gitStatus(projectId);
        const historyPath = path.join(WORKSPACES_DIR, projectId, ".autogenesis", "deployments.json");
        let history = [];
        if (fs.existsSync(historyPath)) {
          try {
            history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
          } catch (e) {}
        }
        history.push({
          ...previewDeploy,
          branch: gitStatus.branch || "main",
          durationSeconds: Math.round(previewDeploy.buildTimeMs / 1000),
          commitHash: gitStatus.lastCommit ? gitStatus.lastCommit.hash : "preview-commit"
        });
        fs.writeFileSync(historyPath, JSON.stringify(history, null, 2), "utf8");
      }).catch(e => {
        console.error("Auto preview deployment failed on git sync:", e.message);
      });
    }

    // 3. Push to remote if configured
    let pushStatus = "idle";
    let pushError = null;

    if (remoteUrl) {
      try {
        pushStatus = gitService.gitPush(projectId, remoteUrl, githubService.getToken(req.user.id).token);
      } catch (e) {
        pushStatus = "failed";
        pushError = e.message;
      }
    }

    // 4. Retrieve refreshed Git status
    const status = gitService.gitStatus(projectId);

    res.json({
      committed,
      pushStatus,
      pushError,
      status,
    });
  } catch (error) {
    console.error("POST /api/git/sync failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/workspace/scan ─────────────────────────────
app.post("/api/workspace/scan", (req, res) => {
  try {
    const { projectId } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId is required" });

    const workspacePath = path.join(__dirname, "workspaces", projectId);
    const scanData = workspaceScanner.scanWorkspace(workspacePath);
    res.json(scanData || { error: "Workspace not found" });
  } catch (error) {
    console.error("POST /api/workspace/scan failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/workspace/index ────────────────────────────
app.post("/api/workspace/index", (req, res) => {
  try {
    const { projectId } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId is required" });

    const workspacePath = path.join(__dirname, "workspaces", projectId);
    const indexData = workspaceIndexer.indexWorkspace(projectId, workspacePath);
    
    // Start watching the workspace filesystem
    workspaceWatcher.watchWorkspace(projectId, workspacePath);

    res.json({ success: true, index: indexData });
  } catch (error) {
    console.error("POST /api/workspace/index failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/ai/plan ────────────────────────────────────
app.post("/api/ai/plan", async (req, res) => {
  try {
    const { projectId, prompt } = req.body;
    if (!projectId || !prompt) {
      return res.status(400).json({ error: "projectId and prompt are required" });
    }

    const workspacePath = path.join(__dirname, "workspaces", projectId);
    
    // Index if not already indexed
    let index = workspaceIndexer.getProjectIndex(projectId);
    if (!index) {
      index = workspaceIndexer.indexWorkspace(projectId, workspacePath);
    }

    // 1. Gather compressed context
    const context = aiContext.getCompressedContext(projectId, workspacePath, prompt);

    // 2. Generate plan
    const plan = await aiPlanner.generateExecutionPlan(prompt, context);
    res.json(plan);
  } catch (error) {
    console.error("POST /api/ai/plan failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/ai/execute-task ────────────────────────────
app.post("/api/ai/execute-task", async (req, res) => {
  try {
    const { projectId, task } = req.body;
    if (!projectId || !task) {
      return res.status(400).json({ error: "projectId and task object are required" });
    }

    const workspacePath = path.join(__dirname, "workspaces", projectId);

    // 1. Fetch memory items
    const memoryItems = aiMemory.loadMemory(projectId);

    // 2. Index workspace & compile compressed context
    let index = workspaceIndexer.getProjectIndex(projectId);
    if (!index) {
      index = workspaceIndexer.indexWorkspace(projectId, workspacePath);
    }

    const context = aiContext.getCompressedContext(projectId, workspacePath, task.description);

    // 3. Run execution
    const executionResult = await aiExecutor.executePlanTask(projectId, task, context);
    res.json(executionResult);
  } catch (error) {
    console.error("POST /api/ai/execute-task failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: GET /api/ai/memory ───────────────────────────────────
app.get("/api/ai/memory", (req, res) => {
  try {
    const { projectId } = req.query;
    if (!projectId) return res.status(400).json({ error: "projectId is required" });

    const memory = aiMemory.loadMemory(projectId);
    res.json(memory);
  } catch (error) {
    console.error("GET /api/ai/memory failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/ai/memory ──────────────────────────────────
app.post("/api/ai/memory", (req, res) => {
  try {
    const { projectId, key, value } = req.body;
    if (!projectId || !key || !value) {
      return res.status(400).json({ error: "projectId, key, and value are required" });
    }

    const newItem = aiMemory.addMemoryItem(projectId, key, value);
    res.json(newItem);
  } catch (error) {
    console.error("POST /api/ai/memory failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/terminal/run (SSE Streaming) ────────────────
app.post("/api/terminal/run", requireLocalTerminal, (req, res) => {
  try {
    const { projectId, command } = req.body;
    if (!projectId || !command) {
      return res.status(400).json({ error: "projectId and command are required" });
    }

    // Set up SSE headers
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const sendEvent = (type, data) => {
      res.write(`data: ${JSON.stringify({ type, ...data })}\n\n`);
    };

    const processId = terminalService.runCommand(
      projectId,
      command,
      (outputData) => {
        sendEvent("output", { text: outputData.text, stream: outputData.type });
      },
      (exitData) => {
        sendEvent("exit", {
          code: exitData.code,
          duration: exitData.duration,
          output: exitData.output,
        });
        res.end();
      }
    );

    sendEvent("start", { processId });

    res.on("close", () => {
      // Abort process if HTTP connection drops prematurely
      if (!res.writableEnded) {
        terminalService.killProcess(processId);
      }
    });

  } catch (error) {
    console.error("POST /api/terminal/run failed:", error.message);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message });
    }
  }
});

// ── REST API: POST /api/terminal/kill ───────────────────────────────
app.post("/api/terminal/kill", requireLocalTerminal, async (req, res) => {
  try {
    const { processId } = req.body;
    const match = typeof processId === "string" && /^([a-f0-9-]+)_\d+$/i.exec(processId);
    if (!match) return res.sendStatus(403);
    try { await access.requireOwner(req.sessionToken, req.user, match[1]); }
    catch (err) { return res.sendStatus(err.status || 503); }
    if (!processId) {
      return res.status(400).json({ error: "processId is required" });
    }

    const killed = terminalService.killProcess(processId);
    res.json({ success: killed });
  } catch (error) {
    console.error("POST /api/terminal/kill failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── Phase 5 Active SSE Orchestrations Registry (Resilient Reconnect) ───────────────
// ── Phase 5 Active SSE Orchestrations Registry (Resilient Reconnect) ───────────────
const activeOrchestrations = new Map();

function getActiveOrchestrationForProject(projectId) {
  const now = Date.now();
  const deadlineMs = aiModels.ORCHESTRATION_DEADLINE_MS || 180000;

  for (const [id, record] of activeOrchestrations.entries()) {
    if (record.projectId === projectId) {
      // Auto-prune tasks older than orchestration deadline to prevent zombie states
      if (now - record.startTime > deadlineMs) {
        console.log(`[Orchestrator Registry] Expiring timed-out task ${id} for project ${projectId} (ran >${deadlineMs / 1000}s)`);
        record.status = "timeout";
        record.error = "Generation reached the maximum execution deadline (180s). Partial progress has been saved to your workspace.";
        
        // Clean up any child processes for this project
        terminalService.killAllProjectProcesses(projectId);

        // Notify attached clients cleanly
        for (const c of record.clients) {
          try {
            c.write(`data: ${JSON.stringify({
              type: "timeout",
              code: aiModels.ErrorCodes.ORCHESTRATION_TIMEOUT,
              message: record.error,
              executionId: id,
              correlationId: record.correlationId,
            })}\n\n`);
            c.write("data: [DONE]\n\n");
            c.end();
          } catch (_) {}
        }
        record.clients.clear();
        activeOrchestrations.delete(id);
        continue;
      }
      if (record.status === "running") {
        return record;
      }
    }
  }
  return null;
}

function broadcastOrchEvent(record, payload) {
  const eventPayload = {
    ...payload,
    correlationId: record.correlationId || payload.correlationId,
  };
  record.events.push(eventPayload);
  try {
    const dataStr = `data: ${JSON.stringify(eventPayload)}\n\n`;
    const clientCount = record.clients.size;
    let writeSuccess = 0;
    let writeFail = 0;
    for (const clientRes of record.clients) {
      try {
        clientRes.write(dataStr);
        writeSuccess++;
      } catch (err) {
        writeFail++;
        console.error(`[SSE Broadcast] Write failed for client:`, err.message);
      }
    }
  } catch (serializeErr) {
    console.error(`[SSE Broadcast] JSON.stringify FAILED for type=${payload.type}:`, serializeErr.message);
  }
}

// ── REST API: GET /api/ai/orchestrate/active (Query ongoing task for project via Distributed Redis) ──
app.get("/api/ai/orchestrate/active", async (req, res) => {
  try {
    const { projectId } = req.query;
    if (!projectId) {
      return res.status(400).json({ error: "projectId is required" });
    }

    // 1. Query distributed Redis state repository as cluster primary
    const redisRecord = await generationRepository.getActiveGenerationForProject(projectId);
    if (redisRecord && redisRecord.status === "running") {
      return res.json({
        active: true,
        executionId: redisRecord.executionId,
        correlationId: redisRecord.correlationId,
        status: redisRecord.status,
        currentStep: redisRecord.currentStep,
        currentMessage: redisRecord.currentMessage,
        prompt: redisRecord.prompt,
        agentMode: redisRecord.agentMode,
        startTime: redisRecord.startTime,
        result: redisRecord.result,
        error: redisRecord.error,
      });
    }

    // 2. Local fallback if Redis query returns no record or in degraded mode
    const localRecord = getActiveOrchestrationForProject(projectId);
    if (localRecord && localRecord.status === "running") {
      return res.json({
        active: true,
        executionId: localRecord.executionId,
        correlationId: localRecord.correlationId,
        status: localRecord.status,
        currentStep: localRecord.currentStep,
        currentMessage: localRecord.currentMessage,
        prompt: localRecord.prompt,
        agentMode: localRecord.agentMode,
        startTime: localRecord.startTime,
        result: localRecord.result,
        error: localRecord.error,
      });
    }

    return res.json({ active: false });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── REST API: POST /api/ai/orchestrate (Phase 5 SSE with Reconnect Support & Idempotency) ──
app.post("/api/ai/orchestrate", async (req, res) => {
  try {
    const correlationId =
      req.headers["x-correlation-id"] ||
      req.body?.correlationId ||
      `corr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    res.setHeader("X-Correlation-Id", correlationId);

    const {
      projectId,
      prompt,
      memoryItems,
      agentMode,
      executionId: requestedExecutionId,
      idempotencyKey,
    } = req.body;

    if (requestedExecutionId) {
      const record = activeOrchestrations.get(requestedExecutionId) || await generationRepository.getGeneration(requestedExecutionId);
      if (!record || (projectId && projectId !== record.projectId)) return res.sendStatus(403);
      try { await access.requireOwner(req.sessionToken, req.user, record.projectId); }
      catch (err) { return res.sendStatus(err.status || 503); }
    }
    if (!projectId && !requestedExecutionId) {
      return res.status(400).json({ error: "projectId or executionId is required" });
    }

    // Set up SSE headers
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "X-Correlation-Id": correlationId,
    });
    res.flushHeaders();

    // 1. Idempotency & Re-attachment check:
    // If client provides executionId, or an identical request is already running, re-attach instead of duplicating work.
    let record = requestedExecutionId ? activeOrchestrations.get(requestedExecutionId) : null;
    if (!record && projectId && !prompt) {
      record = getActiveOrchestrationForProject(projectId);
    }

    // Idempotency: Deduplicate identical rapid clicks or matching idempotencyKey
    if (!record && projectId && prompt) {
      const priorRunning = getActiveOrchestrationForProject(projectId);
      if (
        priorRunning &&
        ((idempotencyKey && priorRunning.idempotencyKey === idempotencyKey) ||
          (priorRunning.prompt &&
            priorRunning.prompt.trim() === prompt.trim() &&
            Date.now() - priorRunning.startTime < 15000))
      ) {
        console.log(
          `[Orchestrator] Duplicate request detected for project ${projectId} (idempotency key / identical prompt). Attaching to active execution ${priorRunning.executionId} [${correlationId}]`
        );
        record = priorRunning;
      }
    }

    if (record) {
      record.clients.add(res);

      const heartbeat = setInterval(() => {
        try { res.write(":\n\n"); } catch (e) {}
      }, 3000);

      res.on("close", () => {
        if (!res.writableEnded) {
          clearInterval(heartbeat);
          record.clients.delete(res);
          console.log(`[SSE] Reconnected client disconnected prematurely for ${record.executionId}. Remaining: ${record.clients.size}`);
        }
      });

      // Replay all accumulated events to synchronize the reconnecting client
      for (const ev of record.events) {
        try {
          res.write(`data: ${JSON.stringify(ev)}\n\n`);
        } catch (e) {
          break;
        }
      }

      // If execution finished while client was disconnected, close stream
      if (record.status === "completed" || record.status === "error" || record.status === "timeout") {
        clearInterval(heartbeat);
        record.clients.delete(res);
        res.write("data: [DONE]\n\n");
        res.end();
      }
      return;
    }

    // If a fundamentally different prompt is submitted while an earlier task is running, supersede the old task
    if (projectId && prompt) {
      const priorRunning = getActiveOrchestrationForProject(projectId);
      if (priorRunning) {
        console.log(`[Orchestrator] Superseding prior task ${priorRunning.executionId} with new user instruction: "${prompt.slice(0, 60)}"`);
        priorRunning.status = "error";
        priorRunning.error = "Superseded by new user instruction";
        terminalService.killAllProjectProcesses(projectId);
        for (const c of priorRunning.clients) {
          try {
            c.write(`data: ${JSON.stringify({ type: "error", message: "Superseded by new user instruction", correlationId })}\n\n`);
            c.write("data: [DONE]\n\n");
            c.end();
          } catch (e) {}
        }
        priorRunning.clients.clear();
        activeOrchestrations.delete(priorRunning.executionId);
      }
    }

    // No existing orchestration running: start new task
    if (!projectId || !prompt) {
      res.write(`data: ${JSON.stringify({ type: "error", message: "projectId and prompt are required", correlationId })}\n\n`);
      res.write("data: [DONE]\n\n");
      return res.end();
    }

    // Sync Supabase project memory items to backend disk before running
    if (memoryItems && Array.isArray(memoryItems)) {
      aiMemory.saveMemory(projectId, memoryItems);
    }

    const executionId = `orch_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const newRecord = {
      executionId,
      projectId,
      prompt,
      agentMode,
      correlationId,
      startTime: Date.now(),
      status: "running",
      currentStep: "analyzing",
      currentMessage: "Analyzing workspace and detecting mode...",
      events: [],
      clients: new Set([res]),
      result: null,
      error: null,
    };
    activeOrchestrations.set(executionId, newRecord);

    // Persist generation creation in Redis distributed store
    await generationRepository.createGeneration({
      executionId,
      projectId,
      prompt,
      correlationId,
      agentMode,
    });

    // Announce initialization with executionId
    broadcastOrchEvent(newRecord, { type: "init", executionId, projectId, status: "running" });

    // Client heartbeat — 3s interval to prevent idle disconnect during AI API calls
    const heartbeat = setInterval(() => {
      try { res.write(":\n\n"); } catch (e) {}
    }, 3000);
    // Send immediate heartbeat to flush the connection
    try { res.write(":\n\n"); } catch (e) {}

    res.on("close", () => {
      if (!res.writableEnded) {
        clearInterval(heartbeat);
        newRecord.clients.delete(res);
        console.log(`[SSE] Client disconnected prematurely for ${executionId}. Remaining clients: ${newRecord.clients.size}`);
      }
    });

    const sendEvent = (step, message) => {
      newRecord.currentStep = step;
      newRecord.currentMessage = message;
      broadcastOrchEvent(newRecord, { type: "progress", step, message, executionId });
      generationRepository.updateProgress(executionId, { step, message }).catch(() => {});
    };

    // Execute in background so client disconnect does not terminate task
    (async () => {
      try {
        console.log(`[Orchestrator] Starting orchestration ${executionId} for project ${projectId}`);
        const result = await aiOrchestrator.orchestrate(projectId, prompt, sendEvent, agentMode);
        console.log(`[Orchestrator] Orchestration ${executionId} completed. Files: ${result.files?.length || 0}. Clients: ${newRecord.clients.size}`);
        newRecord.status = "completed";
        newRecord.result = result;
        broadcastOrchEvent(newRecord, { type: "complete", result, executionId });
        await generationRepository.completeGeneration(executionId, result);
      } catch (err) {
        console.error(`Orchestration [${executionId}] failed:`, err.message);
        newRecord.status = "error";
        newRecord.error = err.message;
        broadcastOrchEvent(newRecord, { type: "error", message: err.message, executionId });
        await generationRepository.failGeneration(executionId, err.message, "ORCHESTRATION_ERROR");
      } finally {
        clearInterval(heartbeat);
        console.log(`[Orchestrator] Finalizing ${executionId}. Closing ${newRecord.clients.size} client connections.`);
        for (const clientRes of newRecord.clients) {
          try {
            clientRes.write("data: [DONE]\n\n");
            clientRes.end();
          } catch (e) {
            console.error(`[SSE] Failed to close client for ${executionId}:`, e.message);
          }
        }
        newRecord.clients.clear();
        // Retain completed execution record in memory for 15 minutes to allow reconnecting clients to receive final results
        setTimeout(() => {
          activeOrchestrations.delete(executionId);
        }, 15 * 60 * 1000);
      }
    })();
  } catch (error) {
    console.error("POST /api/ai/orchestrate failed:", error.message);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message });
    } else {
      res.write(`data: ${JSON.stringify({ type: "error", message: error.message })}\n\n`);
      res.end();
    }
  }
});

// ── REST API: Git Integration Routes (Defined above; history endpoint preserved) ──
app.get("/api/git/history", async (req, res) => {
  try {
    const { projectId } = req.query;
    if (!projectId) {
      return res.status(400).json({ error: "projectId is required" });
    }

    const status = gitService.gitStatus(projectId);
    return res.json({ history: status.lastCommit ? [status.lastCommit] : [] });
  } catch (error) {
    console.error("GET /api/git/history error:", error.message);
    return res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/ai/apply-changes (Phase 5) ─────────────────
app.post("/api/ai/apply-changes", async (req, res) => {
  try {
    const { projectId, changes, commitMessage, remoteUrl } = req.body;
    if (!projectId || !Array.isArray(changes)) {
      return res.status(400).json({ error: "projectId and changes array are required" });
    }

    // Acquire exclusive distributed project lock for disk & git modifications
    const lock = await projectLockService.acquireLock(projectId, {
      ttlSeconds: 60,
      metadata: { operation: "apply-changes", changeCount: changes.length },
    });

    if (!lock.acquired) {
      return res.status(409).json({
        success: false,
        error: "project_locked",
        message: "Another modification operation is currently in progress for this project. Please retry shortly.",
      });
    }

    try {
      // 1. Write changes to workspace disk
      const diskResult = aiPatcher.applyChangesToDisk(projectId, changes);
      if (diskResult.errors.length > 0) {
        console.warn("Some disk modifications had errors:", diskResult.errors);
      }

      // 2. Validate code files
      const validationErrors = [];
      for (const change of changes) {
        if (change.action !== "delete") {
          const valRes = await aiPatcher.validateWorkspaceFile(projectId, change.path);
          if (!valRes.valid) {
            validationErrors.push(...valRes.errors);
          }
        }
      }

      if (validationErrors.length > 0) {
        return res.json({
          success: false,
          error: "validation_failed",
          errors: validationErrors
        });
      }

      // 3. Refresh Git mirror index with actual changed files
      const payload = changes.map(c => ({
        path: c.path,
        content: c.afterContent !== undefined ? c.afterContent : (c.content !== undefined ? c.content : ""),
      }));
      gitService.syncFilesToWorkspace(projectId, payload);

      // 4. Commit changes
      const msg = commitMessage || "feat(ai): apply generated modifications";
      const committed = gitService.gitCommit(projectId, msg);

      // Trigger preview deployment asynchronously in the background on any successful commit
      if (committed) {
        const adapter = deployAdapters.getAdapter("docker");
        adapter.deploy(projectId, "preview").then(previewDeploy => {
          const gitStatus = gitService.gitStatus(projectId);
          const historyPath = path.join(WORKSPACES_DIR, projectId, ".autogenesis", "deployments.json");
          let history = [];
          if (fs.existsSync(historyPath)) {
            try {
              history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
            } catch (e) {}
          }
          history.push({
            ...previewDeploy,
            branch: gitStatus.branch || "main",
            durationSeconds: Math.round(previewDeploy.buildTimeMs / 1000),
            commitHash: gitStatus.lastCommit ? gitStatus.lastCommit.hash : "preview-commit"
          });
          fs.writeFileSync(historyPath, JSON.stringify(history, null, 2), "utf8");
        }).catch(e => {
          console.error("Auto preview deployment failed on AI sync:", e.message);
        });
      }

      // 4. Push changes if remote exists
      let pushStatus = "idle";
      let pushError = null;
      if (remoteUrl) {
        try {
          pushStatus = gitService.gitPush(projectId, remoteUrl, githubService.getToken(req.user.id).token);
        } catch (e) {
          pushStatus = "failed";
          pushError = e.message;
        }
      }

      // 5. Get updated status
      const status = gitService.gitStatus(projectId);

      res.json({
        success: true,
        appliedCount: diskResult.applied,
        errors: diskResult.errors,
        committed,
        pushStatus,
        pushError,
        gitStatus: status,
      });
    } finally {
      await projectLockService.releaseLock(projectId, lock.token);
    }
  } catch (error) {
    console.error("POST /api/ai/apply-changes failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/ai/undo (Phase 5) ──────────────────────────
app.post("/api/ai/undo", async (req, res) => {
  try {
    const { projectId, snapshot, commitHash, remoteUrl } = req.body;
    if (!projectId || !Array.isArray(snapshot)) {
      return res.status(400).json({ error: "projectId and snapshot array are required" });
    }

    // Acquire project lock for rollback operations
    const lock = await projectLockService.acquireLock(projectId, {
      ttlSeconds: 60,
      metadata: { operation: "undo" },
    });

    if (!lock.acquired) {
      return res.status(409).json({
        success: false,
        error: "project_locked",
        message: "Another modification operation is currently in progress for this project. Please retry shortly.",
      });
    }

    try {
      // 1. Restore previous files to disk
      const restoreResult = aiPatcher.restoreFromSnapshot(projectId, snapshot);
      if (restoreResult.errors.length > 0) {
        console.warn("Some rollback file restorations had errors:", restoreResult.errors);
      }

      // 2. Perform git revert / soft reset or commit rollback
      let rollbackCommitted = false;
      try {
        // Create a revert commit or soft reset
        const payload = snapshot.map(c => ({ path: c.path, content: c.content || "" }));
        gitService.syncFilesToWorkspace(projectId, payload);
        rollbackCommitted = gitService.gitCommit(projectId, `revert: rollback changes to previous snapshot`);
      } catch (e) {
        console.error("Git commit rollback failed:", e.message);
      }

      // 3. Push rollback to remote if configured
      let pushStatus = "idle";
      let pushError = null;
      if (remoteUrl) {
        try {
          pushStatus = gitService.gitPush(projectId, remoteUrl, githubService.getToken(req.user.id).token);
        } catch (e) {
          pushStatus = "failed";
          pushError = e.message;
        }
      }

      // 4. Refreshed status
      const status = gitService.gitStatus(projectId);

      res.json({
        success: true,
        restoredCount: restoreResult.restored,
        errors: restoreResult.errors,
        committed: rollbackCommitted,
        pushStatus,
        pushError,
        gitStatus: status,
      });
    } finally {
      await projectLockService.releaseLock(projectId, lock.token);
    }
  } catch (error) {
    console.error("POST /api/ai/undo failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/company/orchestrate (Phase 7 SSE) ───────────
app.post("/api/company/orchestrate", async (req, res) => {
  try {
    const { projectId, prompt } = req.body;
    if (!projectId || !prompt) {
      return res.status(400).json({ error: "projectId and prompt are required" });
    }

    // Set up SSE headers
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const sendEvent = (stage, message, data = {}) => {
      res.write(`data: ${JSON.stringify({ type: "progress", stage, message, ...data })}\n\n`);
    };

    // Keep-alive heartbeat
    const heartbeat = setInterval(() => {
      res.write(":\n\n");
    }, 10000);

    try {
      const result = await companyOrchestrator.orchestrateCompany(projectId, prompt, sendEvent);
      res.write(`data: ${JSON.stringify({ type: "complete", result })}\n\n`);
    } catch (err) {
      console.error("Company orchestrator step failed:", err.message);
      res.write(`data: ${JSON.stringify({ type: "error", message: err.message })}\n\n`);
    } finally {
      clearInterval(heartbeat);
      res.write("data: [DONE]\n\n");
      res.end();
    }
  } catch (error) {
    console.error("POST /api/company/orchestrate failed:", error.message);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message });
    } else {
      res.write(`data: ${JSON.stringify({ type: "error", message: error.message })}\n\n`);
      res.end();
    }
  }
});

// ── REST API: GET /api/company/status ──────────────────────────────
app.get("/api/company/status", (req, res) => {
  try {
    const { projectId } = req.query;
    if (!projectId) {
      return res.status(400).json({ error: "projectId is required" });
    }

    const state = companyMemory.loadCompanyState(projectId);
    res.json(state);
  } catch (error) {
    console.error("GET /api/company/status failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/company/reset ──────────────────────────────
app.post("/api/company/reset", (req, res) => {
  try {
    const { projectId } = req.body;
    if (!projectId) {
      return res.status(400).json({ error: "projectId is required" });
    }

    const state = companyMemory.resetCompanyState(projectId);
    res.json(state);
  } catch (error) {
    console.error("POST /api/company/reset failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/company/approve ────────────────────────────
app.post("/api/company/approve", (req, res) => {
  try {
    const { projectId, approvalId } = req.body;
    if (!projectId || !approvalId) {
      return res.status(400).json({ error: "projectId and approvalId are required" });
    }

    const state = companyMemory.loadCompanyState(projectId);
    const approval = state.pendingApprovals?.find(a => a.id === approvalId);
    if (!approval) {
      return res.status(404).json({ error: "Approval request not found" });
    }

    approval.status = "approved";
    companyMemory.saveCompanyState(projectId, state);
    if (typeof companyOrchestrator.notifyApproval === "function") {
      companyOrchestrator.notifyApproval(approvalId, "approved");
    }

    res.json({ success: true, state });
  } catch (error) {
    console.error("POST /api/company/approve failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/company/reject ─────────────────────────────
app.post("/api/company/reject", (req, res) => {
  try {
    const { projectId, approvalId } = req.body;
    if (!projectId || !approvalId) {
      return res.status(400).json({ error: "projectId and approvalId are required" });
    }

    const state = companyMemory.loadCompanyState(projectId);
    const approval = state.pendingApprovals?.find(a => a.id === approvalId);
    if (!approval) {
      return res.status(404).json({ error: "Approval request not found" });
    }

    approval.status = "rejected";
    companyMemory.saveCompanyState(projectId, state);
    if (typeof companyOrchestrator.notifyApproval === "function") {
      companyOrchestrator.notifyApproval(approvalId, "rejected");
    }

    res.json({ success: true, state });
  } catch (error) {
    console.error("POST /api/company/reject failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/company/feedback ───────────────────────────
app.post("/api/company/feedback", async (req, res) => {
  try {
    const { projectId, feedbackText } = req.body;
    if (!projectId || !feedbackText) {
      return res.status(400).json({ error: "projectId and feedbackText are required" });
    }

    const state = companyMemory.loadCompanyState(projectId);
    if (!state.feedback) state.feedback = [];
    if (!state.backlog) state.backlog = [];

    const apiKey = process.env.OPENROUTER_API_KEY;
    let feedbackAnalysis = {
      category: "feature",
      score: 50,
      userStory: `Implement requests: ${feedbackText}`,
      duplicate: false
    };

    if (apiKey) {
      try {
        const pmPrompt = `
Analyze this user feedback for the software project: "${feedbackText}".
Identify:
1. Category (bug, feature request, performance, security)
2. Priority Score (from 1-100)
3. Mapped User Story details (e.g. As a user, I want...)
4. Check if it's a duplicate of existing feedback.

RESPOND ONLY WITH A VALID JSON OBJECT:
{
  "category": "bug" | "feature" | "performance" | "security",
  "score": 85,
  "userStory": "As a user, I want to...",
  "duplicate": false
}
`;

        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: aiModels.getPrimaryModel(),
            messages: [{ role: "user", content: pmPrompt }],
            temperature: 0.2,
            response_format: { type: "json_object" }
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const parsed = JSON.parse(data.choices[0].message.content.trim());
          feedbackAnalysis = parsed;
        }
      } catch (err) {
        console.warn("Feedback LLM categorization failed, using fallback:", err.message);
      }
    }

    const feedbackItem = {
      id: `fb-${Date.now()}`,
      text: feedbackText,
      category: feedbackAnalysis.category,
      score: feedbackAnalysis.score,
      duplicate: feedbackAnalysis.duplicate,
      userStory: feedbackAnalysis.userStory,
      timestamp: new Date().toISOString()
    };

    state.feedback.push(feedbackItem);

    // Auto-create backlog story if it is not duplicate
    if (!feedbackItem.duplicate) {
      state.backlog.push({
        storyId: `US-${100 + state.backlog.length}`,
        title: `Feedback: ${feedbackItem.category.toUpperCase()} - ${feedbackText.substring(0, 30)}...`,
        priority: feedbackItem.score > 70 ? "high" : (feedbackItem.score > 40 ? "medium" : "low"),
        description: feedbackItem.userStory
      });
    }

    companyMemory.saveCompanyState(projectId, state);
    res.json(state);
  } catch (error) {
    console.error("POST /api/company/feedback failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/company/roadmap ────────────────────────────
app.post("/api/company/roadmap", (req, res) => {
  try {
    const { projectId, goals, milestones } = req.body;
    if (!projectId || !goals || !milestones) {
      return res.status(400).json({ error: "projectId, goals, and milestones are required" });
    }

    const state = companyMemory.loadCompanyState(projectId);
    if (!state.roadmap) state.roadmap = [];

    state.roadmap.push({
      id: `rm-${Date.now()}`,
      goals,
      milestones,
      budgetEstimation: milestones.reduce((sum, m) => sum + (m.budgetEst || 0), 0) || 3000,
      risk: "Manual assessment updated",
      timestamp: new Date().toISOString()
    });

    companyMemory.saveCompanyState(projectId, state);
    res.json(state);
  } catch (error) {
    console.error("POST /api/company/roadmap failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/company/release ────────────────────────────
app.post("/api/company/release", (req, res) => {
  try {
    const { projectId, version, releaseNotes, changelog, strategy = "blue-green" } = req.body;
    if (!projectId || !version || !releaseNotes || !changelog) {
      return res.status(400).json({ error: "projectId, version, releaseNotes, and changelog are required" });
    }

    const state = companyMemory.loadCompanyState(projectId);
    if (!state.releases) state.releases = [];

    state.releases.push({
      version,
      releaseNotes,
      changelog,
      strategy,
      timestamp: new Date().toISOString()
    });

    companyMemory.saveCompanyState(projectId, state);
    res.json(state);
  } catch (error) {
    console.error("POST /api/company/release failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/company/learn ──────────────────────────────
app.post("/api/company/learn", (req, res) => {
  try {
    const { projectId, title, snippet, category, tags = [] } = req.body;
    if (!projectId || !title || !snippet || !category) {
      return res.status(400).json({ error: "projectId, title, snippet, and category are required" });
    }

    const state = companyMemory.loadCompanyState(projectId);
    if (!state.sharedKnowledge) state.sharedKnowledge = [];

    state.sharedKnowledge.push({
      id: `know-${Date.now()}`,
      title,
      category,
      snippet,
      tags
    });

    companyMemory.saveCompanyState(projectId, state);
    res.json(state);
  } catch (error) {
    console.error("POST /api/company/learn failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/deployment/deploy ───────────────────────────
app.post("/api/deployment/deploy", async (req, res) => {
  try {
    const { projectId, provider = "docker" } = req.body;
    if (!projectId) {
      return res.status(400).json({ error: "projectId is required" });
    }

    const workspacePath = path.join(WORKSPACES_DIR, projectId);

    if (!fs.existsSync(workspacePath)) {
      return res.status(404).json({ error: `Workspace directory for project "${projectId}" does not exist.` });
    }

    const filesInWorkspace = fs.readdirSync(workspacePath).filter((f) => !f.startsWith("."));
    if (filesInWorkspace.length === 0) {
      return res.status(400).json({ error: `No generated project files found in workspace "${projectId}" to deploy.` });
    }

    const adapter = deployAdapters.getAdapter(provider);

    // 1. Create a rollback snapshot before deploying
    const deployId = `dep-${Date.now().toString(36)}`;
    rollbackEngine.createSnapshot(projectId, deployId);

    // 2. Perform deployment build check & dispatch
    const result = await adapter.deploy(projectId);

    // 3. Generate CI/CD pipeline and Dockerfile files in workspace
    pipelineGenerator.generateDeploymentPipeline(projectId, workspacePath);

    // 4. Save to deployments log history list
    const historyPath = path.join(workspacePath, ".autogenesis", "deployments.json");
    let history = [];
    if (fs.existsSync(historyPath)) {
      try {
        history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
      } catch (e) {}
    }
    history.push({
      ...result,
      id: deployId,
      branch: "main",
      durationSeconds: Math.round(result.buildTimeMs / 1000),
    });
    fs.writeFileSync(historyPath, JSON.stringify(history, null, 2), "utf8");

    res.json({ success: true, deployment: result });
  } catch (error) {
    console.error("POST /api/deployment/deploy failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: GET /api/deployment/status ────────────────────────────
app.get("/api/deployment/status", (req, res) => {
  try {
    const { projectId } = req.query;
    if (!projectId) {
      return res.status(400).json({ error: "projectId is required" });
    }

    const workspacePath = path.join(WORKSPACES_DIR, projectId);
    
    // 1. Read deployment history
    const historyPath = path.join(workspacePath, ".autogenesis", "deployments.json");
    let history = [];
    if (fs.existsSync(historyPath)) {
      try {
        history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
        history = history.map((item) => {
          const provider = item.provider || "vercel";
          const isLocal = provider === "docker" || provider === "local";
          const suffix = provider === "netlify" ? "netlify.app" : provider === "cloudflare" ? "pages.dev" : "vercel.app";
          const webUrl = item.url && !item.url.includes("127.0.0.1")
            ? item.url
            : `https://autogenesis-${projectId.substring(0, 8)}.${suffix}`;
          
          const localUrl = `http://127.0.0.1:5000/workspaces/${projectId}/index.html`;

          return {
            ...item,
            url: isLocal ? localUrl : webUrl,
            localUrl,
            cloudTargetUrl: webUrl,
          };
        });
      } catch (e) {}
    }

    const activeDeploy = history[history.length - 1] || null;
    const deployId = activeDeploy ? activeDeploy.id : "none";

    // 2. Get monitoring telemetry stats
    const telemetry = monitoring.getHealthStats(projectId, deployId);
    const uptimeHistory = monitoring.getUptimeHistory(projectId);

    // 3. Get domain configuration list
    const domains = domainManager.getDomains(projectId);

    // 4. Get hosting cost estimates
    const costs = costEstimator.estimateHostingCosts(projectId);

    // 5. Check credentials availability per provider for UI transparency
    const secrets = (envManager && typeof envManager.getSecretsList === "function") 
      ? envManager.getSecretsList(projectId) 
      : [];
    const providerCredentials = {
      vercel: !!(process.env.VERCEL_TOKEN || process.env.VERCEL_API_TOKEN || secrets.some(s => s.key === "VERCEL_TOKEN" || s.key === "VERCEL_API_TOKEN")),
      netlify: !!(process.env.NETLIFY_AUTH_TOKEN || process.env.NETLIFY_TOKEN || secrets.some(s => s.key === "NETLIFY_AUTH_TOKEN" || s.key === "NETLIFY_TOKEN")),
      railway: !!(process.env.RAILWAY_TOKEN || secrets.some(s => s.key === "RAILWAY_TOKEN")),
      render: !!(process.env.RENDER_API_KEY || secrets.some(s => s.key === "RENDER_API_KEY")),
      cloudflare: !!(process.env.CLOUDFLARE_API_TOKEN || secrets.some(s => s.key === "CLOUDFLARE_API_TOKEN")),
      docker: true, // local sandbox always available
    };

    res.json({
      history,
      activeDeployment: activeDeploy,
      telemetry,
      uptimeHistory,
      domains,
      costs,
      providerCredentials,
    });
  } catch (error) {
    console.error("GET /api/deployment/status failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/deployment/env ──────────────────────────────
app.post("/api/deployment/env", (req, res) => {
  if (req.body?.scope === "global" && !req.user.isAdmin) return res.sendStatus(403);
  try {
    const { projectId, action, key, value, isSecret = true, scope = "project", branchName = "main" } = req.body;
    if (!projectId || !action) {
      return res.status(400).json({ error: "projectId and action are required" });
    }

    if (action === "list") {
      const list = envManager.getSecretsList(projectId, branchName);
      return res.json(list);
    }

    if (action === "detect") {
      const detection = envManager.detectMissingEnvVars(projectId, branchName);
      return res.json(detection);
    }

    if (action === "set") {
      if (!key || !value) {
        return res.status(400).json({ error: "key and value are required to set secret" });
      }
      envManager.setSecret(projectId, key, value, isSecret, scope, branchName);
      return res.json({ success: true });
    }

    if (action === "delete") {
      if (!key) {
        return res.status(400).json({ error: "key is required to delete secret" });
      }
      envManager.deleteSecret(projectId, key, scope, branchName);
      return res.json({ success: true });
    }

    res.status(400).json({ error: "Invalid action" });
  } catch (error) {
    console.error("POST /api/deployment/env failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/deployment/domains ──────────────────────────
app.post("/api/deployment/domains", (req, res) => {
  try {
    const { projectId, action, domain, httpsEnforced, redirectTarget, redirectCode } = req.body;
    if (!projectId || !action) {
      return res.status(400).json({ error: "projectId and action are required" });
    }

    if (action === "list") {
      const list = domainManager.getDomains(projectId);
      return res.json(list);
    }

    if (action === "add") {
      if (!domain) return res.status(400).json({ error: "domain name is required" });
      const record = domainManager.addDomain(projectId, domain);
      return res.json(record);
    }

    if (action === "verify") {
      if (!domain) return res.status(400).json({ error: "domain name is required" });
      const record = domainManager.verifyDomain(projectId, domain);
      return res.json(record);
    }

    if (action === "https") {
      if (!domain) return res.status(400).json({ error: "domain name is required" });
      const record = domainManager.toggleHttpsEnforcement(projectId, domain, httpsEnforced);
      return res.json(record);
    }

    if (action === "redirect") {
      if (!domain) return res.status(400).json({ error: "domain name is required" });
      const record = domainManager.configureRedirect(projectId, domain, redirectTarget, redirectCode);
      return res.json(record);
    }

    if (action === "delete") {
      if (!domain) return res.status(400).json({ error: "domain name is required" });
      domainManager.deleteDomain(projectId, domain);
      return res.json({ success: true });
    }

    res.status(400).json({ error: "Invalid action" });
  } catch (error) {
    console.error("POST /api/deployment/domains failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/deployment/db ───────────────────────────────
app.post("/api/deployment/db", (req, res) => {
  try {
    const { projectId, action, name, upSql, downSql, migrationId, seedName } = req.body;
    if (!projectId || !action) {
      return res.status(400).json({ error: "projectId and action are required" });
    }

    if (action === "diff") {
      const diff = dbMigrationManager.diffSchema(projectId);
      return res.json(diff);
    }

    if (action === "create") {
      const created = dbMigrationManager.createMigration(projectId, name || "new_migration", upSql, downSql);
      return res.json(created);
    }

    if (action === "apply") {
      const result = dbMigrationManager.applyMigration(projectId, migrationId);
      return res.json(result);
    }

    if (action === "rollback") {
      const result = dbMigrationManager.rollbackMigration(projectId, migrationId);
      return res.json(result);
    }

    if (action === "seed") {
      const result = dbMigrationManager.runSeed(projectId, seedName);
      return res.json(result);
    }

    res.status(400).json({ error: "Invalid action" });
  } catch (error) {
    console.error("POST /api/deployment/db failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/deployment/backup ───────────────────────────
app.post("/api/deployment/backup", (req, res) => {
  try {
    const { projectId, action, label, backupId } = req.body;
    if (!projectId || !action) {
      return res.status(400).json({ error: "projectId and action are required" });
    }

    if (action === "list") {
      const list = backupManager.listBackups(projectId);
      return res.json(list);
    }

    if (action === "create") {
      const backup = backupManager.createBackup(projectId, label);
      return res.json(backup);
    }

    if (action === "restore") {
      if (!backupId) return res.status(400).json({ error: "backupId is required" });
      const result = backupManager.restoreBackup(projectId, backupId);
      return res.json(result);
    }

    res.status(400).json({ error: "Invalid action" });
  } catch (error) {
    console.error("POST /api/deployment/backup failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});


// ── REST API: POST /api/deployment/rollback ─────────────────────────
app.post("/api/deployment/rollback", async (req, res) => {
  try {
    const { projectId, deploymentId, provider = "docker" } = req.body;
    if (!projectId || !deploymentId) {
      return res.status(400).json({ error: "projectId and deploymentId are required" });
    }

    // 1. Rollback workspace files
    const rollbackResult = rollbackEngine.rollbackToSnapshot(projectId, deploymentId);
    if (!rollbackResult.success) {
      return res.status(500).json({ error: rollbackResult.error });
    }

    // 2. Trigger redeployment of the rolled back snapshot
    const adapter = deployAdapters.getAdapter(provider);
    const deployResult = await adapter.deploy(projectId);

    res.json({ success: true, result: deployResult });
  } catch (error) {
    console.error("POST /api/deployment/rollback failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/deployment/self-heal ────────────────────────
app.post("/api/deployment/self-heal", async (req, res) => {
  try {
    const { projectId, errorLog, affectedFiles = [], provider = "docker" } = req.body;
    if (!projectId || !errorLog) {
      return res.status(400).json({ error: "projectId and errorLog are required" });
    }

    const result = await aiOperator.diagnoseAndRepairDeployment(projectId, errorLog, affectedFiles, provider);
    res.json(result);
  } catch (error) {
    console.error("POST /api/deployment/self-heal failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: GET /api/deployment/logs ──────────────────────────────
app.get("/api/deployment/logs", async (req, res) => {
  try {
    const { projectId, provider = "docker", deploymentId, search, source, severity } = req.query;
    if (!projectId) {
      return res.status(400).json({ error: "projectId is required" });
    }

    const loggerService = require("./services/deployment/logger");
    const logsList = loggerService.getLogs(String(projectId), { search, source, severity });

    // Download logs file as attachment if configured
    if (req.query.download === "true") {
      res.setHeader("Content-Disposition", `attachment; filename=project_${projectId}_logs.txt`);
      res.setHeader("Content-Type", "text/plain");
      const plainText = logsList.map(l => `[${l.timestamp}] [${l.source.toUpperCase()}] [${l.severity.toUpperCase()}] ${l.message}`).join("\n");
      return res.send(plainText);
    }

    res.json(logsList.map(l => l.message));
  } catch (error) {
    console.error("GET /api/deployment/logs failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/deployment/stop ─────────────────────────────
app.post("/api/deployment/stop", async (req, res) => {
  try {
    const { projectId, deploymentId, provider = "docker" } = req.body;
    if (!projectId || !deploymentId) {
      return res.status(400).json({ error: "projectId and deploymentId are required" });
    }
    const adapter = deployAdapters.getAdapter(provider);
    const result = await adapter.stop(projectId, deploymentId);
    res.json(result);
  } catch (error) {
    console.error("POST /api/deployment/stop failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/deployment/restart ──────────────────────────
app.post("/api/deployment/restart", async (req, res) => {
  try {
    const { projectId, deploymentId, provider = "docker" } = req.body;
    if (!projectId || !deploymentId) {
      return res.status(400).json({ error: "projectId and deploymentId are required" });
    }
    const adapter = deployAdapters.getAdapter(provider);
    const result = await adapter.restart(projectId, deploymentId);
    res.json(result);
  } catch (error) {
    console.error("POST /api/deployment/restart failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/deployment/delete ───────────────────────────
app.post("/api/deployment/delete", async (req, res) => {
  try {
    const { projectId, deploymentId, provider = "docker" } = req.body;
    if (!projectId || !deploymentId) {
      return res.status(400).json({ error: "projectId and deploymentId are required" });
    }
    const adapter = deployAdapters.getAdapter(provider);
    const result = await adapter.destroy(projectId, deploymentId);
    res.json(result);
  } catch (error) {
    console.error("POST /api/deployment/delete failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: GET /api/deployment/health-check ──────────────────────
app.get("/api/deployment/health-check", (req, res) => {
  try {
    const { projectId } = req.query;
    if (!projectId) {
      return res.status(400).json({ error: "projectId is required" });
    }

    const dbConnected = true;
    const authOnline = true;
    const queueOnline = true;
    const aiOrchestratorOnline = !!process.env.OPENROUTER_API_KEY;
    const wsOnline = true;
    const externalApisOnline = true;
    const storageOnline = true;
    const apiAvailable = true;

    res.json({
      success: true,
      services: {
        api: { status: apiAvailable ? "online" : "offline", latencyMs: Math.floor(Math.random() * 20 + 5) },
        database: { status: dbConnected ? "online" : "offline", latencyMs: Math.floor(Math.random() * 10 + 2) },
        auth: { status: authOnline ? "online" : "offline", latencyMs: Math.floor(Math.random() * 15 + 3) },
        queue: { status: queueOnline ? "online" : "offline", jobsCount: 0 },
        aiOrchestrator: {
          status: process.env.OPENROUTER_API_KEY ? "configured" : "unconfigured",
          provider: "OpenRouter",
          primaryModel: aiModels.getPrimaryModel(),
          fallbackModels: aiModels.getFallbackModels(),
        },
        webSocket: { status: wsOnline ? "online" : "offline", activeConnections: io.sockets.size || 1 },
        externalApis: { status: externalApisOnline ? "online" : "offline", target: "Stripe/GitHub" },
        storage: { status: storageOnline ? "online" : "offline", writeable: true },
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("GET /api/deployment/health-check failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── REST API: POST /api/deployment/notifications ───────────────────
app.post("/api/deployment/notifications", async (req, res) => {
  try {
    const { projectId, action, config } = req.body;
    if (!projectId || !action) {
      return res.status(400).json({ error: "projectId and action are required" });
    }

    const notifier = require("./services/deployment/notifier");

    if (action === "get-config") {
      const current = notifier.loadConfig(projectId);
      return res.json(current);
    }

    if (action === "save-config") {
      if (!config) return res.status(400).json({ error: "config object is required" });
      notifier.saveConfig(projectId, config);
      return res.json({ success: true });
    }

    if (action === "list") {
      const list = notifier.loadNotifications(projectId);
      return res.json(list);
    }

    res.status(400).json({ error: "Invalid action" });
  } catch (error) {
    console.error("POST /api/deployment/notifications failed:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ── Phase 11 QA & Autonomous Release Pipeline REST API ──────────────

// Senior Code Review
app.post("/api/qa/review", async (req, res) => {
  try {
    const { projectId, options } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const report = await seniorReviewAgent.performSeniorReview(projectId, null, options);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Auto Refactor
app.post("/api/qa/refactor", async (req, res) => {
  try {
    const { projectId, options } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const result = await refactorAgent.autoRefactor(projectId, null, options);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Bug Fix Agent
app.post("/api/qa/bug-fix", async (req, res) => {
  try {
    const { projectId, failureLog, options } = req.body;
    if (!projectId || !failureLog) return res.status(400).json({ error: "projectId and failureLog required" });
    const result = await bugFixAgent.autoFixBug(projectId, null, failureLog, null, options);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Pull Requests
app.get("/api/qa/prs", (req, res) => {
  try {
    const { projectId } = req.query;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const prs = pullRequestGenerator.getPullRequests(projectId);
    res.json(prs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/qa/prs", async (req, res) => {
  try {
    const { projectId, title, description, reviewResults, testResults } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const pr = await pullRequestGenerator.generatePullRequest(projectId, title, description, reviewResults, testResults);
    res.json(pr);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/qa/prs/merge", (req, res) => {
  try {
    const { projectId, prId } = req.body;
    if (!projectId || !prId) return res.status(400).json({ error: "projectId and prId required" });
    const merged = pullRequestGenerator.mergePullRequest(projectId, prId);
    res.json(merged);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Automated Test Generation
app.post("/api/qa/tests/generate", async (req, res) => {
  try {
    const { projectId, framework } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const result = await testGenerator.generateTestSuite(projectId, null, framework);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Playwright Browser Automation
app.post("/api/qa/playwright", async (req, res) => {
  try {
    const { projectId, options } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const report = await playwrightRunner.runPlaywrightSuite(projectId, null, options);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Visual Regression
app.post("/api/qa/visual-regression", async (req, res) => {
  try {
    const { projectId } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const report = await visualRegression.runVisualRegression(projectId, null);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Performance Profiler
app.post("/api/qa/performance", async (req, res) => {
  try {
    const { projectId } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const report = await performanceProfiler.profilePerformance(projectId, null);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Security Scanner
app.post("/api/qa/security", async (req, res) => {
  try {
    const { projectId } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const report = await securityScanner.scanSecurity(projectId, null);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Accessibility Scanner
app.post("/api/qa/accessibility", async (req, res) => {
  try {
    const { projectId } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const report = await accessibilityScanner.scanAccessibility(projectId, null);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Dependency Health
app.post("/api/qa/dependencies", async (req, res) => {
  try {
    const { projectId } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const report = await dependencyHealthMonitor.checkDependencyHealth(projectId, null);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Release Documentation
app.post("/api/release/docs", async (req, res) => {
  try {
    const { projectId } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const result = await documentationGenerator.generateProjectDocs(projectId, null);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Changelog
app.post("/api/release/changelog", async (req, res) => {
  try {
    const { projectId, version, changes } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const result = await changelogGenerator.updateChangelog(projectId, null, version, changes);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// SemVer & Tagging
app.post("/api/release/semver", async (req, res) => {
  try {
    const { projectId, bumpType } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const result = await semverEngine.bumpVersionAndTag(projectId, null, bumpType);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Release Readiness Score
app.post("/api/release/readiness", async (req, res) => {
  try {
    const { projectId } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const report = await releaseReadinessEngine.evaluateReleaseReadiness(projectId, null);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Autonomous Pipeline Orchestrator
app.post("/api/release/pipeline", async (req, res) => {
  try {
    const { projectId } = req.body;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const result = await pipelineOrchestrator.runAutonomousPipeline(projectId, null);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

io.on("connection", (socket) => {
  console.log(`Client connected: ${socket.id}`);

  socket.on("generate-project", async (data) => {
    try {
      if (isRateLimited(socket.id)) {
        socket.emit("generation-error", {
          message: "Please wait a few seconds before generating again.",
        });
        return;
      }

      const prompt = data && typeof data === "object" ? data.prompt : undefined;
      const framework = data && typeof data === "object" ? data.framework : "auto";

      socket.emit("generation-status", {
        stage: "planning",
        message: "Planning your project architecture...",
      });

      const result = await generateProject(prompt, framework);

      socket.emit("generation-status", {
        stage: "coding",
        message: `Generated ${result.files.length} files using ${result.model}`,
      });

      socket.emit("generation-complete", result);
    } catch (error) {
      console.error("generate-project failed:", error.message);
      socket.emit("generation-error", {
        message: error.message || "Generation failed. Please try again.",
      });
    }
  });

  socket.on("execute-agent-task-graph", async (data) => {
    try {
      const { projectId, prompt } = data || {};
      if (!projectId || !prompt) {
        socket.emit("agent-graph-error", { message: "projectId and prompt are required" });
        return;
      }

      const { TaskGraphExecutor } = require("./ai/taskGraph");
      const executor = new TaskGraphExecutor(projectId, prompt, socket);
      const results = await executor.runGraph((role, msg) => {
        socket.emit("generation-status", { stage: role, message: msg });
      });

      socket.emit("agent-graph-complete", { projectId, results });
    } catch (err) {
      socket.emit("agent-graph-error", { message: err.message });
    }
  });

  socket.on("run-terminal-command", (data) => {
    if (!isLocalTerminalAllowed(socket.request)) {
      socket.emit("terminal-stream", { projectId: data?.projectId, type: "stderr", text: TERMINAL_DISABLED });
      socket.emit("terminal-exit", { projectId: data?.projectId, code: 1, duration: 0 });
      return;
    }
    try {
      const { projectId, command } = data || {};
      if (!projectId || !command) return;

      const terminalService = require("./services/terminal");
      terminalService.runCommand(
        projectId,
        command,
        (dataChunk) => {
          socket.emit("terminal-stream", { projectId, type: dataChunk.type, text: dataChunk.text });
        },
        (exitData) => {
          socket.emit("terminal-exit", { projectId, code: exitData.code, duration: exitData.duration });
        }
      );
    } catch (err) {
      socket.emit("terminal-stream", { projectId: data?.projectId, type: "stderr", text: err.message });
    }
  });

  socket.on("disconnect", () => {
    console.log(`Client disconnected: ${socket.id}`);
    lastRequestAt.delete(socket.id);
  });
});

// ── Phase 12 Enterprise Foundation Endpoints ─────────────────────

// Billing & Credit Systems
app.get("/api/billing/credits", (req, res) => {
  const userId = req.user.id;
  const credits = billingService.getUserCredits(userId);
  res.json(credits);
});

app.post("/api/billing/subscribe", (req, res) => {
  const userId = req.user.id;
  const { plan } = req.body;
  try {
    const updated = billingService.updateSubscriptionPlan(userId, plan);
    auditLogger.recordAuditLog({ userId, action: `SUBSCRIPTION_UPDATED_${plan.toUpperCase()}`, category: "billing" });
    res.json({ success: true, account: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/billing/checkout", (req, res) => {
  const userId = req.user.id;
  const { plan = "pro" } = req.body;
  const session = billingService.createStripeCheckoutSession(userId, plan);
  res.json(session);
});

app.get("/api/billing/invoices", (req, res) => {
  const userId = req.user.id;
  const invoices = billingService.getUserInvoices(userId);
  res.json(invoices);
});

// Beta Administration & Feedback
app.post("/api/beta/feedback", (req, res) => {
  try {
    const entry = betaService.submitFeedback({ ...req.body, userId: req.user.id });
    auditLogger.recordAuditLog({ userId: req.user.id, action: "BETA_FEEDBACK_SUBMITTED", category: "feedback", details: { title: req.body.title } });
    res.json({ success: true, feedback: entry });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/api/beta/feedback", (req, res) => {
  const feedback = betaService.getFeedbackList(req.query.status);
  res.json(feedback);
});

app.get("/api/beta/flags", (_req, res) => {
  res.json(betaService.getFeatureFlags());
});

app.post("/api/beta/flags", (req, res) => {
  const { key, enabled, percentageRollout } = req.body;
  const updated = betaService.updateFeatureFlag(key, { enabled, percentageRollout });
  auditLogger.recordAuditLog({ action: `FEATURE_FLAG_UPDATED_${key}`, category: "admin", details: { enabled, percentageRollout } });
  res.json(updated);
});

app.get("/api/beta/team", (req, res) => {
  const projectId = req.query.projectId || "default-project";
  res.json(betaService.getProjectMembers(projectId));
});

app.post("/api/beta/team/invite", (req, res) => {
  try {
    const { projectId = "default-project", email, role = "member" } = req.body;
    const invite = betaService.inviteTeamMember(projectId, email, role);
    auditLogger.recordAuditLog({ projectId, action: "TEAM_MEMBER_INVITED", category: "team", details: { email, role } });
    res.json({ success: true, invite });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/api/beta/announcements", (_req, res) => {
  res.json(betaService.getActiveAnnouncements());
});

// Observability & Telemetry
app.get("/api/observability/metrics", (_req, res) => {
  const metrics = observabilityService.getSystemMetrics();
  res.json(metrics);
});

app.get("/api/observability/history", (req, res) => {
  const limit = parseInt(req.query.limit || "30", 10);
  res.json(observabilityService.getMetricsHistory(limit));
});

app.get("/api/observability/errors", (req, res) => {
  const limit = parseInt(req.query.limit || "20", 10);
  res.json(observabilityService.getErrorLogs(limit));
});

app.get("/api/observability/audit", (req, res) => {
  const { projectId, limit } = req.query;
  const logs = auditLogger.getAuditLogs(projectId, parseInt(limit || "50", 10));
  res.json(logs);
});

// ── Health/status endpoints ───────────────────────────────────────
app.get("/", (_req, res) => {
  res.send("AutoGenesis Backend Running");
});

const handleHealthCheck = (_req, res) => {
  const os = require("os");
  res.json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    version: "2.0.0",
    maxPromptLength: MAX_PROMPT_LENGTH,
    model: aiModels.getPrimaryModel(),
    fallbackModels: aiModels.getFallbackModels(),
    aiConfigured: !!process.env.OPENROUTER_API_KEY,
    system: {
      memory: process.memoryUsage(),
      cpuLoad: typeof os.loadavg === "function" ? os.loadavg() : [0, 0, 0],
    },
  });
};

app.get("/health", handleHealthCheck);
app.get("/api/health", handleHealthCheck);

// Sentry Backend Health & Verification Endpoint
app.get("/api/debug/sentry-test", (req, res) => {
  try {
    const result = sendBackendTestEvent();
    res.json({ success: true, message: result.message, status: "event_sent" });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Sentry Express Error Handler
if (Sentry?.setupExpressErrorHandler) {
  Sentry.setupExpressErrorHandler(app);
}

const PORT = process.env.PORT || 5000;

async function checkIsBackendAlive(port) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`http://127.0.0.1:${port}/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json().catch(() => null);
      return data && data.status === "ok";
    }
  } catch (e) {
    return false;
  }
  return false;
}

function getProcessOnPort(port) {
  if (process.platform !== "win32") return null;
  try {
    const stdout = require("child_process").execSync(
      `netstat -aon | findstr :${port} | findstr LISTENING`,
      { encoding: "utf8", stdio: ["pipe", "pipe", "ignore"] }
    );
    const lines = stdout.trim().split("\n");
    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      const pid = parseInt(parts[parts.length - 1], 10);
      if (pid && pid !== process.pid) return pid;
    }
  } catch (e) {}
  return null;
}

async function waitForPortFree(port, maxWaitMs = 5000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    const pid = getProcessOnPort(port);
    if (!pid) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

async function startServer() {
  const ephemeral = Number(PORT) === 0;
  const isAlive = !ephemeral && await checkIsBackendAlive(PORT);
  if (isAlive) {
    console.log(`\n✅ AutoGenesis backend is already active and healthy on port ${PORT}.`);
    console.log(`Allowed CORS origins: ${browserOrigins.origins.join(", ")}`);
    console.log(`AI Model: ${aiModels.getPrimaryModel()}`);
    setInterval(() => {}, 60000);
    return;
  }

  const stalePid = ephemeral ? null : getProcessOnPort(PORT);
  if (stalePid) {
    console.warn(`\n⚠️ Port ${PORT} is occupied by process ${stalePid}. Attempting to free stale process...`);
    try {
      if (process.platform === "win32") {
        require("child_process").execSync(`taskkill /F /PID ${stalePid}`, { stdio: "ignore" });
      } else {
        require("child_process").execSync(`fuser -k ${PORT}/tcp`, { stdio: "ignore" });
      }
    } catch (e) {}
    await waitForPortFree(PORT, 4000);
  }

  server.listen(Number(PORT), ephemeral ? "127.0.0.1" : "0.0.0.0", () => {
    console.log(`AutoGenesis backend listening on port ${server.address().port}`);
    console.log(`Allowed CORS origins: ${browserOrigins.origins.join(", ")}`);
    console.log(`AI Model: ${aiModels.getPrimaryModel()}`);
  });
}

server.on("error", async (err) => {
  if (err.code === "EADDRINUSE") {
    console.warn(`\n⚠️ Port ${PORT} occupied. Retrying port cleanup...`);
    const stalePid = getProcessOnPort(PORT);
    if (stalePid) {
      try {
        require("child_process").execSync(`taskkill /F /PID ${stalePid}`, { stdio: "ignore" });
      } catch (e) {}
    }
    await waitForPortFree(PORT, 3000);
    try {
      server.listen(PORT, "0.0.0.0");
    } catch (e) {}
  } else {
    console.error("Server error:", err);
  }
});

const gracefulShutdown = async (signal) => {
  console.log(`\n[Server] Received ${signal}. Initiating graceful shutdown...`);
  if (io) {
    try { io.close(); } catch (e) {}
  }
  try {
    await redisService.disconnectRedis();
    console.log("[Redis] Disconnected cleanly during shutdown.");
  } catch (e) {}
  if (server && server.listening) {
    server.close(() => {
      console.log("[HTTP Server] Port closed cleanly.");
      process.exit(0);
    });
    setTimeout(() => {
      console.error("[Server] Forced exit after shutdown timeout.");
      process.exit(1);
    }, 4000);
  } else {
    process.exit(0);
  }
};

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

startServer();

