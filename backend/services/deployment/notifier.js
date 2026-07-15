const fs = require("fs");
const path = require("path");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "workspaces");

function getConfigPath(projectId) {
  const dir = path.join(WORKSPACES_DIR, projectId, ".autogenesis");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return path.join(dir, "notifications_config.json");
}

function getNotificationsPath(projectId) {
  return path.join(WORKSPACES_DIR, projectId, ".autogenesis", "notifications.json");
}

function loadConfig(projectId) {
  const filePath = getConfigPath(projectId);
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    }
  } catch (e) {}
  return {
    discordWebhookUrl: "",
    slackWebhookUrl: "",
    emailTo: "",
    channels: {
      email: true,
      discord: true,
      slack: true,
      web: true,
    }
  };
}

function saveConfig(projectId, config) {
  const filePath = getConfigPath(projectId);
  try {
    fs.writeFileSync(filePath, JSON.stringify(config, null, 2), "utf8");
    return true;
  } catch (e) {
    console.error("Failed to save notification config:", e);
    return false;
  }
}

function loadNotifications(projectId) {
  const filePath = getNotificationsPath(projectId);
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    }
  } catch (e) {}
  return [];
}

function saveNotifications(projectId, notifications) {
  const filePath = getNotificationsPath(projectId);
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(notifications, null, 2), "utf8");
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * Sends a notification across configured channels (Web, Discord, Slack, Email).
 */
async function sendNotification(projectId, type, metadata = {}) {
  const config = loadConfig(projectId);
  const now = new Date().toISOString();
  
  let title = "Deployment Alert";
  let message = "";
  let color = 3066993; // Green by default

  switch (type) {
    case "deployment_success":
      title = "🚀 Deployment Successful";
      message = `Project ${projectId} deployed successfully. Deployment ID: ${metadata.deploymentId || "N/A"}. URL: ${metadata.url || "N/A"}.`;
      color = 3066993; // Green
      break;
    case "deployment_failure":
      title = "💥 Deployment Failed";
      message = `Project ${projectId} build or deployment failed. Error: ${metadata.error || "Unknown error"}.`;
      color = 15158332; // Red
      break;
    case "runtime_error":
      title = "⚠️ Production Runtime Incident Detected";
      message = `Project ${projectId} observer detected an anomaly. Source: ${metadata.source || "application"}. Error Log: ${metadata.errorLog || "Check console"}.`;
      color = 15105570; // Orange
      break;
    case "ai_repair":
      title = "🛠 AI Self-Healing Applied Patch";
      message = `AI Operator successfully patched and redeployed project ${projectId}. Explanation: ${metadata.diagnosis || "No details provided"}.`;
      color = 3447003; // Blue
      break;
    case "high_usage":
      title = "📈 High Infrastructure Resource Usage";
      message = `Project ${projectId} resources are critical. CPU: ${metadata.cpuPercent}%, RAM: ${metadata.memoryMB} MB.`;
      color = 15105570; // Orange
      break;
    case "downtime":
      title = "🚨 Service Offline Alert";
      message = `Project ${projectId} health checks failed. Availability has dropped to ${metadata.availability || "0"}%.`;
      color = 15158332; // Red
      break;
    case "rollback":
      title = "↩️ Project Rolled Back";
      message = `Project ${projectId} has been rolled back to deployment snapshot ${metadata.rolledBackTo || "N/A"}.`;
      color = 9807270; // Grey
      break;
    case "security_issue":
      title = "🛡 Security Scan Vulnerability Alert";
      message = `Project ${projectId} security audit detected issues: ${metadata.details || "N/A"}.`;
      color = 15158332; // Red
      break;
    default:
      message = JSON.stringify(metadata);
  }

  // 1. Web Notification
  if (config.channels.web) {
    const notifications = loadNotifications(projectId);
    notifications.push({
      id: `notif-${Date.now().toString(36)}`,
      type,
      title,
      message,
      timestamp: now,
      read: false,
    });
    // Cap web notifications list at 100
    saveNotifications(projectId, notifications.slice(-100));
  }

  // Add to centralized project logs
  const logger = require("./logger");
  if (logger && typeof logger.addLogs === "function") {
    logger.addLogs(projectId, [{
      source: "auth",
      severity: type.includes("failure") || type.includes("error") || type.includes("downtime") ? "error" : "info",
      message: `[ALERT] ${title}: ${message}`
    }]);
  }

  // 2. Discord Notification
  if (config.channels.discord && config.discordWebhookUrl) {
    try {
      await fetch(config.discordWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          embeds: [{
            title: title,
            description: message,
            color: color,
            timestamp: now,
            footer: { text: "AutoGenesis Production AI Observer" }
          }]
        })
      });
    } catch (e) {
      console.error("Failed to send Discord alert:", e.message);
    }
  }

  // 3. Slack Notification
  if (config.channels.slack && config.slackWebhookUrl) {
    try {
      await fetch(config.slackWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `*${title}*\n${message}\n_Timestamp: ${now}_`
        })
      });
    } catch (e) {
      console.error("Failed to send Slack alert:", e.message);
    }
  }

  // 4. Email Notification (Simulated)
  if (config.channels.email && config.emailTo) {
    const emailsPath = path.join(WORKSPACES_DIR, projectId, ".autogenesis", "emails.json");
    try {
      let emails = [];
      if (fs.existsSync(emailsPath)) {
        emails = JSON.parse(fs.readFileSync(emailsPath, "utf8"));
      }
      emails.push({
        to: config.emailTo,
        subject: `[AutoGenesis Alert] ${title}`,
        body: message,
        timestamp: now,
      });
      fs.writeFileSync(emailsPath, JSON.stringify(emails, null, 2), "utf8");
    } catch (e) {
      console.error("Failed to send simulated email alert:", e.message);
    }
  }

  return true;
}

module.exports = {
  sendNotification,
  loadConfig,
  saveConfig,
  loadNotifications,
};
