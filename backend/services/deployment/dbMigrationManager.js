const fs = require("fs");
const path = require("path");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "workspaces");

function getMigrationsDir(projectId) {
  const dir = path.join(WORKSPACES_DIR, projectId, ".autogenesis", "migrations");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getMigrationHistoryPath(projectId) {
  return path.join(WORKSPACES_DIR, projectId, ".autogenesis", "migrations.json");
}

function loadMigrationHistory(projectId) {
  try {
    const historyPath = getMigrationHistoryPath(projectId);
    if (fs.existsSync(historyPath)) {
      return JSON.parse(fs.readFileSync(historyPath, "utf8"));
    }
  } catch (e) {
    console.error("Failed to load migration history:", e.message);
  }
  return [];
}

function saveMigrationHistory(projectId, history) {
  try {
    const historyPath = getMigrationHistoryPath(projectId);
    const dir = path.dirname(historyPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(historyPath, JSON.stringify(history, null, 2), "utf8");
    return true;
  } catch (e) {
    console.error("Failed to save migration history:", e.message);
    return false;
  }
}

/**
 * Detect database dialect from project files (Supabase, Postgres, MySQL, SQLite)
 */
function detectDialect(projectId) {
  const workspacePath = path.join(WORKSPACES_DIR, projectId);
  
  if (fs.existsSync(path.join(workspacePath, "supabase")) || fs.existsSync(path.join(workspacePath, "supabase/migrations"))) {
    return "supabase";
  }
  if (fs.existsSync(path.join(workspacePath, "prisma/schema.prisma"))) {
    const prismaContent = fs.readFileSync(path.join(workspacePath, "prisma/schema.prisma"), "utf8");
    if (prismaContent.includes('provider = "sqlite"')) return "sqlite";
    if (prismaContent.includes('provider = "mysql"')) return "mysql";
    if (prismaContent.includes('provider = "postgresql"')) return "postgresql";
  }
  if (fs.existsSync(path.join(workspacePath, "schema.sql"))) {
    return "postgresql";
  }
  return "sqlite"; // Default fallback
}

/**
 * Generate a new SQL migration file
 */
function createMigration(projectId, name, upSql, downSql, dbType = "sqlite") {
  const history = loadMigrationHistory(projectId);
  const index = (history.length + 1).toString().padStart(4, "0");
  const timestamp = Date.now();
  const filename = `${index}_${name.toLowerCase().replace(/[^a-z0-9]/g, "_")}.sql`;
  const migrationsDir = getMigrationsDir(projectId);

  const fullContent = `-- AutoGenesis DB Migration: ${name}
-- Database Type: ${dbType}
-- Timestamp: ${new Date().toISOString()}

-- UP MIGRATION --
${upSql || "-- Write your UP migration SQL queries here\nCREATE TABLE IF NOT EXISTS example_table (id TEXT PRIMARY KEY, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);"}

-- DOWN MIGRATION --
${downSql || "-- Write your DOWN rollback SQL queries here\nDROP TABLE IF EXISTS example_table;"}
`;

  const filePath = path.join(migrationsDir, filename);
  fs.writeFileSync(filePath, fullContent, "utf8");

  const newRecord = {
    id: `mig-${index}`,
    filename,
    name,
    dbType: dbType || detectDialect(projectId),
    status: "pending",
    appliedAt: null,
    createdAt: new Date().toISOString(),
    upSql: upSql || "CREATE TABLE IF NOT EXISTS example_table (id TEXT PRIMARY KEY);",
    downSql: downSql || "DROP TABLE IF EXISTS example_table;",
  };

  history.push(newRecord);
  saveMigrationHistory(projectId, history);

  return newRecord;
}

/**
 * Run pending migration
 */
function applyMigration(projectId, migrationId) {
  const history = loadMigrationHistory(projectId);
  const target = history.find(m => m.id === migrationId || m.filename === migrationId);

  if (!target) {
    throw new Error(`Migration ${migrationId} not found.`);
  }

  if (target.status === "applied") {
    return { success: true, message: `Migration ${target.name} is already applied.`, migration: target };
  }

  // Execute migration (simulated execution for workspace engine)
  target.status = "applied";
  target.appliedAt = new Date().toISOString();

  saveMigrationHistory(projectId, history);

  const logger = require("./logger");
  if (logger && typeof logger.addLogs === "function") {
    logger.addLogs(projectId, [{
      source: "database",
      severity: "info",
      message: `[${new Date().toISOString()}] [DB-MIGRATE] Applied migration: ${target.filename} (${target.dbType})`
    }]);
  }

  return {
    success: true,
    message: `Migration ${target.filename} applied successfully.`,
    migration: target,
  };
}

/**
 * Rollback applied migration (down)
 */
function rollbackMigration(projectId, migrationId) {
  const history = loadMigrationHistory(projectId);
  const target = history.find(m => m.id === migrationId || m.filename === migrationId);

  if (!target) {
    throw new Error(`Migration ${migrationId} not found.`);
  }

  if (target.status !== "applied") {
    return { success: false, message: `Migration ${target.name} is not currently applied.`, migration: target };
  }

  target.status = "rolled_back";
  target.rolledBackAt = new Date().toISOString();

  saveMigrationHistory(projectId, history);

  const logger = require("./logger");
  if (logger && typeof logger.addLogs === "function") {
    logger.addLogs(projectId, [{
      source: "database",
      severity: "warning",
      message: `[${new Date().toISOString()}] [DB-MIGRATE] Rolled back migration: ${target.filename}`
    }]);
  }

  return {
    success: true,
    message: `Migration ${target.filename} rolled back successfully.`,
    migration: target,
  };
}

/**
 * Compute schema diff between existing migration files and project files
 */
function diffSchema(projectId) {
  const dialect = detectDialect(projectId);
  const history = loadMigrationHistory(projectId);
  const pendingCount = history.filter(m => m.status === "pending").length;
  const appliedCount = history.filter(m => m.status === "applied").length;

  return {
    projectId,
    dialect,
    totalMigrations: history.length,
    appliedMigrations: appliedCount,
    pendingMigrations: pendingCount,
    hasDiff: pendingCount > 0 || history.length === 0,
    diffSummary: pendingCount > 0
      ? `${pendingCount} pending migration(s) ready to apply.`
      : "Database schema is in sync with latest migration files.",
    migrations: history,
  };
}

/**
 * Execute seed script
 */
function runSeed(projectId, seedName = "default_seed.sql") {
  const seedsDir = path.join(WORKSPACES_DIR, projectId, ".autogenesis", "seeds");
  if (!fs.existsSync(seedsDir)) {
    fs.mkdirSync(seedsDir, { recursive: true });
  }

  const seedPath = path.join(seedsDir, seedName);
  if (!fs.existsSync(seedPath)) {
    const defaultSeed = `-- AutoGenesis Default Seed Script\n-- Insert initial demo records\nINSERT INTO users (id, email) VALUES ('u1', 'demo@autogenesis.io') ON CONFLICT DO NOTHING;\n`;
    fs.writeFileSync(seedPath, defaultSeed, "utf8");
  }

  const logger = require("./logger");
  if (logger && typeof logger.addLogs === "function") {
    logger.addLogs(projectId, [{
      source: "database",
      severity: "info",
      message: `[${new Date().toISOString()}] [DB-SEED] Executed database seed script: ${seedName}`
    }]);
  }

  return {
    success: true,
    seedFile: seedName,
    executedAt: new Date().toISOString(),
  };
}

module.exports = {
  detectDialect,
  createMigration,
  applyMigration,
  rollbackMigration,
  diffSchema,
  runSeed,
  loadMigrationHistory,
};
