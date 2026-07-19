const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const dbMigrationManager = require("./dbMigrationManager");
const backupManager = require("./backupManager");
const envManager = require("./envManager");
const domainManager = require("./domainManager");
const monitoring = require("./monitoring");
const pipelineGenerator = require("./pipelineGenerator");

const TEST_PROJECT = "phase12-unit-test";
const WORKSPACES_DIR = path.join(__dirname, "..", "..", "workspaces");
const testWorkspacePath = path.join(WORKSPACES_DIR, TEST_PROJECT);

test("Phase 12: Database Migration Manager", () => {
  if (!fs.existsSync(testWorkspacePath)) {
    fs.mkdirSync(testWorkspacePath, { recursive: true });
  }

  // 1. Create migration
  const migration = dbMigrationManager.createMigration(TEST_PROJECT, "add_users_table", "CREATE TABLE users (id TEXT);", "DROP TABLE users;");
  assert.ok(migration.id);
  assert.strictEqual(migration.name, "add_users_table");
  assert.strictEqual(migration.status, "pending");

  // 2. Apply migration
  const applied = dbMigrationManager.applyMigration(TEST_PROJECT, migration.id);
  assert.ok(applied.success);
  assert.strictEqual(applied.migration.status, "applied");

  // 3. Rollback migration
  const rolledBack = dbMigrationManager.rollbackMigration(TEST_PROJECT, migration.id);
  assert.ok(rolledBack.success);
  assert.strictEqual(rolledBack.migration.status, "rolled_back");

  // 4. Schema diff
  const diff = dbMigrationManager.diffSchema(TEST_PROJECT);
  assert.strictEqual(diff.projectId, TEST_PROJECT);
});

test("Phase 12: Backup & Recovery Engine", () => {
  // 1. Create backup
  const backup = backupManager.createBackup(TEST_PROJECT, "unit_test");
  assert.ok(backup.id);
  assert.strictEqual(backup.label, "unit_test");

  // 2. List backups
  const list = backupManager.listBackups(TEST_PROJECT);
  assert.ok(list.length >= 1);

  // 3. Restore backup
  const restored = backupManager.restoreBackup(TEST_PROJECT, backup.id);
  assert.ok(restored.success);
  assert.strictEqual(restored.restoredBackupId, backup.id);
});

test("Phase 12: AI Environment Variable Detector", () => {
  fs.writeFileSync(path.join(testWorkspacePath, "index.js"), 'const key = process.env.OPENAI_API_KEY;', "utf8");
  const detection = envManager.detectMissingEnvVars(TEST_PROJECT);
  assert.strictEqual(detection.projectId, TEST_PROJECT);
  assert.ok(detection.totalDetected > 0);
});

test("Phase 12: Domain HTTPS & Redirect Configuration", () => {
  const domainName = `test-${Date.now()}.autogenesis.sh`;
  const domain = domainManager.addDomain(TEST_PROJECT, domainName);
  assert.strictEqual(domain.domain, domainName);

  const verified = domainManager.verifyDomain(TEST_PROJECT, domainName);
  assert.strictEqual(verified.verified, true);
  assert.strictEqual(verified.sslStatus, "active");

  const updatedHttps = domainManager.toggleHttpsEnforcement(TEST_PROJECT, domainName, true);
  assert.strictEqual(updatedHttps.httpsEnforced, true);
});

test("Phase 12: Multi-Pipeline Generator", () => {
  const result = pipelineGenerator.generateDeploymentPipeline(TEST_PROJECT, testWorkspacePath);
  assert.ok(result.success);
  assert.ok(result.filesGenerated.length >= 8);
});
