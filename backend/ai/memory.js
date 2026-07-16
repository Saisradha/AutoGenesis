const fs = require("fs");
const path = require("path");

const MEMORY_DIR = path.join(__dirname, "..", "memory");

if (!fs.existsSync(MEMORY_DIR)) {
  fs.mkdirSync(MEMORY_DIR, { recursive: true });
}

function getMemoryPath(projectId) {
  return path.join(MEMORY_DIR, `${projectId}.json`);
}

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

module.exports = {
  loadMemory,
  saveMemory,
  addMemoryItem,
};

