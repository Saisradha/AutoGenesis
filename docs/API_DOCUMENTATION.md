# AutoGenesis API Documentation — Phase 12 Enterprise Edition

Base URL: `http://127.0.0.1:5000` (Backend) | Frontend Route: `http://localhost:3000`

---

## 1. AI Task Orchestration & Generation

### `POST /api/ai/orchestrate`
Stream multi-tool execution plan and incremental file changes for complex prompts.
- **Request Body:**
  ```json
  {
    "projectId": "string",
    "prompt": "string",
    "mode": "autonomous"
  }
  ```
- **Response:** Server-Sent Events (SSE) or JSON stream with task progress steps and diff file payloads.

### `POST /api/ai/execute-task`
Execute a targeted AI task against the local workspace environment.
- **Request Body:** `{ "projectId": "string", "goal": "string" }`

---

## 2. Enterprise Git & Version Control

### `GET /api/git/status`
Retrieve active Git working tree status (staged, unstaged, branch name).
- **Query Parameters:** `projectId=string`

### `GET /api/git/history`
Retrieve commit history timeline with commit hashes, committers, and timestamps.
- **Query Parameters:** `projectId=string`

### `POST /api/git/commit`
Stage working tree changes and commit with descriptive message.
- **Request Body:** `{ "projectId": "string", "message": "string" }`

---

## 3. Multi-Provider Cloud Deployment Engine

### `POST /api/deploy/trigger`
Provision and deploy project to external cloud provider.
- **Request Body:**
  ```json
  {
    "projectId": "string",
    "provider": "vercel | docker | netlify | node",
    "environment": "production | staging"
  }
  ```

### `GET /api/deploy/logs`
Fetch streamable build and execution logs for a deployment ID.
- **Query Parameters:** `projectId=string&deployId=string`

---

## 4. Billing & Credits Management (SaaS)

### `GET /api/billing/credits`
Get user AI credit balance and subscription tier information.
- **Query Parameters:** `userId=string`
- **Response:**
  ```json
  {
    "userId": "string",
    "subscriptionTier": "free | pro | enterprise",
    "monthlyCredits": 2000,
    "remainingCredits": 1450,
    "renewsAt": "ISO-Date"
  }
  ```

### `POST /api/billing/subscribe`
Upgrade or downgrade subscription plan.
- **Request Body:** `{ "userId": "string", "plan": "pro | enterprise | free" }`

### `POST /api/billing/checkout`
Create Stripe checkout session for plan upgrade.
- **Request Body:** `{ "userId": "string", "plan": "pro" }`

---

## 5. Public Beta Administration & Feedback

### `POST /api/beta/feedback`
Submit user feedback, bug report, or CSAT rating.
- **Request Body:**
  ```json
  {
    "userId": "string",
    "projectId": "string",
    "type": "bug | feature | ux | general",
    "rating": 5,
    "title": "string",
    "description": "string"
  }
  ```

### `GET /api/beta/flags`
Retrieve active feature flag rollout percentages.

### `POST /api/beta/team/invite`
Invite teammate to project with RBAC access role.
- **Request Body:** `{ "projectId": "string", "email": "string", "role": "admin | member | viewer" }`

---

## 6. Observability, Telemetry & Compliance Audit

### `GET /api/observability/metrics`
Retrieve system metrics (CPU usage, process RSS/heap, API latency, active sockets).

### `GET /api/observability/audit`
Retrieve compliance audit log entries.
- **Query Parameters:** `projectId=string&limit=number`
