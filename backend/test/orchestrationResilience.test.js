const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const aiExecutor = require("../ai/executor");
const aiPlanner = require("../ai/planner");

test("AI Orchestrator Resilience & Autonomous Styling Engine", async (t) => {
  const testProjId = `test-style-${Date.now()}`;
  const testWorkspacePath = path.join(__dirname, "..", "workspaces", testProjId);
  fs.mkdirSync(testWorkspacePath, { recursive: true });

  // Seed an unstyled workspace simulating the user's girlfriend project
  fs.writeFileSync(
    path.join(testWorkspacePath, "index.html"),
    `<!DOCTYPE html>
<html>
<head><title>Miss You</title></head>
<body>
  <div class="hero"><h1>I Miss You</h1></div>
  <section class="hug-section">
    <button class="btn hug-btn" id="hugBtn">Give Me a Hug</button>
    <div class="hug-counter" id="hugCounter">0</div>
  </section>
  <div class="modal" id="loveLetterModal">
    <div class="modal-content">
      <button class="modal-close" id="closeModalBtn">&times;</button>
      <div class="letter-body"><p>My Dearest Love</p></div>
    </div>
  </div>
  <script src="script.js"></script>
</body>
</html>`
  );

  fs.writeFileSync(
    path.join(testWorkspacePath, "script.js"),
    `console.log("initial script");`
  );

  t.after(() => {
    try {
      fs.rmSync(testWorkspacePath, { recursive: true, force: true });
    } catch {}
  });

  await t.test("1. Autonomous Task Fallback creates style.css with animations and romantic theme", () => {
    const task = {
      title: "Enhance visual design and add colors and animations",
      description: "it is too plain, no animations no designs no colors, make it working and good looking",
      planGoal: "Enhance visual design",
    };

    const result = aiExecutor.generateAutonomousTaskExecution(testProjId, task, "edit");
    assert.equal(result.status, "success", "Autonomous execution should succeed");
    assert.ok(Array.isArray(result.files), "Files array must be returned");

    const cssFile = result.files.find((f) => f.path === "style.css");
    assert.ok(cssFile, "style.css must be generated");
    assert.ok(cssFile.content.includes("--rose-main") || cssFile.content.includes("radial-gradient"), "Romantic theme tokens present");
    assert.ok(cssFile.content.includes("@keyframes floatHeart") || cssFile.content.includes("heartsCanvas"), "Heart animation keyframes present");
    assert.ok(cssFile.content.includes(".hug-btn"), "Hug button styling present");
    assert.ok(cssFile.content.includes(".modal"), "Modal styling present");

    const htmlFile = result.files.find((f) => f.path === "index.html");
    assert.ok(htmlFile, "index.html must be updated to link style.css");
    assert.ok(htmlFile.content.includes('href="style.css"'), "style.css linked in head");

    const jsFile = result.files.find((f) => f.path === "script.js");
    assert.ok(jsFile, "script.js must be updated with interactive handlers");
    assert.ok(jsFile.content.includes("hugBtn"), "Hug button handler wired");
    assert.ok(jsFile.content.includes("loveLetterModal"), "Love letter modal handler wired");
  });

  await t.test("2. AI Planner fallback detects style requests and targets style.css", async () => {
    // When external LLM is offline or times out, planner should produce styling tasks
    const originalKey = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY; // simulate offline planner

    try {
      // should catch and return style task
      const plan = await aiPlanner.generateExecutionPlan(
        "it is too plain, no animations no designs no colors , make it working and good looking",
        "CONTEXT",
        "edit"
      );
      assert.ok(plan.tasks.length >= 1, "Planner fallback should return tasks");
      const styleTask = plan.tasks.find((t) => (t.filesToEdit || []).includes("style.css"));
      assert.ok(styleTask, "Style task must explicitly target style.css");
    } finally {
      if (originalKey) process.env.OPENROUTER_API_KEY = originalKey;
    }
  });
});
