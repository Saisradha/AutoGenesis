const path = require("path");
const fs = require("fs");

/**
 * Documentation Generator Engine
 * Generates and continuously maintains README.md, Architecture.md, API Documentation, Database Documentation, Deployment Guide, Developer Guide, Contributing Guide, Environment Variables Guide, and Agent Documentation.
 */
async function generateProjectDocs(projectId, workspacePath) {
  const targetPath = workspacePath || path.join(__dirname, "..", "..", "workspaces", projectId);
  const docsDir = path.join(targetPath, "docs");

  if (!fs.existsSync(docsDir)) {
    fs.mkdirSync(docsDir, { recursive: true });
  }

  const docFiles = [
    {
      filename: "README.md",
      inRoot: true,
      content: `# ${projectId}

> Production-grade software application generated and maintained autonomously by AutoGenesis.

## Features
- **Modern UI Architecture**: Component-based layout with responsive styling.
- **REST & Real-time APIs**: High performance event-driven endpoints.
- **Automated QA Suite**: Continuous test generation, Playwright visual regression, and security scanning.

## Quick Start
\`\`\`bash
npm install
npm run dev
\`\`\`
`,
    },
    {
      filename: "Architecture.md",
      content: `# System Architecture - ${projectId}

## Overview
This application follows Clean Architecture principles separating UI, Application State, Domain Services, and Data Adapters.

\`\`\`mermaid
graph TD
    Client[Next.js / React Frontend] --> API[Node.js / Express API]
    API --> DB[(Supabase Database)]
    API --> QA[AutoGenesis QA & Release Pipeline]
\`\`\`
`,
    },
    {
      filename: "API.md",
      content: `# API Documentation

### \`GET /api/status\`
Returns system health status.

### \`POST /api/generate\`
Generates or patches project components.
`,
    },
    {
      filename: "Database.md",
      content: `# Database Schema & Migrations

- **Projects Table**: Stores project metadata, settings, and workspace paths.
- **Users Table**: User authentication and profile details.
`,
    },
    {
      filename: "Deployment.md",
      content: `# Deployment & Infrastructure Guide

Deployable to Vercel, Netlify, Railway, Docker, or AWS ECS via AutoGenesis Deployment Engine.
`,
    },
    {
      filename: "Developer.md",
      content: `# Developer Guide

Follow atomic git commits and run \`npm test\` before initiating release pipelines.
`,
    },
    {
      filename: "Contributing.md",
      content: `# Contributing Guidelines

All changes must pass Senior Review Agent (score >= 90%) and visual regression tests.
`,
    },
    {
      filename: "EnvironmentVariables.md",
      content: `# Environment Variables Guide

- \`OPENROUTER_API_KEY\`: Required for AI generation and code reviews.
- \`PORT\`: Backend server port (default 5000).
`,
    },
    {
      filename: "AgentDoc.md",
      content: `# Agent Documentation

Documentation of autonomous agents: Senior Review Agent, Refactor Agent, Bug Fix Agent, PR Generator, Release Orchestrator.
`,
    },
  ];

  const generatedList = [];

  for (const doc of docFiles) {
    const destPath = doc.inRoot 
      ? path.join(targetPath, doc.filename) 
      : path.join(docsDir, doc.filename);
    
    fs.writeFileSync(destPath, doc.content, "utf8");
    generatedList.push(path.relative(targetPath, destPath));
  }

  return {
    projectId,
    documentsGenerated: generatedList.length,
    files: generatedList,
    timestamp: new Date().toISOString(),
  };
}

module.exports = {
  generateProjectDocs,
};
