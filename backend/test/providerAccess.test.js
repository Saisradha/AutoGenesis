const { test } = require("node:test");
const assert = require("node:assert/strict");
const { generateProject, generateProjectStream } = require("../services/generationService");
const { runSelfRepairLoop } = require("../ai/repairEngine");
const { ProviderAccessError } = require("../ai/providerAccessError");

function providerFixture(t, response) {
  const previous = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "fixture";
  t.after(() => {
    if (previous === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = previous;
  });
  return t.mock.method(globalThis, "fetch", async () => response);
}

for (const generate of [generateProject, generateProjectStream]) {
  test(generate.name + " sends the entire plan while preserving the original stack selection", async t => {
    const fetch = providerFixture(t, new Response(null, { status: 401 }));
    const prompt = "Build a placement portal";
    const planning = { prd: "Python and Django were considered.", plan: "x".repeat(35000) + "Final acceptance check" };
    const args = generate === generateProjectStream ? [prompt, "auto", undefined] : [prompt, "auto"];
    await assert.rejects(generate(...args), { status: 401 });
    await assert.rejects(generate(...args, planning), { status: 401 });
    const messages = fetch.mock.calls.map(call => JSON.parse(call.arguments[1].body).messages);
    assert.deepEqual(messages[1][0], messages[0][0]);
    assert.ok(messages[1][1].content.includes(planning.prd));
    assert.ok(messages[1][1].content.endsWith(planning.plan));
    await assert.rejects(generate(...args, { ...planning, plan: "x".repeat(128001) }), /Invalid planning documents/);
    assert.equal(fetch.mock.callCount(), 2);
  });

  for (const status of [401, 403]) {
    test(generate.name + " stops after HTTP " + status, async t => {
      const fetch = providerFixture(t, new Response("private upstream response", { status }));
      await assert.rejects(generate("Build a placement portal", "react"), error =>
        error instanceof ProviderAccessError && error.status === status && !error.message.includes("private"));
      assert.equal(fetch.mock.callCount(), 1);
    });
  }
}

test("an authorization failure inside an open stream stops fallback", async t => {
  const event = { error: { code: 403, message: "private upstream response" } };
  const fetch = providerFixture(t, new Response("data: " + JSON.stringify(event) + "\n\n"));
  await assert.rejects(generateProjectStream("Build an expense tracker", "react"), { status: 403 });
  assert.equal(fetch.mock.callCount(), 1);
});

test("repair stops on a credential rejection without another attempt", async t => {
  const fetch = providerFixture(t, new Response(null, { status: 401 }));
  await assert.rejects(runSelfRepairLoop({ files: [] }, { language: "JavaScript" },
    { valid: false, issues: [{ severity: "error", code: "missing", message: "Missing entry point" }] }),
    { status: 401 });
  assert.equal(fetch.mock.callCount(), 1);
});
