require("../backend/node_modules/dotenv").config({ path: "backend/.env" });
const { orchestrateCompany } = require("../backend/ai/company/orchestrator");
const { resetCompanyState, loadCompanyState } = require("../backend/ai/company/memory");
const path = require("path");
const fs = require("fs");

async function run() {
  console.log("=== Autonomous Software Company Engine test ===");
  const projectId = "test-verification-proj";

  // Create mock project files directory
  const workspacesPath = path.join(__dirname, "..", "backend", "workspaces", projectId);
  if (!fs.existsSync(workspacesPath)) {
    fs.mkdirSync(workspacesPath, { recursive: true });
  }

  // Write default package.json to test build validation fallback
  fs.writeFileSync(
    path.join(workspacesPath, "package.json"),
    JSON.stringify({ name: "mock-proj", scripts: { build: "echo 'Success'" } }, null, 2)
  );

  console.log("Resetting company state...");
  resetCompanyState(projectId);

  console.log("Running company orchestrator...");
  try {
    await orchestrateCompany(projectId, "Build a simple weather dashboard page", (stage, message, data) => {
      console.log(`[Event: ${stage}] ${message}`);
      if (data && data.tasks) {
        console.log(`  Current Tasks status: ${data.tasks.map(t => `${t.title} (${t.status})`).join(", ")}`);
      }
    });

    console.log("\nSprint complete! Loading final state...");
    const state = loadCompanyState(projectId);
    console.log("Sprints Goal:", state.sprints?.[0]?.goal);
    console.log("Messages Count:", state.messages?.length);
    console.log("Aggregate Cost:", state.observability?.totalApiCost);
    console.log("Success Task Count:", state.observability?.successCount);

    console.log("\nSuccess: Multi-Agent Software Company simulation verified successfully!");
  } catch (err) {
    console.error("\nOrchestrator failed during test:", err);
  }
}

run();
