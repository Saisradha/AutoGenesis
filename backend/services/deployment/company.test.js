const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "workspaces");
const testProjectId = "test-project-100";
const testWorkspacePath = path.join(WORKSPACES_DIR, testProjectId);

// Helper to set up test workspace files
function setupTestWorkspace() {
  if (!fs.existsSync(testWorkspacePath)) {
    fs.mkdirSync(testWorkspacePath, { recursive: true });
  }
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

test("Company Model - Initial State with Expanded Fields", () => {
  const { resetCompanyState, loadCompanyState } = require("../../ai/company/memory");
  
  const state = resetCompanyState(testProjectId);
  assert.ok(state.roadmap);
  assert.ok(state.backlog);
  assert.ok(state.releases);
  assert.ok(state.feedback);
  assert.ok(state.sharedKnowledge);
  assert.ok(state.analytics);

  const loaded = loadCompanyState(testProjectId);
  assert.equal(loaded.analytics.companyOverview.activeProjects, 3);
  assert.equal(loaded.analytics.aiMetrics.promptEfficiencyPercent, 92.5);
});

test("Feedback Pipeline - Category scoring and backlog creation", () => {
  const { loadCompanyState, saveCompanyState } = require("../../ai/company/memory");
  
  const state = loadCompanyState(testProjectId);
  state.feedback = [];
  state.backlog = [];

  const feedbackText = "We need an optimized database cache to decrease latency under heavy load";
  const feedbackItem = {
    id: "fb-test-1",
    text: feedbackText,
    category: "performance",
    score: 85,
    duplicate: false,
    userStory: "As a developer, I want to cache queries to reduce backend latency",
    timestamp: new Date().toISOString()
  };

  state.feedback.push(feedbackItem);

  if (!feedbackItem.duplicate) {
    state.backlog.push({
      storyId: "US-101",
      title: `Feedback: ${feedbackItem.category.toUpperCase()} - ${feedbackText.substring(0, 30)}...`,
      priority: feedbackItem.score > 70 ? "high" : "medium",
      description: feedbackItem.userStory
    });
  }

  saveCompanyState(testProjectId, state);
  
  const updated = loadCompanyState(testProjectId);
  assert.equal(updated.feedback.length, 1);
  assert.equal(updated.backlog.length, 1);
  assert.equal(updated.backlog[0].storyId, "US-101");
  assert.equal(updated.backlog[0].priority, "high");
});

test("CEO & Release Pipeline - Roadmaps and version release logs", () => {
  const { loadCompanyState, saveCompanyState } = require("../../ai/company/memory");
  
  const state = loadCompanyState(testProjectId);
  state.roadmap = [];
  state.releases = [];

  // Simulate CEO Milestone Vision
  state.roadmap.push({
    id: "rm-test-1",
    goals: ["Build authentication portal"],
    milestones: [
      { name: "Auth schema design", target: "Q1", status: "completed", budgetEst: 800, risk: "low" },
      { name: "Frontend routes login page", target: "Q1", status: "pending", budgetEst: 1200, risk: "medium" }
    ],
    budgetEstimation: 2000,
    risk: "Medium project risk profile",
    timestamp: new Date().toISOString()
  });

  // Simulate Release Manager SemVer Bump
  state.releases.push({
    version: "1.1.0",
    releaseNotes: "Integrated Supabase session token storage and logins screens",
    changelog: ["- Added login components", "- Implemented proxy backend middleware"],
    strategy: "blue-green",
    timestamp: new Date().toISOString()
  });

  saveCompanyState(testProjectId, state);
  
  const updated = loadCompanyState(testProjectId);
  assert.equal(updated.roadmap.length, 1);
  assert.equal(updated.roadmap[0].budgetEstimation, 2000);
  assert.equal(updated.releases.length, 1);
  assert.equal(updated.releases[0].version, "1.1.0");
  assert.equal(updated.releases[0].strategy, "blue-green");
});

test("Continuous Learning - Knowledge sharing cache templates", () => {
  const { loadCompanyState, saveCompanyState } = require("../../ai/company/memory");
  
  const state = loadCompanyState(testProjectId);
  state.sharedKnowledge = [];

  state.sharedKnowledge.push({
    id: "know-test-1",
    title: "Vite Proxy Server",
    category: "devops",
    snippet: "proxy: { '/api': 'http://localhost:5000' }",
    tags: ["vite", "devops"]
  });

  saveCompanyState(testProjectId, state);
  
  const updated = loadCompanyState(testProjectId);
  assert.equal(updated.sharedKnowledge.length, 1);
  assert.equal(updated.sharedKnowledge[0].title, "Vite Proxy Server");
  assert.equal(updated.sharedKnowledge[0].category, "devops");
});
