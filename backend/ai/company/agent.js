const { getPromptForRole } = require("./prompts");

const aiModels = require("../../config/aiModels");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

/**
 * Represents an autonomous Agent in the software company.
 */
class Agent {
  constructor(options) {
    this.id = options.id;
    this.name = options.name;
    this.role = options.role.toLowerCase();
    this.systemPrompt = getPromptForRole(this.role);
    
    // Status & Queue
    this.status = options.status || "idle"; // idle, planning, coding, reviewing, failed, awaiting_approval
    this.taskQueue = options.taskQueue || [];
    this.currentTaskId = options.currentTaskId || null;

    // Workspace attributes
    this.filesOwned = options.filesOwned || [];
    this.dependencies = options.dependencies || [];
    this.confidenceScore = options.confidenceScore ?? 95; // Default confidence score
    this.executionLogs = options.executionLogs || [];

    // Memory (learned items, domain expertise)
    this.memory = options.memory || {
      lessons: [],
      mistakes: [],
      preferredStrategies: [],
    };

    // Performance Metrics & Observability (Token usage tracking)
    this.performance = options.performance || {
      tasksCompleted: 0,
      tasksFailed: 0,
      totalTokensInput: 0,
      totalTokensOutput: 0,
      totalApiCost: 0,
      totalLatencyMs: 0,
    };

    // Audit logs / History of actions
    this.history = options.history || [];
  }

  /**
   * Log action to history and execution logs
   */
  logAction(actionType, details) {
    const logItem = {
      action: actionType,
      details,
      timestamp: new Date().toISOString(),
    };
    this.history.push(logItem);
    
    const detailsStr = typeof details === "string" ? details : JSON.stringify(details);
    this.executionLogs.push(`[${logItem.timestamp}] [${actionType.toUpperCase()}] ${detailsStr}`);
    if (this.executionLogs.length > 100) {
      this.executionLogs.shift(); // Keep logs reasonable
    }
  }

  /**
   * Learn from a past task result (success or mistake)
   */
  learn(taskTitle, success, feedback = "") {
    if (success) {
      this.performance.tasksCompleted++;
      this.confidenceScore = Math.min(100, this.confidenceScore + 2);
      if (feedback) {
        this.memory.preferredStrategies.push(`Success on task "${taskTitle}": ${feedback}`);
      }
      this.logAction("task_success", `Task "${taskTitle}" completed. Feedback: ${feedback}`);
    } else {
      this.performance.tasksFailed++;
      this.confidenceScore = Math.max(50, this.confidenceScore - 10);
      if (feedback) {
        this.memory.mistakes.push(`Failed task "${taskTitle}": ${feedback}`);
        this.memory.lessons.push(`Avoid mistake from task "${taskTitle}": ${feedback}`);
      }
      this.logAction("task_failure", `Task "${taskTitle}" failed. Feedback: ${feedback}`);
    }
  }

  /**
   * Execute an LLM call for the agent, capturing latency, token count, and calculating API cost.
   */
  async callLLM(messages, options = {}) {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set.");

    const startTime = Date.now();
    
    // Inject agent's memory lessons/rules into the system prompt context
    const lessonsContext = this.memory.lessons.length > 0
      ? `\n\n=== RECENT LESSONS LEARNED (Follow these to avoid repeating mistakes) ===\n${this.memory.lessons.slice(-3).map(l => `- ${l}`).join("\n")}`
      : "";

    const fullMessages = [
      { role: "system", content: `${this.systemPrompt}${lessonsContext}` },
      ...messages,
    ];

    try {
      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": `AutoGenesis - Agent ${this.name}`,
        },
        body: JSON.stringify({
          model: aiModels.getPrimaryModel(),
          messages: fullMessages,
          temperature: options.temperature ?? 0.3,
          max_tokens: options.max_tokens ?? 4000,
          response_format: options.response_format || undefined,
        }),
      });

      const duration = Date.now() - startTime;
      this.performance.totalLatencyMs += duration;

      if (!response.ok) {
        const errBody = await response.text();
        throw new Error(`OpenRouter returned status ${response.status}: ${errBody}`);
      }

      const data = await response.json();
      const choice = data.choices?.[0];
      const resultText = choice?.message?.content || choice?.text || "";

      // Metrics calculation (standard cost assumption: $0.20 per million input, $0.80 per million output tokens)
      const usage = data.usage || { prompt_tokens: 0, completion_tokens: 0 };
      this.performance.totalTokensInput += usage.prompt_tokens;
      this.performance.totalTokensOutput += usage.completion_tokens;

      const inputCost = (usage.prompt_tokens / 1_000_000) * 0.20;
      const outputCost = (usage.completion_tokens / 1_000_000) * 0.80;
      const roundCost = Number((inputCost + outputCost).toFixed(6));
      this.performance.totalApiCost += roundCost;

      this.logAction("llm_call", {
        model: MODEL,
        tokensInput: usage.prompt_tokens,
        tokensOutput: usage.completion_tokens,
        cost: roundCost,
        latencyMs: duration,
      });

      return resultText;
    } catch (err) {
      this.logAction("llm_error", { error: err.message });
      throw err;
    }
  }

  /**
   * Serialize agent state to pure object for file persistence
   */
  toJSON() {
    return {
      id: this.id,
      name: this.name,
      role: this.role,
      status: this.status,
      taskQueue: this.taskQueue,
      currentTaskId: this.currentTaskId,
      filesOwned: this.filesOwned,
      dependencies: this.dependencies,
      confidenceScore: this.confidenceScore,
      executionLogs: this.executionLogs,
      memory: this.memory,
      performance: this.performance,
      history: this.history,
      tokenUsage: {
        input: this.performance.totalTokensInput,
        output: this.performance.totalTokensOutput,
        cost: this.performance.totalApiCost
      }
    };
  }
}

module.exports = Agent;
