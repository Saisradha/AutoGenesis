function createBrowserOriginPolicy(env = process.env) {
  const defaults = env.NODE_ENV === "production" ? "" : "http://localhost:3000,http://127.0.0.1:3000";
  const origins = (env.FRONTEND_ORIGIN || defaults).split(",").map(value => value.trim()).filter(Boolean);

  function allows(origin) {
    // Server-to-server calls and same-origin GETs can legitimately omit Origin.
    return origin === undefined || (origin !== "null" && origins.includes(origin));
  }

  return {
    origins,
    enforceHttp(req, res, next) {
      if (!allows(req.headers.origin)) return res.status(403).json({ error: "Browser origin is not allowed." });
      next();
    },
    // Engine.IO runs its CORS middleware on both polling requests and WebSocket upgrades.
    socketOrigin(origin, callback) {
      if (!allows(origin)) return callback(new Error("Browser origin is not allowed."));
      callback(null, true);
    },
  };
}

module.exports = { createBrowserOriginPolicy };
