/**
 * Error Tracking & Developer Exception Service
 * Captures unhandled exceptions, AI generation failures, and API errors for real-time developer dashboards.
 */

const crypto = require('crypto');
const logger = require('../middleware/structuredLogger');
const { captureBackendError } = require('../config/sentry');

const MAX_ERROR_HISTORY = 100;
const errorLogHistory = [];

function captureError(err, category = 'backend', context = {}) {
  const errorEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    category, // 'backend', 'ai', 'frontend', 'git', 'deployment'
    message: err?.message || String(err),
    stack: err?.stack || null,
    context: {
      projectId: context.projectId || null,
      userId: context.userId || 'anonymous',
      route: context.route || null,
      aiModel: context.aiModel || null,
      ...context.extra,
    },
  };

  errorLogHistory.unshift(errorEntry);
  if (errorLogHistory.length > MAX_ERROR_HISTORY) {
    errorLogHistory.pop();
  }

  logger.error(`[${category.toUpperCase()}_ERROR] ${errorEntry.message}`, {
    requestId: errorEntry.id,
    projectId: context.projectId,
    extra: errorEntry.context,
  });

  // Forward to Sentry with sanitized contextual tags
  try {
    captureBackendError(err, {
      category,
      projectId: context.projectId,
      userId: context.userId,
      route: context.route,
      extra: {
        errorId: errorEntry.id,
        aiModel: context.aiModel,
        ...context.extra,
      },
    });
  } catch (sentryErr) {
    console.error('[Sentry Backend Capture Failed]', sentryErr);
  }

  return errorEntry;
}

function getRecentErrors(limit = 50, category = null) {
  let filtered = errorLogHistory;
  if (category) {
    filtered = filtered.filter((item) => item.category === category);
  }
  return filtered.slice(0, limit);
}

function clearErrorHistory() {
  errorLogHistory.length = 0;
}

module.exports = {
  captureError,
  getRecentErrors,
  clearErrorHistory,
};
