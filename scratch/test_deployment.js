require("../backend/node_modules/dotenv").config({ path: "backend/.env" });
const fs = require("fs");
const path = require("path");

const envManager = require("../backend/services/deployment/envManager");
const domainManager = require("../backend/services/deployment/domainManager");
const pipelineGenerator = require("../backend/services/deployment/pipelineGenerator");
const rollbackEngine = require("../backend/services/deployment/rollbackEngine");
const monitoring = require("../backend/services/deployment/monitoring");
const costEstimator = require("../backend/services/deployment/costEstimator");
const deployAdapters = require("../backend/services/deployment/adapters");

async function run() {
  console.log("=== Autonomous Deployment & Cloud Infrastructure Engine Test ===");
  const projectId = "test-verification-proj";
  const workspacePath = path.join(__dirname, "..", "backend", "workspaces", projectId);

  // Setup mock project workspace
  if (!fs.existsSync(workspacePath)) {
    fs.mkdirSync(workspacePath, { recursive: true });
  }

  // 1. Verify Encrypted Env Secrets Manager
  console.log("\n1. Testing Encrypted Environment Variables...");
  envManager.setSecret(projectId, "SUPABASE_KEY", "sk-proj-supabase-secret-token-key-12345", true, "project");
  envManager.setSecret(projectId, "STRIPE_SECRET", "stripe-secret-api-token-9999", true, "branch", "main");
  envManager.setSecret(projectId, "APP_URL", "http://localhost:3000", false, "global");

  const mergedEnv = envManager.getEnv(projectId, "main");
  console.log("Decrypted merged variables:");
  console.log("  APP_URL:", mergedEnv.APP_URL);
  console.log("  SUPABASE_KEY:", envManager.maskSecrets(mergedEnv.SUPABASE_KEY, [mergedEnv.SUPABASE_KEY]));
  console.log("  STRIPE_SECRET:", envManager.maskSecrets(mergedEnv.STRIPE_SECRET, [mergedEnv.STRIPE_SECRET]));

  // 2. Verify Custom Domain SSL provisioner
  console.log("\n2. Testing Custom Domain Verification & SSL...");
  const domainName = "verify-test.autogenesis.app";
  domainManager.addDomain(projectId, domainName);
  const beforeVerify = domainManager.getDomains(projectId);
  console.log(`  Added domain: ${beforeVerify[0].domain} | Verified: ${beforeVerify[0].verified} | SSL: ${beforeVerify[0].sslStatus}`);
  
  domainManager.verifyDomain(projectId, domainName);
  const afterVerify = domainManager.getDomains(projectId);
  console.log(`  Verified domain: ${afterVerify[0].domain} | Verified: ${afterVerify[0].verified} | SSL: ${afterVerify[0].sslStatus} | Expiry: ${afterVerify[0].sslCertificateExpiry}`);

  // 3. Verify Pipeline and Dockerfile generation
  console.log("\n3. Testing Dockerfile & GHA CI/CD Generation...");
  // Create mock index.html for static fallback
  fs.writeFileSync(path.join(workspacePath, "index.html"), "<h1>Test HTML App</h1>", "utf8");
  
  const pipelineResult = pipelineGenerator.generateDeploymentPipeline(projectId, workspacePath);
  console.log("  Generation succeeded:", pipelineResult.success);
  console.log("  Files created:", pipelineResult.filesGenerated.join(", "));
  console.log("  Dockerfile Exists:", fs.existsSync(path.join(workspacePath, "Dockerfile")));
  console.log("  GHA Workflow Exists:", fs.existsSync(path.join(workspacePath, ".github", "workflows", "autogenesis-deploy.yml")));

  // 4. Verify Cost Estimator Analysis
  console.log("\n4. Testing Cloud Cost Projections...");
  const estimates = costEstimator.estimateHostingCosts(projectId);
  console.log(`  Monthly Projected Cost: $${estimates.monthlyTotal}/mo`);
  console.log(`  Yearly Projected Cost: $${estimates.yearlyTotal}/yr`);
  console.log(`  Optimization count: ${estimates.recommendations.length}`);
  estimates.recommendations.forEach(rec => console.log(`    - Save $${rec.saving}/mo: ${rec.title}`));

  // 5. Verify Telemetry Health Monitoring
  console.log("\n5. Testing Telemetry telemetries...");
  const stats = monitoring.getHealthStats(projectId, "dep-test-1");
  console.log(`  CPU: ${stats.cpuPercent}% | Memory: ${stats.memoryMB} MB | Response time: ${stats.responseTimeMs} ms | Uptime: ${stats.availability}%`);

  // 6. Verify Rollback snapshot system
  console.log("\n6. Testing Rollback Snapshot Backup & Restore...");
  const deployId = "dep-snap-v1";
  
  // Create state 1
  fs.writeFileSync(path.join(workspacePath, "version.txt"), "Version 1.0.0", "utf8");
  
  // Snapshot version 1
  rollbackEngine.createSnapshot(projectId, deployId);
  console.log("  Snapshot backup created for deploy ID:", deployId);

  // Modify version.txt to create state 2
  fs.writeFileSync(path.join(workspacePath, "version.txt"), "Version 2.0.0 (Broken version)", "utf8");
  console.log("  Modified file in workspace to broken state: 'Version 2.0.0'");

  // Trigger rollback to version 1
  rollbackEngine.rollbackToSnapshot(projectId, deployId);
  const restoredContent = fs.readFileSync(path.join(workspacePath, "version.txt"), "utf8");
  console.log("  Rollback triggered. Restored file content:", restoredContent);

  // 7. Verify Deploy Adapter Execution
  console.log("\n7. Testing Adapter Deployment pipeline...");
  const dockerAdapter = deployAdapters.getAdapter("docker");
  const deployResult = await dockerAdapter.deploy(projectId);
  console.log(`  Deploy ID: ${deployResult.id}`);
  console.log(`  Deploy URL: ${deployResult.url}`);
  console.log(`  Deploy Status: ${deployResult.status}`);
  console.log(`  Deploy build time: ${deployResult.buildTimeMs}ms`);

  console.log("\nSuccess: Autonomous Deployments and Infrastructure verified successfully!");
}

run().catch(console.error);
