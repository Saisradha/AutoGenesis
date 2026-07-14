const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "..", "workspaces");
const GLOBAL_ENV_FILE = path.join(WORKSPACES_DIR, ".global_env.json");
const ENCRYPTION_KEY = process.env.AUTO_GENESIS_SECRET_KEY || "autogenesis-default-super-secret-key-32-chars!!"; // Must be 32 chars
const IV_LENGTH = 16;

/**
 * Encrypt text using AES-256-CBC.
 */
function encrypt(text) {
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(ENCRYPTION_KEY.substring(0, 32)), iv);
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString("hex") + ":" + encrypted.toString("hex");
  } catch (err) {
    console.error("Encryption failed:", err);
    return text;
  }
}

/**
 * Decrypt text using AES-256-CBC.
 */
function decrypt(text) {
  try {
    const textParts = text.split(":");
    const iv = Buffer.from(textParts.shift(), "hex");
    const encryptedText = Buffer.from(textParts.join(":"), "hex");
    const decipher = crypto.createDecipheriv("aes-256-cbc", Buffer.from(ENCRYPTION_KEY.substring(0, 32)), iv);
    let decrypted = decipher.update(encryptedText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted.toString();
  } catch (err) {
    // Return original text if not encrypted or decryption fails
    return text;
  }
}

function getProjectEnvPath(projectId) {
  const autogenesisDir = path.join(WORKSPACES_DIR, projectId, ".autogenesis");
  if (!fs.existsSync(autogenesisDir)) {
    fs.mkdirSync(autogenesisDir, { recursive: true });
  }
  return path.join(autogenesisDir, "env.json");
}

function loadJsonFile(filePath, defaultValue = {}) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    }
  } catch (err) {
    console.error(`Failed to load JSON file ${filePath}:`, err.message);
  }
  return defaultValue;
}

function saveJsonFile(filePath, data) {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
    return true;
  } catch (err) {
    console.error(`Failed to save JSON file ${filePath}:`, err.message);
    return false;
  }
}

/**
 * Get merged environment variables (Global -> Project -> Branch)
 */
function getEnv(projectId, branchName = "main") {
  const globalEnv = loadJsonFile(GLOBAL_ENV_FILE);
  const projectEnvFile = getProjectEnvPath(projectId);
  const projectEnv = loadJsonFile(projectEnvFile);

  const merged = {};

  // 1. Load global envs
  Object.keys(globalEnv).forEach(key => {
    merged[key] = decrypt(globalEnv[key].value);
  });

  // 2. Load project envs (overwrite global)
  if (projectEnv.project) {
    Object.keys(projectEnv.project).forEach(key => {
      merged[key] = decrypt(projectEnv.project[key].value);
    });
  }

  // 3. Load branch envs (overwrite project)
  if (projectEnv.branches && projectEnv.branches[branchName]) {
    Object.keys(projectEnv.branches[branchName]).forEach(key => {
      merged[key] = decrypt(projectEnv.branches[branchName][key].value);
    });
  }

  return merged;
}

/**
 * Set an environment variable.
 */
function setSecret(projectId, key, value, isSecret = true, scope = "project", branchName = "main") {
  const encryptedValue = isSecret ? encrypt(value) : value;
  const envObj = {
    value: encryptedValue,
    isSecret,
    updatedAt: new Date().toISOString(),
  };

  if (scope === "global") {
    const globalEnv = loadJsonFile(GLOBAL_ENV_FILE);
    globalEnv[key] = envObj;
    saveJsonFile(GLOBAL_ENV_FILE, globalEnv);
  } else {
    const projectEnvFile = getProjectEnvPath(projectId);
    const projectEnv = loadJsonFile(projectEnvFile, { project: {}, branches: {} });

    if (scope === "project") {
      projectEnv.project = projectEnv.project || {};
      projectEnv.project[key] = envObj;
    } else if (scope === "branch") {
      projectEnv.branches = projectEnv.branches || {};
      projectEnv.branches[branchName] = projectEnv.branches[branchName] || {};
      projectEnv.branches[branchName][key] = envObj;
    }

    saveJsonFile(projectEnvFile, projectEnv);
  }

  return true;
}

/**
 * Get raw/masked keys list for dashboard viewing (without revealing values)
 */
function getSecretsList(projectId, branchName = "main") {
  const globalEnv = loadJsonFile(GLOBAL_ENV_FILE);
  const projectEnvFile = getProjectEnvPath(projectId);
  const projectEnv = loadJsonFile(projectEnvFile, { project: {}, branches: {} });

  const list = [];

  const addToList = (envMap, scope, branch = "") => {
    if (!envMap) return;
    Object.keys(envMap).forEach(key => {
      list.push({
        key,
        scope,
        branch,
        isSecret: envMap[key].isSecret,
        updatedAt: envMap[key].updatedAt,
      });
    });
  };

  addToList(globalEnv, "global");
  addToList(projectEnv.project, "project");
  if (projectEnv.branches && projectEnv.branches[branchName]) {
    addToList(projectEnv.branches[branchName], "branch", branchName);
  }

  return list;
}

/**
 * Delete a variable.
 */
function deleteSecret(projectId, key, scope = "project", branchName = "main") {
  if (scope === "global") {
    const globalEnv = loadJsonFile(GLOBAL_ENV_FILE);
    delete globalEnv[key];
    saveJsonFile(GLOBAL_ENV_FILE, globalEnv);
  } else {
    const projectEnvFile = getProjectEnvPath(projectId);
    const projectEnv = loadJsonFile(projectEnvFile);

    if (scope === "project" && projectEnv.project) {
      delete projectEnv.project[key];
    } else if (scope === "branch" && projectEnv.branches && projectEnv.branches[branchName]) {
      delete projectEnv.branches[branchName][key];
    }

    saveJsonFile(projectEnvFile, projectEnv);
  }
  return true;
}

/**
 * Mask secret string occurrences in output text
 */
function maskSecrets(text, secretsArray = []) {
  if (!text) return "";
  let masked = text;
  secretsArray.forEach(secret => {
    if (secret && secret.length > 3) {
      const escaped = secret.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&");
      const reg = new RegExp(escaped, "g");
      const placeholder = secret.substring(0, 3) + "*".repeat(Math.max(5, secret.length - 3));
      masked = masked.replace(reg, placeholder);
    }
  });
  return masked;
}

module.exports = {
  getEnv,
  setSecret,
  getSecretsList,
  deleteSecret,
  maskSecrets,
};
