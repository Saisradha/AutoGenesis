const fs = require("fs");
const path = require("path");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "workspaces");

/**
 * Estimates hosting, tokens, deployments, and operational costs based on workspace configuration.
 */
function estimateHostingCosts(projectId) {
  const workspacePath = path.join(WORKSPACES_DIR, projectId);
  
  let isNextjs = false;
  let isNode = false;
  let isStatic = true;
  let hasDatabase = false;
  let filesCount = 0;
  let totalSizeKB = 0;

  try {
    if (fs.existsSync(workspacePath)) {
      const inspect = (dir) => {
        const items = fs.readdirSync(dir);
        items.forEach(item => {
          if (item === "node_modules" || item === ".git" || item === ".next") return;
          const p = path.join(dir, item);
          const stat = fs.statSync(p);
          if (stat.isDirectory()) {
            inspect(p);
          } else {
            filesCount++;
            totalSizeKB += stat.size / 1024;
            if (item === "package.json") isNode = true;
            if (item.includes("next.config")) {
              isNextjs = true;
              isStatic = false;
            }
            if (item.includes("schema") || item.includes("db") || item.includes("supabase")) {
              hasDatabase = true;
            }
          }
        });
      };
      inspect(workspacePath);
    }
  } catch (e) {
    // defaults
  }

  // Cost calculation metrics based on size
  let hostingCost = 0.00;
  let bandwidthCost = 0.00;
  let databaseCost = 0.00;
  let storageCost = 0.00;
  let aiCost = 0.00;
  let queueCost = 0.00;
  let deploymentBuildCost = 0.00;

  if (isNextjs) {
    hostingCost = 20.00; // Vercel Pro tier standard
    bandwidthCost = 15.00; // ~100GB bandwidth
    storageCost = 5.00;
  } else if (isNode) {
    hostingCost = 7.00; // Railway/Render starter container
    bandwidthCost = 8.00;
    storageCost = 2.00;
  } else {
    // Static HTML/CSS hosting
    hostingCost = 0.00;
    bandwidthCost = 0.00;
    storageCost = 0.00;
  }

  if (hasDatabase) {
    databaseCost = 15.00; // Supabase Pro tier minimum
  }

  // Tokens & AI API tracking simulation based on workspace modifications count
  const mockTokenCount = filesCount * 8500;
  const mockPromptTokenCost = (mockTokenCount * 0.7 * 0.0015) / 1000;
  const mockCompletionTokenCost = (mockTokenCount * 0.3 * 0.002) / 1000;
  aiCost = Number((mockPromptTokenCost + mockCompletionTokenCost + 5.00).toFixed(2));

  // Build runs & Queue processing
  queueCost = Number((filesCount * 0.08).toFixed(2));
  deploymentBuildCost = Number((filesCount * 0.12).toFixed(2));

  const monthlyTotal = hostingCost + bandwidthCost + databaseCost + storageCost + aiCost + queueCost + deploymentBuildCost;
  const yearlyTotal = monthlyTotal * 12;

  // Generate historical trends for last 6 months
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const currentMonthIdx = new Date().getMonth();
  const history = [];

  for (let i = 5; i >= 0; i--) {
    const idx = (currentMonthIdx - i + 12) % 12;
    const factor = 1.0 + (Math.sin(idx) * 0.15) + (Math.random() * 0.05); // Simulated slight fluctuations
    history.push({
      month: months[idx],
      aiTokens: Number((aiCost * 0.65 * factor).toFixed(2)),
      aiApi: Number((aiCost * 0.35 * factor).toFixed(2)),
      hosting: Number((hostingCost * factor).toFixed(2)),
      database: Number((databaseCost * factor).toFixed(2)),
      bandwidth: Number((bandwidthCost * factor).toFixed(2)),
      total: Number((monthlyTotal * factor).toFixed(2)),
    });
  }

  // Build Optimization suggestions
  const recommendations = [];
  if (hostingCost > 15) {
    recommendations.push({
      title: "Utilize Serverless Edge Caching",
      saving: 8.00,
      description: "Cache static HTML & static route responses globally at Vercel's edge network, reducing container executions.",
    });
  }
  if (bandwidthCost > 10) {
    recommendations.push({
      title: "Implement Image Optimization",
      saving: 6.00,
      description: "Compress and serve responsive WebP assets dynamically rather than large PNGs to decrease bandwidth load.",
    });
  }
  if (databaseCost > 0) {
    recommendations.push({
      title: "Downsize DB to Free Tier",
      saving: 15.00,
      description: "Since database read/write volume is low (< 50,000 operations/mo), configure the DB to run on a free shared instance.",
    });
  }
  if (aiCost > 10) {
    recommendations.push({
      title: "Optimize System Prompt Context",
      saving: 4.50,
      description: "Shorten system context files to reduce input tokens on LLM orchestration prompts.",
    });
  }

  return {
    projectId,
    breakdown: {
      hosting: hostingCost,
      bandwidth: bandwidthCost,
      database: databaseCost,
      storage: storageCost,
      aiUsage: aiCost,
      queue: queueCost,
      deployments: deploymentBuildCost,
      promptTokensCost: Number(mockPromptTokenCost.toFixed(3)),
      completionTokensCost: Number(mockCompletionTokenCost.toFixed(3)),
    },
    monthlyTotal: Number(monthlyTotal.toFixed(2)),
    yearlyTotal: Number(yearlyTotal.toFixed(2)),
    recommendations,
    history,
  };
}

module.exports = {
  estimateHostingCosts,
};

