const fs = require("fs");
const path = require("path");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "workspaces");

function getWorkspaceCompanyPath(projectId) {
  const autogenesisDir = path.join(WORKSPACES_DIR, projectId, ".autogenesis");
  if (!fs.existsSync(autogenesisDir)) {
    fs.mkdirSync(autogenesisDir, { recursive: true });
  }
  return path.join(autogenesisDir, "company.json");
}

/**
 * Returns the default structural state for a new autonomous company setup.
 */
function getDefaultCompanyState() {
  return {
    agents: {},
    messages: [],
    sharedMemory: {
      requirements: "",
      architecture: "",
      decisions: [],
      conventions: "Use TypeScript, follow Next.js app directory conventions, use functional React components, write descriptive commit messages.",
      userPreferences: "Sleek, modern UI, premium glassmorphism styling, responsive layouts, automated verification.",
      bugs: [],
      completedWork: [],
      pendingWork: [],
    },
    sprints: [],
    roadmap: [],
    backlog: [],
    blockers: [],
    releases: [],
    feedback: [],
    sharedKnowledge: [
      {
        id: "know-1",
        title: "Glassmorphism UI Template",
        category: "frontend",
        snippet: "background: rgba(255, 255, 255, 0.03); backdrop-filter: blur(12px); border: 1px solid rgba(255, 255, 255, 0.05);",
        tags: ["design", "css"]
      },
      {
        id: "know-2",
        title: "Secure RLS Supabase Pattern",
        category: "database",
        snippet: "CREATE POLICY \"Allow authenticated select\" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);",
        tags: ["security", "postgres"]
      }
    ],
    analytics: {
      companyOverview: {
        activeProjects: 3,
        activeAgents: 11,
        simulatedRevenue: 15400,
        totalCommits: 148,
        activeUsers: 245
      },
      engineeringMetrics: {
        buildSuccessRate: 98.4,
        testCoverage: 94.2,
        cycleTimeMs: 42000,
        technicalDebtHrs: 12.5
      },
      aiMetrics: {
        promptEfficiencyPercent: 92.5,
        agentProductivityPercent: 88.0,
        modelLatencyMs: 2450
      },
      businessMetrics: {
        monthlyRevenue: 15400,
        customerGrowthPct: 18.5,
        churnRatePct: 2.1,
        conversionPct: 4.8
      },
      infrastructureMetrics: {
        serverUsagePct: 48,
        databaseLoadPct: 35,
        apiLatencyMs: 148,
        storageUsagePct: 12
      }
    },
    observability: {
      totalTokensInput: 0,
      totalTokensOutput: 0,
      totalApiCost: 0,
      totalLatencyMs: 0,
      buildCount: 0,
      testCount: 0,
      testCoveragePercent: 100,
      successCount: 0,
      failureCount: 0,
    },
  };
}

/**
 * Loads company state from local disk workspace.
 */
function loadCompanyState(projectId) {
  const filePath = getWorkspaceCompanyPath(projectId);
  try {
    if (fs.existsSync(filePath)) {
      const fileData = fs.readFileSync(filePath, "utf8");
      return JSON.parse(fileData);
    }
  } catch (err) {
    console.error(`Failed to read company.json for project ${projectId}:`, err.message);
  }
  return getDefaultCompanyState();
}

/**
 * Saves company state to local disk workspace.
 */
function saveCompanyState(projectId, state) {
  const filePath = getWorkspaceCompanyPath(projectId);
  try {
    fs.writeFileSync(filePath, JSON.stringify(state, null, 2), "utf8");
    return true;
  } catch (err) {
    console.error(`Failed to write company.json for project ${projectId}:`, err.message);
    return false;
  }
}

/**
 * Reset company state on disk.
 */
function resetCompanyState(projectId) {
  const state = getDefaultCompanyState();
  saveCompanyState(projectId, state);
  return state;
}

/**
 * Helper to log message between agents.
 */
function addAgentMessage(projectId, { fromAgent, toAgent = "All", type = "chat", content }) {
  const state = loadCompanyState(projectId);
  const msgObj = {
    id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    fromId: fromAgent.id,
    fromName: fromAgent.name,
    fromRole: fromAgent.role,
    to: toAgent,
    type, // chat, task_assignment, code_review, build_result, decision, approval
    content,
    timestamp: new Date().toISOString(),
  };

  state.messages.push(msgObj);
  
  // Also add to history of the calling agent
  if (state.agents[fromAgent.id]) {
    state.agents[fromAgent.id].history.push({
      action: "send_message",
      details: { type, to: toAgent, contentSnippet: content.slice(0, 100) },
      timestamp: msgObj.timestamp,
    });
  }

  saveCompanyState(projectId, state);
  return msgObj;
}

/**
 * Helper to update shared memory components.
 */
function updateSharedMemory(projectId, key, value) {
  const state = loadCompanyState(projectId);
  state.sharedMemory[key] = value;
  saveCompanyState(projectId, state);
  return state.sharedMemory;
}

/**
 * Helper to increment observability metrics.
 */
function addObservabilityMetric(projectId, key, amount = 1) {
  const state = loadCompanyState(projectId);
  if (state.observability[key] !== undefined) {
    state.observability[key] += amount;
    saveCompanyState(projectId, state);
  }
}

module.exports = {
  loadCompanyState,
  saveCompanyState,
  resetCompanyState,
  addAgentMessage,
  updateSharedMemory,
  addObservabilityMetric,
};
