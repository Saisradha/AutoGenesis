const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

// Store active processes map to allow terminating them
const activeProcesses = new Map();

/**
 * Executes a terminal command in the context of the project's workspace directory.
 * Streams output to callbacks, and returns exit code, duration, and logs.
 */
function runCommand(projectId, commandStr, onData, onExit) {
  const workspacePath = path.join(__dirname, "..", "workspaces", projectId);
  if (!fs.existsSync(workspacePath)) {
    fs.mkdirSync(workspacePath, { recursive: true });
  }

  const startTime = Date.now();
  
  // Choose correct shell depending on platform
  const shell = process.platform === "win32" ? "powershell.exe" : "bash";
  const args = process.platform === "win32" ? ["-NoProfile", "-NonInteractive", "-Command", commandStr] : ["-c", commandStr];

  console.log(`[Terminal Service] Spawning command: "${commandStr}" in ${workspacePath}`);
  
  const child = spawn(shell, args, {
    cwd: workspacePath,
    env: { ...process.env, FORCE_COLOR: "1" }, // preserve ANSI color coding
    shell: true
  });

  const processId = `${projectId}_${Date.now()}`;
  activeProcesses.set(processId, child);

  let outputBuffer = "";

  child.stdout.on("data", (data) => {
    const text = data.toString();
    outputBuffer += text;
    if (onData) onData({ type: "stdout", text });
  });

  child.stderr.on("data", (data) => {
    const text = data.toString();
    outputBuffer += text;
    if (onData) onData({ type: "stderr", text });
  });

  child.on("close", (code) => {
    activeProcesses.delete(processId);
    const duration = Date.now() - startTime;
    console.log(`[Terminal Service] Command "${commandStr}" exited with code ${code} (took ${duration}ms)`);
    if (onExit) {
      onExit({
        code,
        duration,
        output: outputBuffer,
      });
    }
  });

  child.on("error", (err) => {
    activeProcesses.delete(processId);
    const duration = Date.now() - startTime;
    console.error(`[Terminal Service] Command error:`, err);
    if (onExit) {
      onExit({
        code: -1,
        duration,
        output: outputBuffer + `\nError: ${err.message}`,
      });
    }
  });

  return processId;
}

/**
 * Terminates a running child process
 */
function killProcess(processId) {
  const child = activeProcesses.get(processId);
  if (child) {
    console.log(`[Terminal Service] Terminating process: ${processId}`);
    child.kill("SIGKILL");
    activeProcesses.delete(processId);
    return true;
  }
  return false;
}

/**
 * Kill all active processes for a project
 */
function killAllProjectProcesses(projectId) {
  let count = 0;
  for (const [procId, child] of activeProcesses.entries()) {
    if (procId.startsWith(projectId)) {
      child.kill("SIGKILL");
      activeProcesses.delete(procId);
      count++;
    }
  }
  return count;
}

module.exports = {
  runCommand,
  killProcess,
  killAllProjectProcesses,
};
