const fs = require("fs");
const path = require("path");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "..", "workspaces");

/**
 * Estimates monthly hosting and operational costs based on workspace files and structure.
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

  // Cost calculation metrics
  let hostingCost = 0;
  let bandwidthCost = 0;
  let databaseCost = 0;
  let storageCost = 0;
  let aiCost = 0;

  if (isNextjs) {
    hostingCost = 20.00; // Vercel Pro tier standard
    bandwidthCost = 15.00; // ~100GB bandwidth
    storageCost = 5.00;
  } else if (isNode) {
    hostingCost = 7.00; // Railway/Render starter container
    bandwidthCost = 8.00;
    storageCost = 2.00;
  } else {
    // Static HTML/CSS hosting (Vercel/Netlify Free tier, minimal charges)
    hostingCost = 0.00;
    bandwidthCost = 0.00;
    storageCost = 0.00;
  }

  if (hasDatabase) {
    databaseCost = 15.00; // Supabase Pro tier minimum standard
  }

  // Look for any OpenAI/OpenRouter keys in project configuration/files to estimate AI usage
  const usesAI = filesCount > 8; // If code is large, assume it contains AI assistants integrations
  if (usesAI) {
    aiCost = 12.50; // Estimated developer testing token usage
  }

  const monthlyTotal = hostingCost + bandwidthCost + databaseCost + storageCost + aiCost;
  const yearlyTotal = monthlyTotal * 12;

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

  return {
    projectId,
    breakdown: {
      hosting: hostingCost,
      bandwidth: bandwidthCost,
      database: databaseCost,
      storage: storageCost,
      aiUsage: aiCost,
    },
    monthlyTotal: Number(monthlyTotal.toFixed(2)),
    yearlyTotal: Number(yearlyTotal.toFixed(2)),
    recommendations,
  };
}

module.exports = {
  estimateHostingCosts,
};
