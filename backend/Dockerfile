# Multi-stage production Dockerfile for AutoGenesis Express & Socket.io Backend

# Stage 1: Dependencies
FROM node:20-alpine AS deps
WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

# Stage 2: Production Runner
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV production

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 expressjs

# Copy dependencies and application source
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Create workspace and logs directories with proper permissions
RUN mkdir -p workspaces logs && chown -R expressjs:nodejs /app

USER expressjs

EXPOSE 5000

ENV PORT 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:5000/api/company/status || exit 1

CMD ["node", "server.js"]
