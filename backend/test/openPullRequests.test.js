const assert = require("node:assert/strict");
const test = require("node:test");
const { listOpenPullRequests } = require("../services/githubService");

test("requests the ten most recently updated open PRs and keeps fork and draft details", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const endpoint = new URL(url);
    assert.equal(endpoint.origin + endpoint.pathname, "https://api.github.com/repos/team/app/pulls");
    assert.deepEqual(Object.fromEntries(endpoint.searchParams), {
      state: "open", sort: "updated", direction: "desc", per_page: "10",
    });
    assert.equal(options.headers.Authorization, "Bearer fixture");
    return Response.json([{
      number: 42, title: "Improve search", draft: true,
      head: { label: "contributor:search" }, base: { ref: "develop" },
    }]);
  });
  assert.deepEqual(await listOpenPullRequests("team", "app", "fixture"), [{
    number: 42, title: "Improve search", draft: true, head: "contributor:search", base: "develop",
  }]);
});

test("returns an empty list when GitHub has no open PRs", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json([]));
  assert.deepEqual(await listOpenPullRequests("team", "app", "fixture"), []);
});

test("surfaces a GitHub access error", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 403 }));
  await assert.rejects(listOpenPullRequests("team", "app", "fixture"), /403/);
});
