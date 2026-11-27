import { afterAll, beforeAll, expect, it } from "vitest";
import { createServer } from "node:http";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { io } from "socket.io-client";

const projectId = randomUUID();
const alice = randomUUID();
const bob = randomUUID();
const identity = createServer((req, res) => {
  const url = new URL(req.url!, "http://localhost");
  const user = { "Bearer alice": alice, "Bearer bob": bob }[req.headers.authorization ?? ""];
  res.setHeader("Content-Type", "application/json");
  if (!user) { res.writeHead(401).end("{}"); return; }
  if (url.pathname === "/auth/v1/user") { res.end(JSON.stringify({ id: user })); return; }
  if (url.pathname !== "/rest/v1/projects") { res.writeHead(404).end("{}"); return; }
  const owns = user === alice && url.searchParams.get("user_id") === "eq." + alice &&
    url.searchParams.get("id") === "eq." + projectId;
  res.end(JSON.stringify(owns ? [{ id: projectId, user_id: alice }] : []));
});
let child: ChildProcess;
let backend: string;

beforeAll(async () => {
  identity.listen(0, "127.0.0.1");
  await once(identity, "listening");
  const address = identity.address();
  if (!address || typeof address === "string") throw new Error("Expected a TCP port");
  child = spawn(process.execPath, ["backend/server.js"], { windowsHide: true, stdio: ["ignore", "pipe", "ignore"],
    env: { ...process.env, PORT: "0", NODE_ENV: "test", REDIS_ENABLED: "false", REDIS_URL: "",
      SENTRY_DSN: "", NEXT_PUBLIC_SENTRY_DSN: "", SUPABASE_URL: "http://127.0.0.1:" + address.port,
      SUPABASE_PUBLISHABLE_KEY: "fixture" } });
  backend = await new Promise<string>((resolve, reject) => {
    let output = "";
    child.once("error", reject);
    child.once("exit", code => reject(new Error("Backend exited: " + code)));
    child.stdout!.on("data", chunk => {
      output = (output + chunk).slice(-4096);
      const match = /backend listening on port (\d+)\r?\n/.exec(output);
      if (match) resolve("http://127.0.0.1:" + match[1]);
    });
  });
}, 20000);

afterAll(async () => {
  if (child && child.exitCode === null && child.signalCode === null) {
    const stopped = once(child, "exit");
    child.kill();
    await stopped;
  }
  identity.closeAllConnections();
  await new Promise<void>(resolve => identity.close(() => resolve()));
});

it.each([["", 401], ["invalid", 401], ["bob", 403], ["alice", 200]] as const)(
  "checks the HTTP caller %j against the stored owner", async (token, status) => {
    const result = await fetch(backend + "/api/git/history?projectId=" + projectId, {
      headers: token ? { "X-Autogenesis-Access-Token": token } : {},
    });
    expect(result.status).toBe(status);
  });

it.each([["", "denied handshake"], ["bob", "denied event"], ["alice", "reached terminal policy"]])(
  "checks the socket caller %j before dispatch", async (accessToken, expected) => {
    const socket = io(backend, { auth: { accessToken }, autoConnect: false, reconnection: false });
    try {
      const result = await new Promise<string>(resolve => {
        socket.on("connect_error", err => resolve(err.message === "Sign in required." ? "denied handshake" : err.message));
        socket.on("disconnect", reason => resolve(reason === "io server disconnect" ? "denied event" : reason));
        socket.on("terminal-stream", data => resolve(data.text.includes("local development") ? "reached terminal policy" : data.text));
        socket.on("connect", () => socket.emit("run-terminal-command", { projectId }));
        socket.connect();
      });
      expect(result).toBe(expected);
    } finally { socket.close(); }
  });
