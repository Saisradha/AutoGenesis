const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { randomBytes } = require("node:crypto");
const express = require("express");
const cors = require("cors");
const { Server } = require("socket.io");
const { createBrowserOriginPolicy } = require("../middleware/browserOrigins");

function websocketStatus(base, origin) {
  return new Promise((resolve, reject) => {
    const req = http.get(base + "/socket.io/?EIO=4&transport=websocket", {
      headers: {
        Origin: origin, Connection: "Upgrade", Upgrade: "websocket",
        "Sec-WebSocket-Version": "13", "Sec-WebSocket-Key": randomBytes(16).toString("base64"),
      },
      timeout: 3000,
    });
    req.on("upgrade", (res, socket) => { socket.destroy(); resolve(res.statusCode); });
    req.on("response", res => { res.resume(); resolve(res.statusCode); });
    req.on("timeout", () => req.destroy(new Error("Upgrade timed out")));
    req.on("error", reject);
  });
}

test("production requires configured browser origins and local defaults stay in development", () => {
  assert.deepEqual(createBrowserOriginPolicy({ NODE_ENV: "production" }).origins, []);
  assert.deepEqual(createBrowserOriginPolicy({ NODE_ENV: "development" }).origins,
    ["http://localhost:3000", "http://127.0.0.1:3000"]);
});

test("HTTP, polling and WebSocket upgrades use the configured origins", async t => {
  const approved = "https://app.example";
  const policy = createBrowserOriginPolicy({ FRONTEND_ORIGIN: approved + ", https://preview.example" });
  const app = express();
  let handled = 0;
  app.use(policy.enforceHttp, cors({ origin: policy.origins, credentials: true }));
  app.post("/check", (_req, res) => { handled++; res.sendStatus(200); });
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: policy.socketOrigin } });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => io.close(resolve)));
  const base = "http://127.0.0.1:" + server.address().port;
  for (const origin of ["https://other.example", "http://localhost:3000", "null"]) {
    const res = await fetch(base + "/check", { method: "POST", headers: { Origin: origin } });
    assert.equal(res.status, 403);
    assert.equal(res.headers.has("access-control-allow-origin"), false);
  }
  assert.equal(handled, 0);
  const preflight = await fetch(base + "/check", { method: "OPTIONS", headers: { Origin: approved } });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), approved);
  const internal = await fetch(base + "/check", { method: "POST" });
  assert.equal(internal.status, 200);

  for (const origin of ["https://other.example", approved]) {
    const polling = await fetch(base + "/socket.io/?EIO=4&transport=polling", { headers: { Origin: origin } });
    assert.equal(polling.status, origin === approved ? 200 : 400);
    assert.equal(await websocketStatus(base, origin), origin === approved ? 101 : 400);
  }
});
