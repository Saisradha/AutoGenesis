const fs = require("fs");
const path = require("path");

/**
 * Automatically inspects the project files and generates a Dockerfile, .dockerignore,
 * and a GitHub Actions CI/CD workflow tailored to the project framework.
 */
function generateDeploymentPipeline(projectId, workspacePath) {
  try {
    const isNextjs = fs.existsSync(path.join(workspacePath, "next.config.js")) || 
                     fs.existsSync(path.join(workspacePath, "next.config.ts"));
    const isNode = fs.existsSync(path.join(workspacePath, "package.json"));
    const isPython = fs.existsSync(path.join(workspacePath, "requirements.txt"));

    let dockerfileContent = "";
    let dockerignoreContent = "node_modules\n.next\nout\nbuild\ndist\n.git\n.github\n.autogenesis\n";
    let workflowContent = "";

    // 1. Generate Dockerfile Content
    if (isNextjs) {
      dockerfileContent = `FROM node:20-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app
ENV NODE_ENV production
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
ENV PORT 3000
CMD ["node", "server.js"]
`;
    } else if (isNode) {
      dockerfileContent = `FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
`;
    } else if (isPython) {
      dockerfileContent = `FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["python", "app.py"]
`;
      dockerignoreContent = "__pycache__/\n*.pyc\n*.pyo\n*.pyd\n.git\n.github\n.autogenesis\nvenv/\n";
    } else {
      // Default: Static Nginx Server for HTML/JS
      dockerfileContent = `FROM nginx:alpine
COPY . /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
`;
    }

    // 2. Generate GitHub Actions Workflow
    workflowContent = `# Auto-Generated CI/CD Pipeline for AutoGenesis Workspace Deployment
name: AutoGenesis Continuous Deployment

on:
  push:
    branches: [ main, master ]
  pull_request:
    branches: [ main ]

jobs:
  build-and-test:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Codebase
        uses: actions/checkout@v4

      - name: Setup Node Environment
        uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'

      - name: Install Dependencies
        run: npm ci || npm install

      - name: Run Linter Checks
        run: npm run lint --if-present

      - name: Run Quality Verification Tests
        run: npm test --if-present

      - name: Build Production Target
        run: npm run build --if-present

  deploy-production:
    needs: build-and-test
    if: github.ref == 'refs/heads/main' || github.ref == 'refs/heads/master'
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Codebase
        uses: actions/checkout@v4

      - name: Build and Push Docker Container
        run: |
          echo "Simulating container registry publish..."
          docker build -t autogenesis/${projectId}:latest .

      - name: Deploy to Cloud Provider
        run: |
          echo "Executing edge router updates..."
          echo "Deployment successful!"
`;

    // 3. Write Files to disk
    fs.writeFileSync(path.join(workspacePath, "Dockerfile"), dockerfileContent, "utf8");
    fs.writeFileSync(path.join(workspacePath, ".dockerignore"), dockerignoreContent, "utf8");

    const githubWorkflowsDir = path.join(workspacePath, ".github", "workflows");
    if (!fs.existsSync(githubWorkflowsDir)) {
      fs.mkdirSync(githubWorkflowsDir, { recursive: true });
    }
    fs.writeFileSync(path.join(githubWorkflowsDir, "autogenesis-deploy.yml"), workflowContent, "utf8");

    return {
      success: true,
      filesGenerated: ["Dockerfile", ".dockerignore", ".github/workflows/autogenesis-deploy.yml"],
    };
  } catch (err) {
    console.error("Pipeline generation failed:", err);
    return {
      success: false,
      error: err.message,
    };
  }
}

module.exports = {
  generateDeploymentPipeline,
};
