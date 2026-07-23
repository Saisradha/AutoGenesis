// Audit Logger Service & Middleware

const auditLogs = [];
const MAX_IN_MEMORY_LOGS = 500;

function recordAuditLog({ projectId, userId = "system", action, category = "general", details = {}, ip = "127.0.0.1" }) {
  const logEntry = {
    id: `audit-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
    projectId: projectId || "global",
    userId,
    action,
    category,
    details,
    ip,
    timestamp: new Date().toISOString()
  };

  auditLogs.unshift(logEntry);
  if (auditLogs.length > MAX_IN_MEMORY_LOGS) {
    auditLogs.pop();
  }

  console.log(`[AUDIT] [${logEntry.timestamp}] [${category.toUpperCase()}] ${action} (user: ${userId}, proj: ${logEntry.projectId})`);
  return logEntry;
}

function getAuditLogs(projectId, limit = 50) {
  if (!projectId || projectId === "all") {
    return auditLogs.slice(0, limit);
  }
  return auditLogs.filter(l => l.projectId === projectId).slice(0, limit);
}

function auditMiddleware(action, category = "system") {
  return (req, res, next) => {
    const originalSend = res.send;
    res.send = function (body) {
      if (res.statusCode < 400) {
        recordAuditLog({
          projectId: req.params.projectId || req.body?.projectId || req.query?.projectId,
          userId: req.user?.id || req.headers["x-user-id"] || "anonymous",
          action,
          category,
          details: { path: req.originalUrl, method: req.method, statusCode: res.statusCode },
          ip: req.ip || "127.0.0.1"
        });
      }
      return originalSend.apply(res, arguments);
    };
    next();
  };
}

module.exports = {
  recordAuditLog,
  getAuditLogs,
  auditMiddleware
};
