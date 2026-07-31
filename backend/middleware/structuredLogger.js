/**
 * Production Structured JSON Logging Engine
 * Formats system, HTTP, and AI logs into structured JSON payloads with persistent disk file streams.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const LOGS_DIR = path.join(__dirname, '..', 'logs');

let accessLogStream = process.stdout;
let errorLogStream = process.stderr;

try {
  if (!fs.existsSync(LOGS_DIR)) {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
  }
  accessLogStream = fs.createWriteStream(path.join(LOGS_DIR, 'access.log'), { flags: 'a' });
  errorLogStream = fs.createWriteStream(path.join(LOGS_DIR, 'error.log'), { flags: 'a' });
} catch (e) {}

function formatLog(level, message, metadata = {}) {
  const payload = {
    timestamp: new Date().toISOString(),
    level: level.toUpperCase(),
    message,
    requestId: metadata.requestId || crypto.randomUUID(),
    userId: metadata.userId || 'anonymous',
    projectId: metadata.projectId || null,
    executionTimeMs: metadata.executionTimeMs || undefined,
    aiProvider: metadata.aiProvider || undefined,
    tokenUsage: metadata.tokenUsage || undefined,
    ...metadata.extra,
  };

  const jsonString = JSON.stringify(payload);

  // Write to console
  if (level === 'error') {
    console.error(jsonString);
    errorLogStream.write(jsonString + '\n');
  } else {
    console.log(jsonString);
    accessLogStream.write(jsonString + '\n');
  }

  return payload;
}

function info(message, metadata) {
  return formatLog('info', message, metadata);
}

function warn(message, metadata) {
  return formatLog('warn', message, metadata);
}

function error(message, metadata) {
  return formatLog('error', message, metadata);
}

function debug(message, metadata) {
  if (process.env.NODE_ENV !== 'production' || process.env.LOG_LEVEL === 'debug') {
    return formatLog('debug', message, metadata);
  }
}

// HTTP Express Middleware
function httpLoggerMiddleware(req, res, next) {
  const startTime = Date.now();
  req.id = req.headers['x-request-id'] || crypto.randomUUID();

  res.on('finish', () => {
    const duration = Date.now() - startTime;
    info(`${req.method} ${req.originalUrl} ${res.statusCode}`, {
      requestId: req.id,
      userId: req.user?.id || 'anonymous',
      executionTimeMs: duration,
      extra: {
        statusCode: res.statusCode,
        ip: req.ip,
        userAgent: req.get('user-agent'),
      },
    });
  });

  next();
}

module.exports = {
  info,
  warn,
  error,
  debug,
  httpLoggerMiddleware,
};
