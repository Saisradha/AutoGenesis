const LOOPBACK_PEERS = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const LOOPBACK_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
const TERMINAL_DISABLED = "The interactive terminal is available only in opted-in local development.";

function isLocalTerminalAllowed(request, env = process.env) {
  if (env.NODE_ENV !== "development" || env.ENABLE_LOCAL_TERMINAL !== "true") return false;
  if (!LOOPBACK_PEERS.has(request.socket.remoteAddress) || !LOOPBACK_HOST.test(request.headers.host)) return false;

  // Next.js server-side requests have no Origin. Direct browser connections must be local too.
  const origin = request.headers.origin;
  if (origin === undefined) return true;
  try {
    const url = new URL(origin);
    return (url.protocol === "http:" || url.protocol === "https:") &&
      url.origin === origin && LOOPBACK_HOST.test(url.host);
  } catch {
    return false;
  }
}

function requireLocalTerminal(req, res, next) {
  if (!isLocalTerminalAllowed(req)) return res.status(403).json({ error: TERMINAL_DISABLED });
  next();
}

module.exports = { isLocalTerminalAllowed, requireLocalTerminal, TERMINAL_DISABLED };
