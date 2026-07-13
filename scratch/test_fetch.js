async function test() {
  try {
    console.log("Fetching health...");
    const res1 = await fetch("http://127.0.0.1:5000/health");
    console.log("Health status:", res1.status, await res1.json());

    console.log("Fetching /api/git/status...");
    const res2 = await fetch("http://127.0.0.1:5000/api/git/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: "test-project" })
    });
    console.log("Git status status:", res2.status, await res2.json());
  } catch (err) {
    console.error("Fetch failed with error:", err);
  }
}
test();
