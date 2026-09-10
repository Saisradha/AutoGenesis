const crypto = require("crypto");
const { execSync } = require("child_process");
const path = require("path");
const fs = require("fs");

const WORKSPACES_DIR = path.join(__dirname, "..", "workspaces");

function getKeyBuffer() {
  const key = process.env.ENCRYPTION_KEY;
  if (!key || key.trim().length < 32) {
    throw new Error("FATAL: ENCRYPTION_KEY is required and must be at least 32 characters long.");
  }
  return crypto.scryptSync(key.trim(), "autogenesis_secure_salt_2026", 32);
}

// Token Store (In-memory + Persisted to disk)
const TOKEN_STORE_FILE = path.join(__dirname, "..", "data", "tokens.json");

function ensureDataDir() {
  const dir = path.dirname(TOKEN_STORE_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(TOKEN_STORE_FILE)) fs.writeFileSync(TOKEN_STORE_FILE, "{}", "utf8");
}

function encrypt(text) {
  if (!text) return "";
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKeyBuffer(), iv);
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");
  return `${iv.toString("hex")}:${authTag}:${encrypted}`;
}

function decrypt(cipherText) {
  if (!cipherText) return "";
  try {
    const parts = cipherText.split(":");
    if (parts.length !== 3) return cipherText; // Fallback if plain text
    const iv = Buffer.from(parts[0], "hex");
    const authTag = Buffer.from(parts[1], "hex");
    const encrypted = parts[2];
    const decipher = crypto.createDecipheriv("aes-256-gcm", getKeyBuffer(), iv);
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(encrypted, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
  } catch (e) {
    console.warn("Token decryption warning:", e.message);
    return cipherText;
  }
}

function saveToken(userId, token, userInfo = {}) {
  ensureDataDir();
  try {
    const data = JSON.parse(fs.readFileSync(TOKEN_STORE_FILE, "utf8") || "{}");
    data[userId || "default"] = {
      token: encrypt(token),
      userInfo,
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(TOKEN_STORE_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch (e) {
    console.error("Failed to save token:", e.message);
  }
}

function getToken(userId = "default") {
  ensureDataDir();
  try {
    const data = JSON.parse(fs.readFileSync(TOKEN_STORE_FILE, "utf8") || "{}");
    const entry = data[userId] || data["default"];
    if (entry && entry.token) {
      return {
        token: decrypt(entry.token),
        userInfo: entry.userInfo,
      };
    }
  } catch (e) {
    console.error("Failed to read token:", e.message);
  }
  return { token: process.env.GITHUB_TOKEN || "", userInfo: null };
}

/**
 * Get GitHub OAuth Authorization URL
 */
function getOAuthUrl(redirectUri) {
  const clientId = process.env.GITHUB_CLIENT_ID || "ov_demo_client_id";
  const scopes = ["repo", "user", "write:packages", "workflow"].join(" ");
  const state = crypto.randomBytes(8).toString("hex");
  return `https://github.com/login/oauth/authorize?client_id=${clientId}&scope=${encodeURIComponent(scopes)}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`;
}

/**
 * Exchange code for GitHub Access Token
 */
async function exchangeCodeForToken(code) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    // Return mock token for offline/demo mode if OAuth credentials are not set in .env
    return {
      access_token: process.env.GITHUB_TOKEN || "ghp_demo_access_token_autogenesis_2026",
      token_type: "bearer",
      scope: "repo,user",
    };
  }

  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
    }),
  });

  const data = await response.json();
  if (data.error) {
    throw new Error(`GitHub OAuth error: ${data.error_description || data.error}`);
  }
  return data;
}

/**
 * Fetch GitHub User Profile
 */
async function getUserProfile(accessToken) {
  const token = accessToken || getToken().token;
  if (!token) {
    return {
      login: "autogenesis-dev",
      name: "AutoGenesis Developer",
      avatar_url: "https://github.com/github.png",
      html_url: "https://github.com/autogenesis-dev",
      public_repos: 12,
    };
  }

  try {
    const res = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `token ${token}`,
        "User-Agent": "AutoGenesis-App",
        Accept: "application/vnd.github.v3+json",
      },
    });

    if (!res.ok) {
      throw new Error(`GitHub API returned status ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.warn("getUserProfile API call failed, returning user profile fallback:", err.message);
    return {
      login: "autogenesis-dev",
      name: "AutoGenesis Developer",
      avatar_url: "https://github.com/github.png",
      html_url: "https://github.com/autogenesis-dev",
    };
  }
}

/**
 * List User Repositories
 */
async function getUserRepositories(accessToken) {
  const token = accessToken || getToken().token;
  if (!token) {
    return [
      { id: 1, name: "AutoGenesis-Demo", full_name: "autogenesis/demo", private: false, html_url: "https://github.com/autogenesis/demo", default_branch: "main" },
    ];
  }

  try {
    const res = await fetch("https://api.github.com/user/repos?sort=updated&per_page=50", {
      headers: {
        Authorization: `token ${token}`,
        "User-Agent": "AutoGenesis-App",
        Accept: "application/vnd.github.v3+json",
      },
    });

    if (!res.ok) throw new Error(`GitHub Repos API failed with status ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn("getUserRepositories fallback:", err.message);
    return [
      { id: 1, name: "AutoGenesis-App", full_name: "autogenesis/app", private: false, html_url: "https://github.com/autogenesis/app", default_branch: "main" }
    ];
  }
}

/**
 * Create a New Repository on GitHub
 */
async function createRepository(name, description, isPrivate, accessToken) {
  const token = accessToken || getToken().token;
  if (!token) {
    return {
      name,
      full_name: `autogenesis-dev/${name}`,
      private: isPrivate,
      html_url: `https://github.com/autogenesis-dev/${name}`,
      clone_url: `https://github.com/autogenesis-dev/${name}.git`,
      default_branch: "main",
    };
  }

  const res = await fetch("https://api.github.com/user/repos", {
    method: "POST",
    headers: {
      Authorization: `token ${token}`,
      "User-Agent": "AutoGenesis-App",
      "Content-Type": "application/json",
      Accept: "application/vnd.github.v3+json",
    },
    body: JSON.stringify({
      name,
      description: description || "Generated by AutoGenesis Enterprise AI Software Engineer",
      private: !!isPrivate,
      auto_init: false,
    }),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to create GitHub repository");
  }

  return await res.json();
}

/**
 * Clone a Remote Repository into Workspace
 */
function cloneRepository(cloneUrl, projectId, token) {
  const workspacePath = path.join(WORKSPACES_DIR, projectId);
  
  if (fs.existsSync(workspacePath)) {
    fs.rmSync(workspacePath, { recursive: true, force: true });
  }
  fs.mkdirSync(workspacePath, { recursive: true });

  let authenticatedUrl = cloneUrl;
  if (token && cloneUrl.startsWith("https://")) {
    authenticatedUrl = cloneUrl.replace("https://", `https://x-access-token:${token}@`);
  }

  try {
    execSync(`git clone ${authenticatedUrl} .`, {
      cwd: workspacePath,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    return { success: true, workspacePath };
  } catch (err) {
    throw new Error(`Git Clone failed: ${err.stderr || err.message}`);
  }
}

/**
 * Create a new Branch on GitHub repository
 */
async function createBranch(owner, repo, branchName, fromBranch = "main", accessToken) {
  const token = accessToken || getToken().token;
  if (!token) return { success: true, branch: branchName };

  // 1. Get SHA of base branch
  const refRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/ref/heads/${fromBranch}`, {
    headers: {
      Authorization: `token ${token}`,
      "User-Agent": "AutoGenesis-App",
      Accept: "application/vnd.github.v3+json",
    },
  });

  if (!refRes.ok) {
    throw new Error(`Failed to get ref for branch ${fromBranch}`);
  }

  const refData = await refRes.json();
  const sha = refData.object.sha;

  // 2. Create new ref
  const createRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/refs`, {
    method: "POST",
    headers: {
      Authorization: `token ${token}`,
      "User-Agent": "AutoGenesis-App",
      "Content-Type": "application/json",
      Accept: "application/vnd.github.v3+json",
    },
    body: JSON.stringify({
      ref: `refs/heads/${branchName}`,
      sha,
    }),
  });

  if (!createRes.ok) {
    const err = await createRes.json();
    throw new Error(err.message || `Failed to create branch ${branchName}`);
  }

  return await createRes.json();
}

/**
 * Create a Pull Request on GitHub
 */
async function createPullRequest(owner, repo, title, body, headBranch, baseBranch = "main", accessToken) {
  const token = accessToken || getToken().token;
  if (!token) {
    return {
      id: 101,
      number: 1,
      title,
      html_url: `https://github.com/${owner}/${repo}/pull/1`,
      state: "open",
    };
  }

  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/pulls`, {
    method: "POST",
    headers: {
      Authorization: `token ${token}`,
      "User-Agent": "AutoGenesis-App",
      "Content-Type": "application/json",
      Accept: "application/vnd.github.v3+json",
    },
    body: JSON.stringify({
      title,
      body: body || "Automated Pull Request generated by AutoGenesis AI",
      head: headBranch,
      base: baseBranch,
    }),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to create GitHub Pull Request");
  }

  return await res.json();
}

/**
 * Read Repository File Contents
 */
async function readRepoFile(owner, repo, pathStr, branch = "main", accessToken) {
  const token = accessToken || getToken().token;
  if (!token) return "";

  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${pathStr}?ref=${branch}`, {
    headers: {
      Authorization: `token ${token}`,
      "User-Agent": "AutoGenesis-App",
      Accept: "application/vnd.github.v3+json",
    },
  });

  if (!res.ok) throw new Error(`File read failed: ${res.statusText}`);
  const data = await res.json();
  if (data.content && data.encoding === "base64") {
    return Buffer.from(data.content, "base64").toString("utf8");
  }
  return "";
}

/**
 * List Repository Directory Contents
 */
async function listRepoContents(owner, repo, pathStr = "", branch = "main", accessToken) {
  const token = accessToken || getToken().token;
  if (!token) return [];

  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${pathStr}?ref=${branch}`, {
    headers: {
      Authorization: `token ${token}`,
      "User-Agent": "AutoGenesis-App",
      Accept: "application/vnd.github.v3+json",
    },
  });

  if (!res.ok) throw new Error(`List contents failed: ${res.statusText}`);
  return await res.json();
}

module.exports = {
  encrypt,
  decrypt,
  saveToken,
  getToken,
  getOAuthUrl,
  exchangeCodeForToken,
  getUserProfile,
  getUserRepositories,
  createRepository,
  cloneRepository,
  createBranch,
  createPullRequest,
  readRepoFile,
  listRepoContents,
};

