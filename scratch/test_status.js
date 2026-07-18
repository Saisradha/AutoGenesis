const projectId = "test-verification-proj";

fetch(`http://127.0.0.1:5000/api/deployment/status?projectId=${projectId}`)
  .then(async r => {
    console.log("Status code:", r.status);
    const data = await r.json().catch(() => ({}));
    console.log("Response body:", data);
  })
  .catch(console.error);
