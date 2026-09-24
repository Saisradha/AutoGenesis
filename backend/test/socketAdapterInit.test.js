const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");
const { Server } = require("socket.io");
const { createAdapter } = require("@socket.io/redis-adapter");
const redisService = require("../services/redisService");

test("Socket.IO Redis Adapter - Initialization", async (t) => {
  await t.test("createAdapter function is properly loaded", () => {
    assert.equal(typeof createAdapter, "function");
  });

  await t.test("createPubSubClients returns null when Redis is disabled/unconfigured", () => {
    const clients = redisService.createPubSubClients();
    assert.equal(clients, null, "Should return null when REDIS_URL is not set");
  });

  await t.test("Socket.IO server initializes gracefully with default in-memory adapter when Redis is absent", async () => {
    const httpServer = http.createServer();
    const io = new Server(httpServer);

    assert.ok(io);
    assert.ok(io.sockets);

    await new Promise((resolve) => io.close(resolve));
  });

  await t.test("createAdapter produces a valid Socket.IO adapter constructor with mock pub/sub clients", () => {
    const mockPub = { publish: () => {} };
    const mockSub = { subscribe: () => {}, psubscribe: () => {}, on: () => {} };

    const adapterFn = createAdapter(mockPub, mockSub);
    assert.equal(typeof adapterFn, "function", "createAdapter should return an adapter generator function");
  });
});
