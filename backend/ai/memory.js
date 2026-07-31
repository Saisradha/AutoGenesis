const fs = require("fs");
const path = require("path");

const MEMORY_DIR = path.join(__dirname, "..", "memory");

function ensureMemoryDir() {
  try {
    if (!fs.existsSync(MEMORY_DIR)) {
      fs.mkdirSync(MEMORY_DIR, { recursive: true });
    }
  } catch (e) {
    // Ignore read-only filesystem errors in serverless/Vercel environments
  }
}
ensureMemoryDir();

function getMemoryPath(projectId) {
  return path.join(MEMORY_DIR, `${projectId}.json`);
}

function getIdentityPath(projectId) {
  return path.join(MEMORY_DIR, `${projectId}_identity.json`);
}

// ── Legacy key-value memory (preserved for backward compatibility) ──

/**
 * Loads project memory
 */
function loadMemory(projectId) {
  const filePath = getMemoryPath(projectId);
  if (!fs.existsSync(filePath)) {
    return [];
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (e) {
    return [];
  }
}

/**
 * Saves project memory
 */
function saveMemory(projectId, memoryItems) {
  const filePath = getMemoryPath(projectId);
  try {
    fs.writeFileSync(filePath, JSON.stringify(memoryItems, null, 2), "utf8");
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * Adds a new item to memory
 */
function addMemoryItem(projectId, key, value) {
  const memory = loadMemory(projectId);
  const existingIdx = memory.findIndex((item) => item.key === key);
  
  const newItem = {
    key,
    value,
    timestamp: Date.now(),
  };

  if (existingIdx !== -1) {
    memory[existingIdx] = newItem;
  } else {
    memory.push(newItem);
  }

  saveMemory(projectId, memory);
  return newItem;
}

// ── Project Identity System (v2) ────────────────────────────────────

const DEFAULT_IDENTITY = {
  vision: "",
  domain: "",
  designStyle: "modern-clean",
  colorPalette: {
    primary: "#6366F1",
    secondary: "#EC4899",
    accent: "#F59E0B",
    background: "#0F172A",
    surface: "#1E293B",
    text: "#F8FAFC",
    textSecondary: "#94A3B8",
  },
  typography: {
    heading: "Inter",
    body: "Inter",
  },
  pages: [],
  components: [],
  techStack: "",
  features: [],
  architecture: {
    routing: "multi-page",
    state: "vanilla-js",
  },
  promptHistory: [],
  version: 0,
};

/**
 * Load or initialize the structured project identity.
 */
function loadProjectIdentity(projectId) {
  const filePath = getIdentityPath(projectId);
  if (!fs.existsSync(filePath)) {
    return { ...DEFAULT_IDENTITY };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
    // Merge with defaults to ensure all fields exist (forward-compat)
    return { ...DEFAULT_IDENTITY, ...raw };
  } catch (e) {
    return { ...DEFAULT_IDENTITY };
  }
}

/**
 * Save project identity to disk.
 */
function saveProjectIdentity(projectId, identity) {
  const filePath = getIdentityPath(projectId);
  try {
    fs.writeFileSync(filePath, JSON.stringify(identity, null, 2), "utf8");
    return true;
  } catch (e) {
    console.error("Failed to save project identity:", e.message);
    return false;
  }
}

/**
 * Merge partial updates into the project identity.
 * Preserves all fields not explicitly overridden.
 */
function updateProjectIdentity(projectId, updates) {
  const identity = loadProjectIdentity(projectId);

  // Deep merge colorPalette and typography if provided
  if (updates.colorPalette) {
    identity.colorPalette = { ...identity.colorPalette, ...updates.colorPalette };
    delete updates.colorPalette;
  }
  if (updates.typography) {
    identity.typography = { ...identity.typography, ...updates.typography };
    delete updates.typography;
  }
  if (updates.architecture) {
    identity.architecture = { ...identity.architecture, ...updates.architecture };
    delete updates.architecture;
  }

  // Merge arrays by union (don't duplicate)
  ["pages", "components", "features"].forEach((key) => {
    if (Array.isArray(updates[key])) {
      const existing = new Set(identity[key] || []);
      updates[key].forEach((item) => existing.add(item));
      identity[key] = Array.from(existing);
      delete updates[key];
    }
  });

  // Shallow merge remaining scalar fields
  Object.assign(identity, updates);
  identity.version = (identity.version || 0) + 1;

  saveProjectIdentity(projectId, identity);
  return identity;
}

/**
 * Append a prompt to the project's prompt history.
 * Keeps the last 20 prompts to avoid unbounded growth.
 */
function addPromptToHistory(projectId, prompt, mode) {
  const identity = loadProjectIdentity(projectId);
  identity.promptHistory = identity.promptHistory || [];
  identity.promptHistory.push({
    prompt: prompt.length > 500 ? prompt.slice(0, 500) + "..." : prompt,
    mode,
    timestamp: Date.now(),
  });
  // Keep last 20
  if (identity.promptHistory.length > 20) {
    identity.promptHistory = identity.promptHistory.slice(-20);
  }
  saveProjectIdentity(projectId, identity);
}

/**
 * Build a formatted design context string for injection into AI prompts.
 * This tells the AI what the project looks like, what was built, and what the user has asked for.
 */
function getDesignContext(projectId) {
  const identity = loadProjectIdentity(projectId);

  // If identity has no vision set, this is a fresh project — return minimal context
  if (!identity.vision && identity.pages.length === 0) {
    return "";
  }

  let ctx = `\n=== PROJECT IDENTITY & DESIGN MEMORY ===\n`;
  if (identity.vision) ctx += `Vision: ${identity.vision}\n`;
  if (identity.domain) ctx += `Business Domain: ${identity.domain}\n`;
  if (identity.designStyle) ctx += `Design Style: ${identity.designStyle}\n`;
  if (identity.techStack) ctx += `Tech Stack: ${identity.techStack}\n`;

  if (identity.colorPalette) {
    const c = identity.colorPalette;
    ctx += `Color Palette: primary=${c.primary}, secondary=${c.secondary}, accent=${c.accent}, bg=${c.background}, surface=${c.surface}, text=${c.text}\n`;
  }
  if (identity.typography) {
    ctx += `Typography: heading=${identity.typography.heading}, body=${identity.typography.body}\n`;
  }
  if (identity.pages.length > 0) {
    ctx += `Existing Pages: ${identity.pages.join(", ")}\n`;
  }
  if (identity.components.length > 0) {
    ctx += `Existing Components: ${identity.components.join(", ")}\n`;
  }
  if (identity.features.length > 0) {
    ctx += `Active Features: ${identity.features.join(", ")}\n`;
  }

  // Include recent prompt history (last 5)
  const recentPrompts = (identity.promptHistory || []).slice(-5);
  if (recentPrompts.length > 0) {
    ctx += `\nRecent Prompt History (newest last):\n`;
    recentPrompts.forEach((p, i) => {
      ctx += `  ${i + 1}. [${p.mode}] "${p.prompt}"\n`;
    });
  }

  ctx += `\nCRITICAL: You MUST preserve the above design identity. Do NOT change the color palette, typography, layout style, or existing page structure unless the user explicitly asks for it.\n`;

  return ctx;
}

/**
 * Infer project identity from generated file contents.
 * Called after first generation to bootstrap the identity.
 */
function inferIdentityFromFiles(projectId, files, prompt) {
  const updates = {};

  // Infer vision from prompt
  updates.vision = prompt.length > 200 ? prompt.slice(0, 200) + "..." : prompt;

  // Infer domain from prompt keywords
  const domainKeywords = {
    hotel: "hospitality", booking: "hospitality", resort: "hospitality", room: "hospitality",
    restaurant: "food-service", menu: "food-service", dining: "food-service", chef: "food-service",
    shop: "e-commerce", store: "e-commerce", product: "e-commerce", cart: "e-commerce", ecommerce: "e-commerce",
    course: "education", learn: "education", student: "education", school: "education", university: "education",
    dashboard: "saas", analytics: "saas", admin: "saas",
    portfolio: "portfolio", resume: "portfolio",
    blog: "content", news: "content", article: "content",
    health: "healthcare", medical: "healthcare", doctor: "healthcare", hospital: "healthcare",
    fitness: "fitness", gym: "fitness", workout: "fitness",
    travel: "travel", flight: "travel", trip: "travel", tour: "travel",
    real: "real-estate", property: "real-estate", house: "real-estate",
  };
  const lowerPrompt = prompt.toLowerCase();
  for (const [keyword, domain] of Object.entries(domainKeywords)) {
    if (lowerPrompt.includes(keyword)) {
      updates.domain = domain;
      break;
    }
  }

  // Infer pages from file paths
  const pageNames = [];
  const componentNames = [];
  files.forEach((f) => {
    const p = f.path || "";
    const basename = p.split("/").pop().split(".")[0];
    if (!basename) return;

    if (p.includes("page") || p.endsWith(".html") || p.includes("/app/") || p.includes("pages/")) {
      pageNames.push(basename);
    }
    if (p.includes("component") || p.includes("Component")) {
      componentNames.push(basename);
    }
  });
  if (pageNames.length > 0) updates.pages = pageNames;
  if (componentNames.length > 0) updates.components = componentNames;

  // Infer tech stack
  const hasHTML = files.some((f) => f.path?.endsWith(".html"));
  const hasReact = files.some((f) => f.path?.endsWith(".tsx") || f.path?.endsWith(".jsx"));
  const hasPython = files.some((f) => f.path?.endsWith(".py"));
  if (hasReact) updates.techStack = "React/TypeScript";
  else if (hasHTML) updates.techStack = "HTML/CSS/JS";
  else if (hasPython) updates.techStack = "Python";

  // Infer design style from CSS content
  const cssFiles = files.filter((f) => f.path?.endsWith(".css") || f.path?.endsWith(".html"));
  const allCSS = cssFiles.map((f) => f.content || f.afterContent || "").join(" ");
  if (allCSS.includes("glassmorphism") || allCSS.includes("backdrop-filter")) {
    updates.designStyle = "modern-glassmorphism";
  } else if (allCSS.includes("dark") || allCSS.includes("#0F172A") || allCSS.includes("#1E293B")) {
    updates.designStyle = "modern-dark";
  } else {
    updates.designStyle = "modern-clean";
  }

  // Extract colors from CSS
  const colorMatch = allCSS.match(/#[0-9A-Fa-f]{6}/g);
  if (colorMatch && colorMatch.length >= 2) {
    updates.colorPalette = {
      primary: colorMatch[0],
      secondary: colorMatch[1] || "#EC4899",
      accent: colorMatch[2] || "#F59E0B",
    };
  }

  updateProjectIdentity(projectId, updates);
}

/**
 * Read multi-agent memories from Supabase
 */
async function getSupabaseMemories(projectId) {
  const { createClient } = require("@supabase/supabase-js");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  
  if (!url || !key) return loadMemory(projectId);

  try {
    const supabase = createClient(url, key);
    const { data, error } = await supabase
      .from("agent_memories")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });

    if (error || !data) return loadMemory(projectId);
    return data;
  } catch (e) {
    return loadMemory(projectId);
  }
}

/**
 * Save multi-agent memory to Supabase
 */
async function saveSupabaseMemory(projectId, agentRole, memoryType, key, value, userId = null) {
  addMemoryItem(projectId, `${agentRole}:${key}`, value);

  const { createClient } = require("@supabase/supabase-js");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return;

  try {
    const supabase = createClient(url, anonKey);
    await supabase.from("agent_memories").insert({
      project_id: projectId,
      user_id: userId,
      agent_role: agentRole,
      memory_type: memoryType,
      key,
      value,
      confidence_score: 1.0,
      updated_at: new Date().toISOString(),
    });
  } catch (e) {
    console.warn("saveSupabaseMemory warning:", e.message);
  }
}

module.exports = {
  loadMemory,
  saveMemory,
  addMemoryItem,
  getSupabaseMemories,
  saveSupabaseMemory,
  loadProjectIdentity,
  saveProjectIdentity,
  updateProjectIdentity,
  addPromptToHistory,
  getDesignContext,
  inferIdentityFromFiles,
};

