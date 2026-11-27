const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class AccessError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function createProjectAccess(env = process.env, request = fetch) {
  const base = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const apiKey = env.SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  async function query(path, token) {
    if (!base || !apiKey) throw new AccessError(503, "Workspace authorization is unavailable.");
    try {
      const response = await request(base + path, {
        headers: { apikey: apiKey, Authorization: "Bearer " + token },
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
      });
      if (response.status === 401 || response.status === 403) throw new AccessError(401, "Sign in again.");
      if (!response.ok) throw new Error("Authorization service failed");
      return await response.json();
    } catch (err) {
      if (err instanceof AccessError) throw err;
      throw new AccessError(503, "Workspace authorization is unavailable.");
    }
  }

  async function authenticate(token) {
    if (typeof token !== "string" || !token || /\s/.test(token)) throw new AccessError(401, "Sign in required.");
    const user = await query("/auth/v1/user", token);
    if (!user || !UUID.test(user.id) || user.is_anonymous === true) throw new AccessError(401, "Sign in required.");
    return { id: user.id, isAdmin: user.app_metadata?.role === "admin" };
  }

  async function requireOwner(token, user, projectId) {
    if (typeof projectId !== "string" || !UUID.test(projectId)) throw new AccessError(403, "Workspace access denied.");
    const filter = new URLSearchParams({ select: "id,user_id", id: "eq." + projectId, user_id: "eq." + user.id });
    const rows = await query("/rest/v1/projects?" + filter, token);
    if (!Array.isArray(rows) || rows.length !== 1 || rows[0].id !== projectId || rows[0].user_id !== user.id) {
      throw new AccessError(403, "Workspace access denied.");
    }
  }

  return { authenticate, requireOwner };
}

module.exports = { createProjectAccess, AccessError };
