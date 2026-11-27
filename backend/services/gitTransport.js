const { execFileSync } = require("node:child_process");

function githubRemote(remote) {
  const match = typeof remote === "string" &&
    /^(?:https:\/\/github\.com\/|git@github\.com:)([\w.-]+)\/([\w.-]+)\/?$/i.exec(remote);
  if (!match || match.slice(1).some(part => part === "." || part === "..")) {
    throw new Error("Expected a GitHub repository URL.");
  }
  return `https://github.com/${match[1]}/${match[2]}`;
}

function runRemoteGit(cwd, args, token) {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
  const options = ["-c", "credential.helper=", "-c", "http.followRedirects=false"];
  if (token) {
    const credentials = Buffer.from(`x-access-token:${token}`).toString("base64");
    env.AUTOGENESIS_GIT_AUTH = `Authorization: Basic ${credentials}`;
    options.push("--config-env=http.https://github.com/.extraHeader=AUTOGENESIS_GIT_AUTH");
  }
  try {
    return execFileSync("git", [...options, ...args], {
      cwd, env, timeout: 30000, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    throw new Error("Git transport failed. Check repository access and connectivity.");
  }
}

module.exports = { githubRemote, runRemoteGit };
