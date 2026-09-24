const test = require("node:test");
const assert = require("node:assert/strict");

const billingService = require("./billingService");
const betaService = require("./betaService");
const observabilityService = require("./observabilityService");
const auditLogger = require("../middleware/auditLogger");
const { createRateLimiter } = require("../middleware/rateLimiter");

test("Phase 12 Enterprise - Billing & Credits System", () => {
  const credits = billingService.getUserCredits("test-user-p12");
  assert.equal(credits.subscriptionTier, "free");
  assert.equal(credits.monthlyCredits, 500);

  const deduct = billingService.deductUserCredits("test-user-p12", 50);
  assert.equal(deduct.success, true);
  assert.equal(deduct.remainingCredits, 450);

  const upgraded = billingService.updateSubscriptionPlan("test-user-p12", "pro");
  assert.equal(upgraded.subscriptionTier, "pro");
  assert.equal(upgraded.monthlyCredits, 2000);

  const invoices = billingService.getUserInvoices("test-user-p12");
  assert.equal(invoices.length, 1);
  assert.equal(invoices[0].amountCents, 2900);
});

test("Phase 12 Enterprise - Beta Feedback & Feature Flags", () => {
  const feedback = betaService.submitFeedback({
    userId: "u-123",
    projectId: "p-456",
    type: "feature",
    rating: 5,
    title: "Support Dark Glassmorphism",
    description: "Please enable glassmorphic UI."
  });

  assert.equal(feedback.title, "Support Dark Glassmorphism");
  assert.equal(feedback.status, "open");

  const flags = betaService.getFeatureFlags();
  assert.ok(flags.length >= 4);

  const updatedFlag = betaService.updateFeatureFlag("ai_orchestrator_v2", { enabled: true, percentageRollout: 100 });
  assert.equal(updatedFlag.enabled, true);

  const team = betaService.getProjectMembers("p-456");
  assert.ok(team.length >= 2);

  const invite = betaService.inviteTeamMember("p-456", "new-dev@autogenesis.io", "member");
  assert.equal(invite.email, "new-dev@autogenesis.io");
});

test("Phase 12 Enterprise - Observability & Telemetry", () => {
  const metrics = observabilityService.getSystemMetrics();
  assert.ok(metrics.cpuUsagePercent >= 0);
  assert.ok(metrics.memory.totalMB > 0);

  observabilityService.recordLatency(120);
  observabilityService.recordError(new Error("Test runtime failure"), { route: "/api/ai" });

  const errors = observabilityService.getErrorLogs();
  assert.equal(errors.length, 1);
  assert.equal(errors[0].message, "Test runtime failure");

  auditLogger.recordAuditLog({
    projectId: "p-456",
    userId: "u-123",
    action: "DESTRUCTIVE_ACTION_TEST",
    category: "security"
  });

  const audit = auditLogger.getAuditLogs("p-456");
  assert.ok(audit.length >= 1);
  assert.equal(audit[0].action, "DESTRUCTIVE_ACTION_TEST");
});

test("Phase 12 Enterprise - Rate Limiter Middleware", async () => {
  const limiter = createRateLimiter({ windowMs: 1000, max: 2, scope: "phase12_test" });
  const req = { ip: "127.0.0.1", headers: {} };
  let statusCode = 200;
  let jsonBody = null;
  const res = {
    setHeader: () => {},
    status: (code) => { statusCode = code; return res; },
    json: (data) => { jsonBody = data; return res; }
  };
  let calledNext = false;

  await limiter(req, res, () => { calledNext = true; });
  assert.equal(calledNext, true);

  calledNext = false;
  await limiter(req, res, () => { calledNext = true; });
  assert.equal(calledNext, true);

  calledNext = false;
  await limiter(req, res, () => { calledNext = true; });
  assert.equal(calledNext, false);
  assert.equal(statusCode, 429);
});
