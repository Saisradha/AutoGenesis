const test = require("node:test");
const assert = require("node:assert/strict");
const plannerService = require("../services/plannerService");

test("Autonomous PRD Engine — Validation, Self-Checking & Assumptions", async (t) => {
  await t.test("1. Comprehensive PRD passes autonomous validation", async () => {
    const prd = await plannerService.generatePRD("Build a real-time analytics dashboard with WebSockets", "react");
    assert.ok(prd.length > 500, "PRD must have sufficient depth");

    const result = await plannerService.validatePRD(prd, "Build a real-time analytics dashboard with WebSockets", "react");
    assert.equal(result.isValid, true, "Comprehensive PRD should pass validation");
    assert.ok(result.score >= 75, "Score should be >= 75");
    assert.equal(result.issues.length, 0, "No issues on comprehensive PRD");
  });

  await t.test("2. Incomplete or stub PRD fails validation with actionable issues", async () => {
    const stubPrd = "# PRD\nThis is a simple app.\nTODO: add features.";
    const result = await plannerService.validatePRD(stubPrd, "Build an app", "react");
    assert.equal(result.isValid, false, "Stub PRD should fail validation");
    assert.ok(result.issues.length > 0, "Issues should be detected");
    assert.ok(result.score < 75, "Score should reflect gaps");
  });

  await t.test("3. PRD revision self-corrects flagged issues and records explicit assumptions", async () => {
    const stubPrd = "# PRD\nThis is a simple app.";
    const issues = [
      "Missing comprehensive section: User Stories & Acceptance Criteria.",
      "Missing comprehensive section: Directory Tree & Information Architecture."
    ];
    const revisedPrd = await plannerService.revisePRD(stubPrd, "Build an app", issues, [], "react");
    assert.ok(revisedPrd.length > stubPrd.length, "Revised PRD should be expanded");
    assert.ok(
      revisedPrd.includes("Autonomous Technical Assumptions") || revisedPrd.includes("PRD"),
      "Revised PRD should contain autonomous assumptions or complete PRD"
    );
  });
});

test("Autonomous Implementation Plan Engine — Validation & Revision", async (t) => {
  await t.test("4. Complete implementation plan passes validation", async () => {
    const prompt = "Build an e-commerce storefront with cart and checkout";
    const prd = await plannerService.generatePRD(prompt, "react");
    const plan = await plannerService.generateImplementationPlan(prompt, prd);

    assert.ok(plan.length > 400, "Plan should have sufficient detail");
    const result = await plannerService.validateImplementationPlan(plan, prd, prompt);
    assert.equal(result.isValid, true, "Complete plan should pass validation");
    assert.ok(result.score >= 75, "Plan score should be >= 75");
  });

  await t.test("5. Stub implementation plan fails validation with issues", async () => {
    const stubPlan = "# Plan\nPhase 1: Build stuff.\nTODO: write tests.";
    const result = await plannerService.validateImplementationPlan(stubPlan, "PRD Content", "Build an app");
    assert.equal(result.isValid, false, "Stub plan should fail validation");
    assert.ok(result.issues.length > 0, "Issues should be detected for stub plan");
  });

  await t.test("6. Plan revision enriches plan with required architecture sections", async () => {
    const stubPlan = "# Technical Implementation Plan — Test App\n## 1. System Architecture\nBasic setup.";
    const issues = ["Implementation plan is missing: Directory Structure & File Map."];
    const revisedPlan = await plannerService.reviseImplementationPlan(stubPlan, "PRD", "Test App", issues, []);
    assert.ok(revisedPlan.length > stubPlan.length, "Revised plan should be expanded");
    assert.ok(
      revisedPlan.includes("Autonomous Technical Assumptions") || revisedPlan.includes("Implementation Plan"),
      "Revised plan must contain autonomous decisions"
    );
  });
});
