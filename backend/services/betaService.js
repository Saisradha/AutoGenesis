// Public Beta Administration & Team Collaboration Service

const feedbackStore = [];
const teamMembersStore = new Map();
const featureFlagsStore = new Map([
  ["ai_orchestrator_v2", { key: "ai_orchestrator_v2", name: "AI Orchestrator V2", enabled: true, percentageRollout: 100 }],
  ["cloud_deployments", { key: "cloud_deployments", name: "Cloud Deployments Hub", enabled: true, percentageRollout: 100 }],
  ["enterprise_git", { key: "enterprise_git", name: "Enterprise Git & Diff Tooling", enabled: true, percentageRollout: 100 }],
  ["usage_billing", { key: "usage_billing", name: "SaaS Usage Billing", enabled: true, percentageRollout: 100 }]
]);

const announcementsStore = [
  {
    id: "ann-1",
    title: "AutoGenesis Public Beta Phase 12 Live!",
    content: "Welcome to AutoGenesis Enterprise Edition. Enjoy high-speed AI task orchestration and multi-provider cloud deployments.",
    severity: "info",
    active: true,
    createdAt: new Date().toISOString()
  }
];

// Feedback Operations
function submitFeedback({ userId = "user-1", projectId, type = "general", rating = 5, title, description, attachments = [] }) {
  if (!title || !description) {
    throw new Error("Feedback title and description are required.");
  }
  const entry = {
    id: `fb-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    userId,
    projectId: projectId || "global",
    type,
    rating,
    title,
    description,
    attachments,
    status: "open",
    createdAt: new Date().toISOString()
  };
  feedbackStore.unshift(entry);
  return entry;
}

function getFeedbackList(status = null) {
  if (!status) return feedbackStore;
  return feedbackStore.filter(f => f.status === status);
}

// Feature Flags Operations
function getFeatureFlags() {
  return Array.from(featureFlagsStore.values());
}

function updateFeatureFlag(key, { enabled, percentageRollout }) {
  if (!featureFlagsStore.has(key)) {
    featureFlagsStore.set(key, { key, name: key, enabled: true, percentageRollout: 100 });
  }
  const flag = featureFlagsStore.get(key);
  if (enabled !== undefined) flag.enabled = enabled;
  if (percentageRollout !== undefined) flag.percentageRollout = percentageRollout;
  return flag;
}

function isFeatureEnabled(key) {
  const flag = featureFlagsStore.get(key);
  return flag ? flag.enabled : true;
}

// Team & RBAC Operations
function getProjectMembers(projectId = "default-project") {
  if (!teamMembersStore.has(projectId)) {
    teamMembersStore.set(projectId, [
      { id: "mem-1", email: "owner@autogenesis.io", role: "owner", status: "active", joinedAt: new Date().toISOString() },
      { id: "mem-2", email: "lead-dev@autogenesis.io", role: "admin", status: "active", joinedAt: new Date().toISOString() }
    ]);
  }
  return teamMembersStore.get(projectId);
}

function inviteTeamMember(projectId = "default-project", email, role = "member") {
  const members = getProjectMembers(projectId);
  if (members.some(m => m.email === email)) {
    throw new Error("User with this email is already a member or invited.");
  }
  const newMember = {
    id: `mem-${Date.now()}`,
    email,
    role,
    status: "invited",
    inviteToken: `inv_${Math.random().toString(36).substring(2, 10)}`,
    joinedAt: new Date().toISOString()
  };
  members.push(newMember);
  return newMember;
}

function removeTeamMember(projectId = "default-project", memberId) {
  const members = getProjectMembers(projectId);
  const updated = members.filter(m => m.id !== memberId && m.role !== "owner");
  teamMembersStore.set(projectId, updated);
  return updated;
}

// Announcements
function getActiveAnnouncements() {
  return announcementsStore.filter(a => a.active);
}

module.exports = {
  submitFeedback,
  getFeedbackList,
  getFeatureFlags,
  updateFeatureFlag,
  isFeatureEnabled,
  getProjectMembers,
  inviteTeamMember,
  removeTeamMember,
  getActiveAnnouncements
};
