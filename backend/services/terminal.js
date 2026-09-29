const { spawn, execSync } = require("child_process");
const path = require("path");
const fs = require("fs");

// Store active processes map to allow terminating them
const activeProcesses = new Map();

const MAX_OUTPUT_BYTES = 512 * 1024; // 512 KB cap to prevent buffer memory blowups
const DEFAULT_CMD_TIMEOUT_MS = 45000; // 45s hard timeout for terminal / build commands

/**
 * Safely terminates a child process and its process tree
 */
function terminateProcess(child) {
  if (!child || child.killed) return;
  const pid = child.pid;
  try {
    if (process.platform === "win32" && pid) {
      execSync(`taskkill /F /T /PID ${pid}`, { stdio: "ignore" });
    } else {
      child.kill("SIGTERM");
      setTimeout(() => {
        if (!child.killed) {
          try { child.kill("SIGKILL"); } catch (_) {}
        }
      }, 1000).unref?.();
    }
  } catch (_) {
    try { child.kill("SIGKILL"); } catch (_) {}
  }
}

/**
 * Executes a terminal command in the context of the project's workspace directory.
 * Streams output to callbacks, bounds execution with timeouts and output caps,
 * and returns exit code, duration, and logs.
 */
function runCommand(projectId, commandStr, onData, onExit, timeoutMs = DEFAULT_CMD_TIMEOUT_MS) {
  const workspacePath = path.join(__dirname, "..", "workspaces", projectId);
  if (!fs.existsSync(workspacePath)) {
    fs.mkdirSync(workspacePath, { recursive: true });
  }

  const startTime = Date.now();
  
  // Choose correct shell depending on platform
  const shell = process.platform === "win32" ? "powershell.exe" : "bash";
  const args = process.platform === "win32" ? ["-NoProfile", "-NonInteractive", "-Command", commandStr] : ["-c", commandStr];

  console.log(`[Terminal Service] Spawning command: "${commandStr}" in ${workspacePath} (timeout: ${timeoutMs}ms)`);
  
  const child = spawn(shell, args, {
    cwd: workspacePath,
    env: { ...process.env, FORCE_COLOR: "1" }, // preserve ANSI color coding
    shell: false,
  });

  const processId = `${projectId}_${Date.now()}`;
  activeProcesses.set(processId, child);

  let outputBuffer = "";
  let isTruncated = false;
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    console.warn(`[Terminal Service] Command "${commandStr}" timed out after ${timeoutMs}ms. Terminating process ${processId}...`);
    terminateProcess(child);
  }, timeoutMs);

  const appendOutput = (text, type) => {
    if (outputBuffer.length < MAX_OUTPUT_BYTES) {
      const remaining = MAX_OUTPUT_BYTES - outputBuffer.length;
      outputBuffer += text.slice(0, remaining);
      if (text.length > remaining && !isTruncated) {
        isTruncated = true;
        outputBuffer += "\n[Warning: Process output exceeded 512KB and was truncated to prevent memory exhaustion]\n";
      }
    }
    if (onData) onData({ type, text });
  };

  child.stdout.on("data", (data) => {
    appendOutput(data.toString(), "stdout");
  });

  child.stderr.on("data", (data) => {
    appendOutput(data.toString(), "stderr");
  });

  child.on("close", (code) => {
    clearTimeout(timer);
    activeProcesses.delete(processId);
    const duration = Date.now() - startTime;
    const finalCode = timedOut ? -2 : code;
    console.log(`[Terminal Service] Command "${commandStr}" closed with code ${finalCode} (took ${duration}ms, timedOut: ${timedOut})`);
    if (onExit) {
      onExit({
        code: finalCode,
        duration,
        output: timedOut ? outputBuffer + `\n[Command timed out after ${timeoutMs}ms]` : outputBuffer,
        timedOut,
      });
    }
  });

  child.on("error", (err) => {
    clearTimeout(timer);
    activeProcesses.delete(processId);
    const duration = Date.now() - startTime;
    console.error(`[Terminal Service] Command error:`, err.message);
    if (onExit) {
      onExit({
        code: -1,
        duration,
        output: outputBuffer + `\nError: ${err.message}`,
        timedOut,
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
    terminateProcess(child);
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
      terminateProcess(child);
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
  MAX_OUTPUT_BYTES,
  DEFAULT_CMD_TIMEOUT_MS,
};
