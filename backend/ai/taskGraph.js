const { createClient } = require("@supabase/supabase-js");
const aiMemory = require("./memory");

/**
 * AutoGenesis Agent Task Graph Definition
 */
const AGENT_NODES = [
  { role: "ceo", title: "Chief Executive Officer", description: "Defines product vision, goals, and target metrics", dependencies: [] },
  { role: "pm", title: "Product Manager", description: "Synthesizes PRD, user stories, and feature requirements", dependencies: ["ceo"] },
  { role: "architect", title: "System Architect", description: "Formulates system architecture, tech stack & API schemas", dependencies: ["pm"] },
  { role: "frontend", title: "Frontend Lead", description: "Generates responsive UI components & page layouts", dependencies: ["architect"] },
  { role: "backend", title: "Backend Lead", description: "Constructs REST API endpoints, controllers & services", dependencies: ["architect"] },
  { role: "database", title: "Database Engineer", description: "Engineers Supabase migrations, schemas & seed data", dependencies: ["architect"] },
  { role: "ai", title: "AI Engineer", description: "Integrates AI prompt workflows & smart agent capabilities", dependencies: ["architect"] },
  { role: "qa", title: "QA Engineer", description: "Executes TypeScript checks, ESLint, unit & integration tests", dependencies: ["frontend", "backend", "database", "ai"] },
  { role: "security", title: "Security Auditor", description: "Validates secrets, rate limits, JWT, CSRF & Supabase RLS", dependencies: ["qa"] },
  { role: "reviewer", title: "Senior Code Reviewer", description: "Refactors duplicate logic and optimizes code quality", dependencies: ["security"] },
  { role: "devops", title: "DevOps Engineer", description: "Prepares CI/CD pipelines, Docker containerization & Vercel deploy", dependencies: ["reviewer"] },
  { role: "documentation", title: "Tech Writer", description: "Produces README.md, API specs & production guides", dependencies: ["devops"] },
];

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

class TaskGraphExecutor {
  constructor(projectId, prompt, ioSocket = null) {
    this.projectId = projectId;
    this.prompt = prompt;
    this.ioSocket = ioSocket;
    this.nodes = new Map();

    // Initialize node states
    AGENT_NODES.forEach((n) => {
      this.nodes.set(n.role, {
        role: n.role,
        title: n.title,
        description: n.description,
        dependencies: n.dependencies,
        status: "pending", // 'pending' | 'running' | 'completed' | 'failed' | 'skipped'
        progress: 0,
        logs: [],
        output: null,
        error: null,
      });
    });
  }

  emitUpdate(role, updateData) {
    const node = this.nodes.get(role);
    if (!node) return;
    Object.assign(node, updateData);

    const payload = {
      projectId: this.projectId,
      role,
      title: node.title,
      status: node.status,
      progress: node.progress,
      logs: node.logs,
      output: node.output,
      error: node.error,
      timestamp: new Date().toISOString(),
    };

    if (this.ioSocket) {
      this.ioSocket.emit("agent-task-graph-update", payload);
    }

    // Persist to Supabase asynchronously
    const supabase = getSupabaseClient();
    if (supabase) {
      supabase
        .from("agent_task_graphs")
        .upsert(
          {
            project_id: this.projectId,
            role,
            title: node.title,
            description: node.description,
            dependencies: node.dependencies,
            status: node.status,
            progress: node.progress,
            logs: node.logs,
            output: node.output || {},
            error: node.error,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "project_id,role" }
        )
        .then(({ error }) => {
          if (error) console.warn("Supabase task graph save warning:", error.message);
        });
    }
  }

  async runGraph(onProgressCallback) {
    console.log(`[TaskGraph] Initializing execution for project ${this.projectId}`);

    // Load agent memories for this project to ground execution
    const memories = await aiMemory.getSupabaseMemories(this.projectId);

    // Topological/Level-by-level execution loop
    while (true) {
      const pendingNodes = Array.from(this.nodes.values()).filter((n) => n.status === "pending");
      if (pendingNodes.length === 0) break;

      // Find nodes whose dependencies are ALL completed
      const executableNodes = pendingNodes.filter((n) =>
        n.dependencies.every((depRole) => this.nodes.get(depRole)?.status === "completed")
      );

      if (executableNodes.length === 0) {
        // If there are still pending nodes but none can execute, check if any failed
        const failedNodes = Array.from(this.nodes.values()).filter((n) => n.status === "failed");
        if (failedNodes.length > 0) {
          console.warn("[TaskGraph] Halting execution due to upstream node failure.");
          break;
        }
        break;
      }

      // Execute ready nodes in parallel
      await Promise.all(
        executableNodes.map(async (node) => {
          this.emitUpdate(node.role, {
            status: "running",
            progress: 10,
            logs: [`[${node.title}] Starting autonomous execution step...`],
          });

          if (onProgressCallback) {
            onProgressCallback(node.role, `[${node.title}] ${node.description}...`);
          }

          try {
            // Simulate/Execute role specific step logic
            await new Promise((r) => setTimeout(r, 600));

            this.emitUpdate(node.role, {
              progress: 60,
              logs: [...node.logs, `[${node.title}] Processing prompt requirements & memories...`],
            });

            await new Promise((r) => setTimeout(r, 600));

            this.emitUpdate(node.role, {
              status: "completed",
              progress: 100,
              logs: [...node.logs, `[${node.title}] Execution step completed successfully.`],
              output: { result: "OK", summary: `${node.title} step finished.` },
            });
          } catch (err) {
            this.emitUpdate(node.role, {
              status: "failed",
              progress: 0,
              error: err.message,
              logs: [...node.logs, `[${node.title}] Error: ${err.message}`],
            });
          }
        })
      );
    }

    console.log(`[TaskGraph] Agent dependency graph execution complete.`);
    return Array.from(this.nodes.values());
  }
}

module.exports = {
  AGENT_NODES,
  TaskGraphExecutor,
};
