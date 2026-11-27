const test = require("node:test");
const assert = require("node:assert/strict");
const { isLocalTerminalAllowed } = require("../middleware/localTerminal");

const development = { NODE_ENV: "development", ENABLE_LOCAL_TERMINAL: "true" };
const localRequest = { socket: { remoteAddress: "127.0.0.1" }, headers: { host: "localhost:5000" } };

test("the interactive terminal requires explicit development opt-in", () => {
  for (const env of [{}, { NODE_ENV: "development" }, { ...development, ENABLE_LOCAL_TERMINAL: "false" },
    { ...development, NODE_ENV: "production" }, { ...development, NODE_ENV: "test" }]) {
    assert.equal(isLocalTerminalAllowed(localRequest, env), false);
  }
});

test("permits local server requests and local browser origins on loopback", () => {
  assert.equal(isLocalTerminalAllowed(localRequest, development), true);
  for (const remoteAddress of ["127.0.0.1", "::1", "::ffff:127.0.0.1"]) {
    const request = { socket: { remoteAddress }, headers: { host: "[::1]:5000", origin: "http://localhost:3000" } };
    assert.equal(isLocalTerminalAllowed(request, development), true);
  }
});

test("rejects remote peers, public hosts and non-local browser origins", () => {
  const remote = { socket: { remoteAddress: "192.0.2.1" }, headers: { ...localRequest.headers, "x-forwarded-for": "127.0.0.1" } };
  assert.equal(isLocalTerminalAllowed(remote, development), false);
  for (const headers of [{ host: "app.example" }, {}, { ...localRequest.headers, origin: "null" },
    { ...localRequest.headers, origin: "https://localhost.example" }]) {
    assert.equal(isLocalTerminalAllowed({ ...localRequest, headers }, development), false);
  }
});
