"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Users, MessageSquare, Cpu, GitMerge, Server, Terminal, Activity,
  Play, RefreshCw, TrendingUp, Award, AlertCircle, HelpCircle, FileText,
  DollarSign, Layers, ArrowRight, ShieldCheck, CheckCircle2, Star, Plus,
  GitBranch, HelpCircle as HelpIcon, Check, KanbanSquare, Eye, Network,
  X, AlertTriangle, ShieldAlert, CheckCircle, Database, FileCode, CheckSquare
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface AgentPerformance {
  tasksCompleted: number;
  tasksFailed: number;
  totalTokensInput: number;
  totalTokensOutput: number;
  totalApiCost: number;
  totalLatencyMs: number;
}

interface AgentState {
  id: string;
  name: string;
  role: string;
  status: "idle" | "planning" | "coding" | "reviewing" | "failed" | "awaiting_approval";
  currentTaskId: string | null;
  filesOwned: string[];
  dependencies: string[];
  confidenceScore: number;
  executionLogs: string[];
  memory: {
    lessons: string[];
    mistakes: string[];
    preferredStrategies: string[];
  };
  performance: AgentPerformance;
}

interface CompanyMessage {
  id: string;
  fromId: string;
  fromName: string;
  fromRole: string;
  to: string;
  type: string;
  content: string;
  timestamp: string;
}

interface CompanyTask {
  id: string;
  title: string;
  description: string;
  assignedRole: string;
  dependencies: string[];
  status: "pending" | "running" | "completed" | "failed" | "awaiting_approval";
  retries?: number;
}

interface FeedbackItem {
  id: string;
  text: string;
  category: "bug" | "feature" | "performance" | "security";
  score: number;
  duplicate: boolean;
  userStory: string;
  timestamp: string;
}

interface RoadmapItem {
  id: string;
  goals: string[];
  milestones: Array<{
    name: string;
    target: string;
    status: string;
    budgetEst: number;
    risk: "low" | "medium" | "high";
  }>;
  budgetEstimation: number;
  risk: string;
  timestamp: string;
}

interface ReleaseItem {
  version: string;
  releaseNotes: string;
  changelog: string[];
  strategy: string;
  timestamp: string;
}

interface KnowledgeItem {
  id: string;
  title: string;
  category: string;
  snippet: string;
  tags: string[];
}

interface PendingApproval {
  id: string;
  type: "delete_file" | "db_migration" | "production_deploy" | "secret_change" | "dependency_upgrade";
  taskId: string;
  agentId: string;
  description: string;
  details: {
    files?: Array<{ path: string; action: string; stats?: { linesAdded: number; linesRemoved: number } }>;
    commands?: string[];
  };
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

interface EventLog {
  id: string;
  type: string;
  senderId: string;
  senderName: string;
  details: any;
  timestamp: string;
}

interface CompanyState {
  agents: Record<string, AgentState>;
  messages: CompanyMessage[];
  sharedMemory: {
    requirements: string;
    architecture: string;
    apis: string;
    components: string;
    database: string;
    designSystem: string;
    codingStandards: string;
    previousDecisions: string[];
    knownBugs: string[];
    completedTasks: string[];
  };
  pendingApprovals?: PendingApproval[];
  eventLogs?: EventLog[];
  sprints: Array<{
    id: string;
    goal: string;
    status: string;
    tasks: CompanyTask[];
    startedAt: string;
    completedAt: string | null;
    retrospective?: string;
  }>;
  roadmap?: RoadmapItem[];
  backlog?: Array<{
    storyId: string;
    title: string;
    priority: "high" | "medium" | "low";
    description: string;
  }>;
  releases?: ReleaseItem[];
  feedback?: FeedbackItem[];
  sharedKnowledge?: KnowledgeItem[];
  analytics?: {
    companyOverview: {
      activeProjects: number;
      activeAgents: number;
      simulatedRevenue: number;
      totalCommits: number;
      activeUsers: number;
    };
    engineeringMetrics: {
      buildSuccessRate: number;
      testCoverage: number;
      cycleTimeMs: number;
      technicalDebtHrs: number;
    };
    aiMetrics: {
      promptEfficiencyPercent: number;
      agentProductivityPercent: number;
      modelLatencyMs: number;
    };
    businessMetrics: {
      monthlyRevenue: number;
      customerGrowthPct: number;
      churnRatePct: number;
      conversionPct: number;
    };
    infrastructureMetrics: {
      serverUsagePct: number;
      databaseLoadPct: number;
      apiLatencyMs: number;
      storageUsagePct: number;
    };
  };
  observability: {
    totalTokensInput: number;
    totalTokensOutput: number;
    totalApiCost: number;
    totalLatencyMs: number;
    buildCount: number;
    testCount: number;
    successCount: number;
    failureCount: number;
  };
}

interface CompanyDashboardProps {
  projectId: string;
}

export default function CompanyDashboard({ projectId }: CompanyDashboardProps) {
  const [companyState, setCompanyState] = useState<CompanyState | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [promptInput, setPromptInput] = useState("");
  
  // Tab navigation states
  const [activeTab, setActiveTab] = useState<"overview" | "backlog" | "feedback" | "qa-releases" | "knowledge" | "analytics">("overview");
  const [activeSubTab, setActiveSubTab] = useState<"agents" | "communication" | "eventlogs" | "sprints">("agents");

  // Selected agent details modal
  const [selectedAgent, setSelectedAgent] = useState<AgentState | null>(null);

  // Submitter states
  const [feedbackInput, setFeedbackInput] = useState("");
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  const [newLearnTitle, setNewLearnTitle] = useState("");
  const [newLearnCat, setNewLearnCat] = useState("frontend");
  const [newLearnCode, setNewLearnCode] = useState("");
  const [submittingLearn, setSubmittingLearn] = useState(false);

  // Telemetry resources
  const [telemetry, setTelemetry] = useState({
    cpuUsage: 12,
    memoryUsage: 3.2,
    dbPoolUsage: 8,
    estCompletion: "10m"
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load initial company status
  useEffect(() => {
    loadStatus();
  }, [projectId]);

  // Scroll to bottom of message list whenever new messages arrive
  useEffect(() => {
    if (activeSubTab === "communication") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [companyState?.messages, activeSubTab]);

  // Telemetry fluctuation simulator
  useEffect(() => {
    const interval = setInterval(() => {
      setTelemetry(prev => {
        const busyCount = Object.values(companyState?.agents || {}).filter(a => a.status !== "idle").length;
        const targetCpu = Math.max(10, Math.min(95, busyCount * 18 + Math.floor(Math.random() * 15)));
        const targetMem = Math.max(2.5, Math.min(8.0, 3.0 + busyCount * 0.4 + Number((Math.random() - 0.5).toFixed(2))));
        const targetDb = Math.max(5, Math.min(80, busyCount * 12 + Math.floor(Math.random() * 10)));
        const pendingCount = companyState?.sprints?.[companyState.sprints.length - 1]?.tasks?.filter(t => t.status === "pending").length || 0;
        const estCompletion = pendingCount > 0 ? `${pendingCount * 2 + Math.floor(Math.random() * 2)}m` : "Done";
        return {
          cpuUsage: Math.round(prev.cpuUsage * 0.7 + targetCpu * 0.3),
          memoryUsage: Number((prev.memoryUsage * 0.8 + targetMem * 0.2).toFixed(1)),
          dbPoolUsage: Math.round(prev.dbPoolUsage * 0.7 + targetDb * 0.3),
          estCompletion
        };
      });
    }, 3000);
    return () => clearInterval(interval);
  }, [companyState]);

  async function loadStatus() {
    try {
      const response = await fetch(`/api/company/status?projectId=${projectId}`);
      if (response.ok) {
        const data = await response.json();
        setCompanyState(data);
      }
    } catch (err) {
      console.error("Failed to load company status:", err);
    }
  }

  const handleRunSprint = async () => {
    if (!promptInput.trim() || isRunning) return;
    setIsRunning(true);

    try {
      const response = await fetch("/api/company/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, prompt: promptInput }),
      });

      if (!response.ok) {
        throw new Error("Failed to start orchestrate SSE stream");
      }

      const reader = response.body?.getReader();
      if (!reader) return;

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value);
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const eventData = line.slice(6).trim();
            if (eventData === "[DONE]") {
              setIsRunning(false);
              break;
            }

            try {
              const parsed = JSON.parse(eventData);
              if (parsed.type === "progress" || parsed.type === "complete") {
                if (parsed.companyState) {
                  setCompanyState(parsed.companyState);
                } else {
                  const res = await fetch(`/api/company/status?projectId=${projectId}`);
                  if (res.ok) {
                    const state = await res.json();
                    setCompanyState(state);
                  }
                }
              }
            } catch (err) {
              console.warn("Parse stream error:", err);
            }
          }
        }
      }
    } catch (err) {
      console.error("Sprint execution failure:", err);
      setIsRunning(false);
    }
  };

  const handleReset = async () => {
    if (window.confirm("Are you sure you want to reset the company state and memory database?")) {
      try {
        const res = await fetch("/api/company/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ projectId }),
        });
        if (res.ok) {
          const data = await res.json();
          setCompanyState(data);
          setPromptInput("");
        }
      } catch (err) {
        console.error("Failed to reset company state:", err);
      }
    }
  };

  const handleApproveAction = async (approvalId: string) => {
    try {
      const res = await fetch("/api/company/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, approvalId })
      });
      if (res.ok) {
        const data = await res.json();
        setCompanyState(data.state);
        alert("Action approved! The AI Agent has been authorized to continue.");
      }
    } catch (err) {
      console.error("Failed to approve action:", err);
    }
  };

  const handleRejectAction = async (approvalId: string) => {
    try {
      const res = await fetch("/api/company/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, approvalId })
      });
      if (res.ok) {
        const data = await res.json();
        setCompanyState(data.state);
        alert("Action rejected. The AI Agent will rollback or retry without this action.");
      }
    } catch (err) {
      console.error("Failed to reject action:", err);
    }
  };

  const handleAddFeedback = async () => {
    if (!feedbackInput.trim() || submittingFeedback) return;
    setSubmittingFeedback(true);
    try {
      const res = await fetch("/api/company/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, feedbackText: feedbackInput })
      });
      if (res.ok) {
        const data = await res.json();
        setCompanyState(data);
        setFeedbackInput("");
        alert("Feedback ingested, scored, and mapped to backlog stories!");
      }
    } catch (err) {
      alert("Failed to ingest feedback.");
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleAddKnowledge = async () => {
    if (!newLearnTitle.trim() || !newLearnCode.trim() || submittingLearn) return;
    setSubmittingLearn(true);
    try {
      const res = await fetch("/api/company/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          title: newLearnTitle,
          snippet: newLearnCode,
          category: newLearnCat,
          tags: [newLearnCat, "custom"]
        })
      });
      if (res.ok) {
        const data = await res.json();
        setCompanyState(data);
        setNewLearnTitle("");
        setNewLearnCode("");
        alert("Reusable architectural template saved to organizational memory!");
      }
    } catch (err) {
      alert("Failed to save template.");
    } finally {
      setSubmittingLearn(false);
    }
  };

  if (!companyState) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-[#020e08] text-white/50 gap-3 font-sans">
        <RefreshCw className="w-8 h-8 animate-spin text-[#00c896]" />
        <span className="text-xs font-medium">Loading AI Autonomous Company State...</span>
      </div>
    );
  }

  const agents = Object.values(companyState.agents || {});
  const messages = companyState.messages || [];
  const latestSprint = companyState.sprints?.[companyState.sprints.length - 1];
  const observability = companyState.observability || {
    totalTokensInput: 0,
    totalTokensOutput: 0,
    totalApiCost: 0,
    totalLatencyMs: 0,
    buildCount: 0,
    testCount: 0,
    successCount: 0,
    failureCount: 0,
  };

  const pendingApprovals = companyState.pendingApprovals || [];
  const eventLogs = companyState.eventLogs || [];
  const activeRoadmap = companyState.roadmap?.[companyState.roadmap.length - 1] || null;

  return (
    <div className="flex-1 flex flex-col bg-[#020e08] text-white overflow-hidden font-sans">
      
      {/* Top Corporate Status Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-teal-950/20 px-6 py-4 bg-[#031d10] shrink-0 gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-[#00c896]/10 p-2 rounded-xl border border-[#00c896]/20">
            <Network className="w-6 h-6 text-[#00c896]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white tracking-wide uppercase">AutoGenesis Software Co.</h2>
              <span className="text-[8px] bg-emerald-500/10 text-emerald-400 font-bold px-2 py-0.5 rounded-full border border-emerald-500/20 uppercase tracking-widest animate-pulse">
                Autonomous Workforce Active
              </span>
            </div>
            <p className="text-[10px] text-white/40 mt-0.5"> Sarah (CEO) • Peter (PM) • Alice (Architect) • Engineers & Specialized Security/QA Agents </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isRunning ? (
            <span className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs font-semibold animate-pulse">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Sprint Executing...
            </span>
          ) : (
            <button
              onClick={handleReset}
              className="px-3 py-1.5 rounded-xl border border-teal-950/30 hover:bg-white/5 text-xs text-white/60 hover:text-white/90 transition cursor-pointer"
            >
              Reset Company Database
            </button>
          )}
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="flex border-b border-teal-950/20 bg-[#020e08] shrink-0 overflow-x-auto scrollbar-none gap-2">
        {([
          { key: "overview", label: "Executive Roadmap", icon: Award },
          { key: "backlog", label: "Product Backlog", icon: KanbanSquare },
          { key: "feedback", label: "Feedback Scoring", icon: MessageSquare },
          { key: "qa-releases", label: "QA & Release Logs", icon: ShieldCheck },
          { key: "knowledge", label: "Knowledge Graph", icon: Cpu },
          { key: "analytics", label: "Executive Telemetry", icon: TrendingUp },
        ] as const).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`flex items-center gap-1.5 px-5 py-3 border-b-2 text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeTab === t.key
                  ? "border-[#00c896] text-[#00c896]"
                  : "border-transparent text-white/40 hover:text-white/70"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Human Approval Alert Banner */}
      {pendingApprovals.length > 0 && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0 shadow-lg">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-amber-200">Human Approval Required</div>
              <p className="text-[11px] text-white/60 mt-0.5">
                The orchestrator is paused. An agent requires manual confirmation before performing this high-risk action:
              </p>
              <div className="mt-2 space-y-1 font-mono text-[10px] text-amber-400/90 bg-black/40 p-2.5 rounded-lg border border-amber-500/10 max-w-xl">
                {pendingApprovals[0].description}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleRejectAction(pendingApprovals[0].id)}
              className="px-4 py-2 border border-red-500/30 hover:border-red-500/50 hover:bg-red-500/10 rounded-xl text-xs text-red-400 transition cursor-pointer"
            >
              Deny
            </button>
            <button
              onClick={() => handleApproveAction(pendingApprovals[0].id)}
              className="px-4 py-2 bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 rounded-xl text-xs font-bold text-white shadow-md transition cursor-pointer"
            >
              Grant Permission
            </button>
          </div>
        </div>
      )}

      {/* Main Content Layout splits */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Left Side: Sprint Executions, Task lists & Graph */}
        <div className="w-1/2 flex flex-col border-r border-teal-950/20 overflow-y-auto p-6 space-y-6 bg-[#010805]">
          
          {/* Instruction prompt card */}
          <div className="bg-[#031d10]/40 rounded-2xl border border-teal-950/20 p-5 space-y-4 shadow-xl">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#00c896]" />
              <span className="text-xs font-bold text-white/80 uppercase tracking-wider">Launch Collaborative AI Sprint</span>
            </div>
            <textarea
              disabled={isRunning}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Assign goals to the agent company (e.g. Build an administrative dashboard containing auth tables, schema index optimizations, RLS checks, and automated unit tests)..."
              className="w-full h-24 bg-black/40 rounded-xl border border-teal-950/30 p-3.5 text-xs text-white/90 focus:outline-none focus:border-[#00c896]/50 placeholder-white/20 resize-none font-mono leading-relaxed"
            />
            <button
              onClick={handleRunSprint}
              disabled={isRunning || !promptInput.trim()}
              className="w-full py-2.5 rounded-xl bg-[#00c896] hover:bg-[#00b080] disabled:bg-zinc-800 disabled:text-white/30 text-black font-semibold text-xs transition duration-200 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isRunning ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Sprint Executing...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" /> Run Company Sprint
                </>
              )}
            </button>
          </div>

          {/* Sprints Dependency Graph Vis (Part 5) */}
          <div className="bg-[#031d10]/20 border border-teal-950/25 rounded-2xl p-5 space-y-4 shadow-md">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-white/80 uppercase tracking-wider">Sprint Task Dependency Graph</span>
              {latestSprint && (
                <span className="text-[10px] bg-teal-500/10 text-teal-400 border border-teal-500/25 px-2 py-0.5 rounded font-mono">
                  {latestSprint.goal}
                </span>
              )}
            </div>

            {latestSprint && latestSprint.tasks?.length > 0 ? (
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-2 gap-3">
                  {latestSprint.tasks.map((task) => {
                    const statusColors = {
                      pending: "border-teal-950/30 bg-black/20 text-white/40",
                      running: "border-yellow-500/35 bg-yellow-500/5 text-yellow-400 animate-pulse",
                      completed: "border-[#00c896]/35 bg-[#00c896]/5 text-[#00c896]",
                      failed: "border-red-500/35 bg-red-500/5 text-red-400",
                      awaiting_approval: "border-amber-500/35 bg-amber-500/5 text-amber-400 animate-pulse"
                    };

                    return (
                      <div
                        key={task.id}
                        className={`border rounded-xl p-3.5 text-xs flex flex-col justify-between ${statusColors[task.status] || statusColors.pending}`}
                      >
                        <div>
                          <div className="font-bold flex items-center justify-between">
                            <span className="truncate max-w-[130px]">{task.title}</span>
                            <span className="text-[8px] uppercase tracking-wide opacity-50 font-bold text-purple-400">{task.assignedRole}</span>
                          </div>
                          <p className="text-[10px] opacity-60 mt-1 line-clamp-2 leading-relaxed">{task.description}</p>
                        </div>
                        <div className="mt-3 pt-2 border-t border-teal-950/10 flex items-center justify-between">
                          <span className="text-[8px] uppercase tracking-wide opacity-50">Retries: {task.retries || 0}</span>
                          {task.dependencies.length > 0 && (
                            <div className="flex items-center gap-1 text-[8px] opacity-40">
                              <Layers className="w-2.5 h-2.5" /> Needs: {task.dependencies.join(", ")}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="text-xs text-white/30 italic text-center py-6 bg-black/10 rounded-2xl">
                No active task dependency graph. Input instructions and run a sprint.
              </div>
            )}
          </div>

        </div>

        {/* Right Side: Navigation Tab Outputs */}
        <div className="w-1/2 flex flex-col bg-[#020e08] overflow-hidden">
          
          {/* TAB: CEO STRATEGIC VISION */}
          {activeTab === "overview" && (
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/40">CEO Quarterly Roadmaps</h3>
                <span className="text-[10px] text-white/40">Sarah (CEO) active</span>
              </div>

              {activeRoadmap ? (
                <div className="space-y-6">
                  {/* Roadmaps goals card */}
                  <div className="bg-[#031d10]/40 border border-teal-950/30 rounded-2xl p-5 space-y-3">
                    <span className="text-[10px] text-white/40 uppercase font-bold tracking-wider">Quarterly Objectives</span>
                    <ul className="space-y-2.5">
                      {activeRoadmap.goals.map((goal, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs">
                          <CheckCircle2 className="w-4 h-4 text-[#00c896] shrink-0 mt-0.5" />
                          <span className="text-white/80">{goal}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Milestones timeline check */}
                  <div className="space-y-3">
                    <span className="text-[10px] text-white/40 uppercase font-bold tracking-wider block">Milestones & Budgets Allocations</span>
                    <div className="space-y-3">
                      {activeRoadmap.milestones.map((m, idx) => (
                        <div key={idx} className="p-4 rounded-2xl bg-black/40 border border-teal-950/20 flex justify-between items-center">
                          <div className="space-y-1">
                            <span className="text-xs font-bold text-white/90">{m.name}</span>
                            <div className="flex gap-2 text-[10px] text-white/40">
                              <span>Target: {m.target}</span>
                              <span>•</span>
                              <span className="capitalize">Risk: {m.risk}</span>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-xs font-bold text-[#00c896] block">${m.budgetEst}</span>
                            <span className="text-[8px] bg-teal-950/40 text-[#00c896] px-2 py-0.5 rounded-full capitalize border border-[#00c896]/10 font-bold">
                              {m.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-black/35 rounded-2xl p-4 border border-teal-950/20 text-xs text-white/50 leading-relaxed">
                    <span className="font-bold text-white/70 block mb-1">CEO Executive Risk Assessment</span>
                    {activeRoadmap.risk}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-white/30 italic text-center py-12 bg-black/10 rounded-2xl">
                  No roadmap goals generated. Run a company sprint to formulate the vision.
                </div>
              )}

            </div>
          )}

          {/* TAB: PM BACKLOG & STORIES */}
          {activeTab === "backlog" && (
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/40">Product Backlog Stories</h3>
                <span className="text-[10px] text-white/40">Peter (PM) active</span>
              </div>

              {companyState.backlog && companyState.backlog.length > 0 ? (
                <div className="space-y-4">
                  {/* Competitor study */}
                  <div className="bg-black/40 border border-teal-950/20 rounded-2xl p-4 text-xs text-white/50">
                    <span className="font-bold text-white/70 block mb-1">PM Competitor study & Value Prop</span>
                    {companyState.sharedMemory.architecture || "Competitive study pending"}
                  </div>

                  <div className="space-y-3">
                    {companyState.backlog.map((story) => (
                      <div key={story.storyId} className="p-4 bg-[#031d10]/30 border border-teal-950/25 rounded-2xl space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-bold text-white/90">{story.storyId}: {story.title}</span>
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full capitalize ${
                            story.priority === "high" ? "bg-red-500/10 text-red-400 border border-red-500/20" :
                            story.priority === "medium" ? "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20" :
                            "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                          }`}>
                            {story.priority} Priority
                          </span>
                        </div>
                        <p className="text-[11px] text-white/60 font-mono leading-relaxed">{story.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-white/30 italic text-center py-12 bg-black/10 rounded-2xl">
                  No prioritized user stories backlogged yet. Run a company sprint.
                </div>
              )}

            </div>
          )}

          {/* TAB: CUSTOMER FEEDBACK INTELLIGENCE */}
          {activeTab === "feedback" && (
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/40">Feedback Intelligence</h3>
                <span className="text-[10px] text-white/40">Duplicate checks & Priority Scoring active</span>
              </div>

              {/* Feed ingestion form */}
              <div className="p-4 bg-[#031d10]/30 border border-teal-950/20 rounded-2xl space-y-3 shadow-md">
                <span className="text-[10px] text-white/40 uppercase font-bold tracking-wider">Ingest Customer Feedback</span>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    placeholder="e.g. The database responses are slow when searching user profiles..."
                    value={feedbackInput}
                    onChange={(e) => setFeedbackInput(e.target.value)}
                    className="flex-1 bg-black/40 border border-teal-950/30 rounded-xl px-3.5 py-1.5 text-xs text-white focus:outline-none placeholder-white/20"
                  />
                  <button
                    onClick={handleAddFeedback}
                    disabled={submittingFeedback || !feedbackInput.trim()}
                    className="btn-aurora-primary px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {submittingFeedback ? "Ingesting..." : "Ingest"}
                  </button>
                </div>
              </div>

              {/* Ingested feedbacks list */}
              <div className="space-y-3">
                {(!companyState.feedback || companyState.feedback.length === 0) ? (
                  <div className="text-xs text-white/30 italic text-center py-12 bg-black/10 rounded-2xl">
                    No customer feedbacks submitted. Submit feedback to evaluate auto-scheduling.
                  </div>
                ) : (
                  companyState.feedback.slice().reverse().map((fb) => (
                    <div key={fb.id} className="p-4 bg-[#031d10]/10 border border-teal-950/20 rounded-2xl flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <span className="text-xs font-bold text-white/80 block">{fb.text}</span>
                        <div className="flex gap-2 text-[10px] text-white/40">
                          <span className="capitalize text-[#00c896]">{fb.category}</span>
                          <span>•</span>
                          <span>Priority Score: {fb.score}</span>
                          <span>•</span>
                          <span>{fb.duplicate ? "Duplicate" : "Original"}</span>
                        </div>
                        <p className="text-[10px] text-white/50 italic leading-relaxed pt-1.5 border-t border-teal-950/10 mt-1">
                          Mapped User Story: {fb.userStory}
                        </p>
                      </div>
                      <span className="text-[10px] text-white/35 font-mono">{new Date(fb.timestamp).toLocaleTimeString()}</span>
                    </div>
                  ))
                )}
              </div>

            </div>
          )}

          {/* TAB: QA & RELEASE LOGS */}
          {activeTab === "qa-releases" && (
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/40">QA & Release Logs</h3>
                <span className="text-[10px] text-white/40">Dan (Release Manager) active</span>
              </div>

              {/* Release logs list */}
              {(!companyState.releases || companyState.releases.length === 0) ? (
                <div className="text-xs text-white/30 italic text-center py-12 bg-black/10 rounded-2xl">
                  No releases issued. Run a company sprint to compile version tag records.
                </div>
              ) : (
                companyState.releases.slice().reverse().map((rel, idx) => (
                  <div key={idx} className="p-4 bg-[#031d10]/30 border border-teal-950/25 rounded-2xl space-y-3">
                    <div className="flex justify-between items-center border-b border-teal-950/15 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#00c896] font-mono">v{rel.version}</span>
                        <span className="text-[9px] bg-emerald-500/10 text-emerald-400 font-bold px-2 py-0.5 rounded border border-emerald-500/10 uppercase font-sans">
                          {rel.strategy} Deployed
                        </span>
                      </div>
                      <span className="text-[10px] text-white/40 font-mono">{new Date(rel.timestamp).toLocaleDateString()}</span>
                    </div>

                    <div className="space-y-1 text-xs">
                      <span className="text-white/45 font-bold uppercase text-[9px] tracking-wider block">Release Summary</span>
                      <p className="text-white/75 font-mono">{rel.releaseNotes}</p>
                    </div>

                    <div className="space-y-1 text-xs pt-1.5 border-t border-teal-950/10">
                      <span className="text-white/45 font-bold uppercase text-[9px] tracking-wider block">Build Changelog</span>
                      <ul className="space-y-1 font-mono text-white/60">
                        {rel.changelog.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))
              )}

            </div>
          )}

          {/* TAB: ORGANIZATIONAL SHARED MEMORY KNOWLEDGE GRAPH */}
          {activeTab === "knowledge" && (
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              
              <div className="flex justify-between items-center border-b border-teal-950/20 pb-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#00c896]">Shared Knowledge Graph Memory</h3>
                  <p className="text-[9px] text-white/40 mt-0.5">Project-wide memory accessible to all collaborative agents</p>
                </div>
                <span className="text-[10px] text-white/45 font-mono font-semibold uppercase bg-teal-950/40 border border-teal-950/30 px-2 py-0.5 rounded">GRAPH ACTIVE</span>
              </div>

              {/* Ingestion block */}
              <div className="p-4 bg-[#031d10]/30 border border-teal-950/20 rounded-2xl space-y-3 shadow-md">
                <span className="text-[10px] text-white/40 uppercase font-bold tracking-wider">Cache Shared Reusable Template</span>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      placeholder="Template Title (e.g. Supabase Auth Context Provider)"
                      value={newLearnTitle}
                      onChange={(e) => setNewLearnTitle(e.target.value)}
                      className="flex-1 bg-black/40 border border-teal-950/30 rounded-xl px-3.5 py-1.5 text-xs text-white focus:outline-none placeholder-white/20"
                    />
                    <select
                      value={newLearnCat}
                      onChange={(e) => setNewLearnCat(e.target.value)}
                      className="bg-black/40 border border-teal-950/30 rounded-xl text-xs px-2 py-1 text-white/70 focus:outline-none"
                    >
                      <option value="frontend">Frontend</option>
                      <option value="backend">Backend</option>
                      <option value="database">Database</option>
                      <option value="devops">DevOps</option>
                    </select>
                  </div>
                  <textarea 
                    placeholder="Code snippet or template instructions..."
                    value={newLearnCode}
                    onChange={(e) => setNewLearnCode(e.target.value)}
                    className="w-full h-16 bg-black/40 border border-teal-950/30 rounded-xl p-3 text-xs text-white/80 focus:outline-none font-mono placeholder-white/20 resize-none"
                  />
                  <button
                    onClick={handleAddKnowledge}
                    disabled={submittingLearn || !newLearnTitle.trim() || !newLearnCode.trim()}
                    className="btn-aurora-primary w-full py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {submittingLearn ? "Saving..." : "Save Template Cache"}
                  </button>
                </div>
              </div>

              {/* Shared Knowledge Graph Nodes */}
              <div className="space-y-4">
                <span className="text-[10px] text-white/45 font-bold uppercase tracking-wider block">Graph Nodes</span>
                
                {/* Requirements & Architecture */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-black/40 border border-teal-950/20 rounded-2xl space-y-1.5">
                    <div className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                      <CheckSquare className="w-3.5 h-3.5" /> Requirements
                    </div>
                    <p className="text-[11px] text-white/70 font-mono leading-relaxed line-clamp-4">
                      {companyState.sharedMemory.requirements || "No active sprint requirements stored."}
                    </p>
                  </div>
                  <div className="p-4 bg-black/40 border border-teal-950/20 rounded-2xl space-y-1.5">
                    <div className="text-[10px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" /> Architecture
                    </div>
                    <p className="text-[11px] text-white/70 font-mono leading-relaxed line-clamp-4">
                      {companyState.sharedMemory.architecture || "No architecture configurations design."}
                    </p>
                  </div>
                </div>

                {/* APIs & DB Schema */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-black/40 border border-teal-950/20 rounded-2xl space-y-1.5">
                    <div className="text-[10px] font-bold text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5" /> API Contracts
                    </div>
                    <pre className="text-[9px] text-[#00c896]/90 font-mono leading-relaxed line-clamp-4 overflow-x-auto whitespace-pre-wrap">
                      {companyState.sharedMemory.apis || "No API contracts implemented."}
                    </pre>
                  </div>
                  <div className="p-4 bg-black/40 border border-teal-950/20 rounded-2xl space-y-1.5">
                    <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Database className="w-3.5 h-3.5" /> Database Schema
                    </div>
                    <pre className="text-[9px] text-[#00c896]/90 font-mono leading-relaxed line-clamp-4 overflow-x-auto whitespace-pre-wrap">
                      {companyState.sharedMemory.database || "No database schemas designs."}
                    </pre>
                  </div>
                </div>

                {/* Components & Design System */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-black/40 border border-teal-950/20 rounded-2xl space-y-1.5">
                    <div className="text-[10px] font-bold text-pink-400 uppercase tracking-wider flex items-center gap-1.5">
                      <FileCode className="w-3.5 h-3.5" /> Generated Components
                    </div>
                    <pre className="text-[9px] text-white/60 font-mono leading-relaxed line-clamp-4 overflow-x-auto whitespace-pre-wrap">
                      {companyState.sharedMemory.components || "No UI components listed."}
                    </pre>
                  </div>
                  <div className="p-4 bg-black/40 border border-teal-950/20 rounded-2xl space-y-1.5">
                    <div className="text-[10px] font-bold text-[#00c896] uppercase tracking-wider flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5" /> Design System
                    </div>
                    <pre className="text-[9px] text-white/60 font-mono leading-relaxed line-clamp-4 overflow-x-auto whitespace-pre-wrap">
                      {companyState.sharedMemory.designSystem}
                    </pre>
                  </div>
                </div>

                {/* Coding Standards & Completed tasks */}
                <div className="p-4 bg-black/40 border border-teal-950/20 rounded-2xl space-y-1.5">
                  <div className="text-[10px] font-bold text-teal-400 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5" /> Coding Standards & conventions
                  </div>
                  <p className="text-[11px] text-white/70 font-mono leading-relaxed">
                    {companyState.sharedMemory.codingStandards}
                  </p>
                </div>

                {/* Completed Sprint Tasks */}
                <div className="p-4 bg-black/40 border border-teal-950/20 rounded-2xl space-y-1.5">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Completed Sprint Tasks History</span>
                  <ul className="space-y-1 text-xs font-mono text-white/60">
                    {companyState.sharedMemory.completedTasks && companyState.sharedMemory.completedTasks.length > 0 ? (
                      companyState.sharedMemory.completedTasks.map((t, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-[#00c896]" /> {t}
                        </li>
                      ))
                    ) : (
                      <span className="italic text-white/30 text-[11px]">No tasks logged in memory.</span>
                    )}
                  </ul>
                </div>
              </div>

            </div>
          )}

          {/* TAB: EXECUTIVE REAL-TIME TELEMETRY */}
          {activeTab === "analytics" && (
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              
              <div className="flex justify-between items-center border-b border-teal-950/20 pb-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white/40">Real-Time Executive Analytics</h3>
                  <p className="text-[9px] text-[#00c896] mt-0.5 flex items-center gap-1.5 animate-pulse font-mono font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> LIVE RESOURCE TELEMETRY
                  </p>
                </div>
                <span className="text-[10px] text-[#00c896] font-mono font-bold">UPTIME: 100%</span>
              </div>

              {/* Resource meters */}
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 bg-black/40 border border-teal-950/20 rounded-2xl text-center space-y-2">
                  <span className="text-[9px] uppercase tracking-wider font-bold text-white/40 block">CPU Load</span>
                  <div className="text-xl font-mono font-bold text-white">{telemetry.cpuUsage}%</div>
                  <div className="w-full bg-teal-950/40 rounded-full h-1.5 border border-teal-950/10">
                    <div className="bg-[#00c896] h-1.5 rounded-full transition-all duration-500" style={{ width: `${telemetry.cpuUsage}%` }} />
                  </div>
                </div>
                <div className="p-4 bg-black/40 border border-teal-950/20 rounded-2xl text-center space-y-2">
                  <span className="text-[9px] uppercase tracking-wider font-bold text-white/40 block">RAM Usage</span>
                  <div className="text-xl font-mono font-bold text-white">{telemetry.memoryUsage} GB</div>
                  <div className="w-full bg-teal-950/40 rounded-full h-1.5 border border-teal-950/10">
                    <div className="bg-purple-400 h-1.5 rounded-full transition-all duration-500" style={{ width: `${(telemetry.memoryUsage / 8.0) * 100}%` }} />
                  </div>
                </div>
                <div className="p-4 bg-black/40 border border-teal-950/20 rounded-2xl text-center space-y-2">
                  <span className="text-[9px] uppercase tracking-wider font-bold text-white/40 block">DB Pool Load</span>
                  <div className="text-xl font-mono font-bold text-white">{telemetry.dbPoolUsage}%</div>
                  <div className="w-full bg-teal-950/40 rounded-full h-1.5 border border-teal-950/10">
                    <div className="bg-blue-400 h-1.5 rounded-full transition-all duration-500" style={{ width: `${telemetry.dbPoolUsage}%` }} />
                  </div>
                </div>
              </div>

              {companyState.analytics ? (
                <div className="space-y-6">
                  
                  {/* Company Overview */}
                  <div className="p-4 rounded-2xl bg-[#031d10]/20 border border-teal-950/20 space-y-3">
                    <span className="text-[10px] text-white/45 uppercase font-bold tracking-wider">Company Overview</span>
                    <div className="grid grid-cols-3 gap-3 font-mono text-xs">
                      <div className="bg-black/30 p-2.5 rounded-xl text-center">
                        <span className="text-[9px] text-white/35 block mb-1">Active Projects</span>
                        <span className="text-white font-bold">{companyState.analytics.companyOverview.activeProjects}</span>
                      </div>
                      <div className="bg-black/30 p-2.5 rounded-xl text-center">
                        <span className="text-[9px] text-white/35 block mb-1">Employee Agents</span>
                        <span className="text-white font-bold">{companyState.analytics.companyOverview.activeAgents}</span>
                      </div>
                      <div className="bg-black/30 p-2.5 rounded-xl text-center">
                        <span className="text-[9px] text-white/35 block mb-1">Simulated ARR</span>
                        <span className="text-[#00c896] font-bold">${companyState.analytics.companyOverview.simulatedRevenue}</span>
                      </div>
                    </div>
                  </div>

                  {/* Grid of details metrics */}
                  <div className="grid grid-cols-2 gap-4">
                    
                    {/* Engineering metrics */}
                    <div className="p-4 rounded-2xl bg-[#031d10]/10 border border-teal-950/20 space-y-2">
                      <span className="text-[10px] text-white/45 uppercase font-bold tracking-wider block border-b border-teal-950/10 pb-1.5">Engineering Metrics</span>
                      <div className="space-y-1.5 font-mono text-[10px] text-white/60">
                        <div className="flex justify-between">
                          <span>Build Success Rate</span>
                          <span className="text-[#00c896] font-bold">{companyState.analytics.engineeringMetrics.buildSuccessRate}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Test Coverage</span>
                          <span className="text-white/80 font-bold">{companyState.analytics.engineeringMetrics.testCoverage}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Avg Cycle Time</span>
                          <span className="text-white/80">{(companyState.analytics.engineeringMetrics.cycleTimeMs / 1000).toFixed(1)}s</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Technical Debt</span>
                          <span className="text-yellow-400">{companyState.analytics.engineeringMetrics.technicalDebtHrs} hrs</span>
                        </div>
                      </div>
                    </div>

                    {/* AI telemetry */}
                    <div className="p-4 rounded-2xl bg-[#031d10]/10 border border-teal-950/20 space-y-2">
                      <span className="text-[10px] text-white/45 uppercase font-bold tracking-wider block border-b border-teal-950/10 pb-1.5">AI Engine Metrics</span>
                      <div className="space-y-1.5 font-mono text-[10px] text-white/60">
                        <div className="flex justify-between">
                          <span>Prompt Efficiency</span>
                          <span className="text-[#00c896] font-bold">{companyState.analytics.aiMetrics.promptEfficiencyPercent}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Agent Productivity</span>
                          <span className="text-white/80 font-bold">{companyState.analytics.aiMetrics.agentProductivityPercent}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Avg Model Latency</span>
                          <span className="text-white/80">{companyState.analytics.aiMetrics.modelLatencyMs} ms</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Estimated Completion</span>
                          <span className="text-yellow-400 font-bold">{telemetry.estCompletion}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                </div>
              ) : (
                <div className="text-xs text-white/30 italic text-center py-12">
                  Analytics database failed to load.
                </div>
              )}

            </div>
          )}

          {/* RIGHT SIDE PANEL DOCK TABS: AGENTS & LIVE CHATS */}
          {activeTab !== "qa-releases" && activeTab !== "feedback" && activeTab !== "knowledge" && activeTab !== "analytics" && (
            <div className="flex-1 flex flex-col min-h-0 border-t border-teal-950/20 bg-[#010805]">
              {/* Sub tabs header */}
              <div className="flex bg-[#031d10]/20 border-b border-teal-950/20 px-4 pt-1 shrink-0 gap-2">
                {(
                  [
                    { id: "agents", label: "Active Team Agents", icon: Users },
                    { id: "communication", label: "Agent Communications Feed", icon: MessageSquare },
                    { id: "eventlogs", label: "Event Bus Log", icon: GitMerge },
                    { id: "sprints", label: "Retrospectives log", icon: Layers },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeSubTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveSubTab(tab.id)}
                      className={`flex items-center gap-1.5 px-4 py-3 text-[11px] font-medium border-b-2 transition-all cursor-pointer ${
                        isActive
                          ? "border-[#00c896] text-[#00c896] bg-[#031d10]/10"
                          : "border-transparent text-white/40 hover:text-white/70"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Sub tab body content */}
              <div className="flex-1 overflow-y-auto p-6 min-h-0">
                
                {/* TAB: ACTIVE AGENTS */}
                {activeSubTab === "agents" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      {agents.length === 0 ? (
                        <div className="col-span-2 text-xs text-white/30 italic text-center py-6 bg-black/10 rounded-2xl">
                          No agent profiles loaded. Run a sprint to bootstrap.
                        </div>
                      ) : (
                        agents.map((agent) => {
                          const statusBadges = {
                            idle: "bg-white/5 text-white/40 border-white/10",
                            planning: "bg-blue-500/10 text-blue-400 border-blue-500/20 animate-pulse",
                            coding: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20 animate-pulse",
                            reviewing: "bg-purple-500/10 text-purple-400 border-purple-500/20 animate-pulse",
                            failed: "bg-red-500/10 text-red-400 border-red-500/20",
                            awaiting_approval: "bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse"
                          };

                          return (
                            <div
                              key={agent.id}
                              onClick={() => setSelectedAgent(agent)}
                              className="bg-black/35 hover:bg-black/55 border border-teal-950/20 hover:border-teal-500/30 rounded-2xl p-4 space-y-3 flex flex-col justify-between shadow-md transition duration-200 cursor-pointer"
                            >
                              <div>
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-white/85 truncate max-w-[100px]">{agent.name}</span>
                                  <span
                                    className={`text-[8px] font-bold uppercase border px-1.5 py-0.5 rounded ${
                                      statusBadges[agent.status] || statusBadges.idle
                                    }`}
                                  >
                                    {agent.status}
                                  </span>
                                </div>
                                <p className="text-[9px] uppercase tracking-wide text-white/40 mt-0.5 truncate">{agent.role}</p>
                              </div>

                              <div className="space-y-1.5">
                                <div className="flex justify-between text-[8px] text-white/35 font-mono">
                                  <span>Confidence</span>
                                  <span className="text-[#00c896] font-bold">{agent.confidenceScore || 95}%</span>
                                </div>
                                <div className="w-full bg-teal-950/40 rounded-full h-1 border border-teal-950/10">
                                  <div className="bg-[#00c896] h-1 rounded-full" style={{ width: `${agent.confidenceScore || 95}%` }} />
                                </div>
                              </div>

                              <div className="border-t border-teal-950/10 pt-2 space-y-1 flex justify-between items-center text-[8px] text-white/35">
                                <span>API cost: <span className="text-[#00c896] font-mono">${(agent.performance.totalApiCost || 0).toFixed(4)}</span></span>
                                <span>Files: <span className="text-white/70 font-mono">{(agent.filesOwned || []).length}</span></span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* TAB: COMMUNICATIONS FEED */}
                {activeSubTab === "communication" && (
                  <div className="flex flex-col h-full space-y-4">
                    <div className="flex-1 bg-black/25 border border-teal-950/20 rounded-2xl p-4 overflow-y-auto space-y-3.5 h-[340px] max-h-[340px] scrollbar-thin font-mono text-[11px] leading-relaxed">
                      {messages.length === 0 ? (
                        <div className="text-xs text-white/30 italic text-center py-12">
                          No communications recorded. Start a sprint to watch agents dialogue.
                        </div>
                      ) : (
                        messages.map((msg) => {
                          const colors = {
                            chat: "text-blue-400 bg-blue-500/10",
                            task_assignment: "text-yellow-400 bg-yellow-500/10",
                            code_review: "text-purple-400 bg-purple-500/10",
                            build_result: "text-cyan-400 bg-cyan-500/10",
                            decision: "text-orange-400 bg-orange-500/10",
                            approval: "text-[#00c896] bg-[#00c896]/10",
                            event: "text-[#00c896] bg-[#00c896]/10"
                          }[msg.type] || "text-white/50 bg-white/5";

                          return (
                            <div key={msg.id} className="space-y-1 bg-white/[0.01] p-2.5 rounded border border-teal-950/15">
                              <div className="flex items-center justify-between text-[9px] text-white/30">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-white/70">{msg.fromName}</span>
                                  <span className={`px-1.5 py-0.5 rounded text-[8px] uppercase font-bold tracking-wider ${colors}`}>
                                    {msg.type}
                                  </span>
                                </div>
                                <span>{new Date(msg.timestamp).toLocaleTimeString()}</span>
                              </div>
                              <p className="text-white/80 whitespace-pre-wrap">{msg.content}</p>
                            </div>
                          );
                        })
                      )}
                      <div ref={messagesEndRef} />
                    </div>
                  </div>
                )}

                {/* TAB: EVENT BUS LOG */}
                {activeSubTab === "eventlogs" && (
                  <div className="flex flex-col h-full space-y-4">
                    <div className="flex-1 bg-black/25 border border-teal-950/20 rounded-2xl p-4 overflow-y-auto space-y-2 h-[340px] max-h-[340px] scrollbar-thin font-mono text-[10px] leading-relaxed">
                      {eventLogs.length === 0 ? (
                        <div className="text-xs text-white/30 italic text-center py-12">
                          No event bus messages dispatched.
                        </div>
                      ) : (
                        eventLogs.slice().reverse().map((ev) => {
                          const badges = {
                            TaskCreated: "text-blue-400 bg-blue-500/10 border-blue-500/20",
                            TaskAssigned: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
                            TaskStarted: "text-green-400 bg-green-500/10 border-green-500/20 animate-pulse",
                            TaskCompleted: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
                            NeedReview: "text-purple-400 bg-purple-500/10 border-purple-500/20",
                            NeedTesting: "text-teal-400 bg-teal-500/10 border-teal-500/20",
                            BugFound: "text-red-400 bg-red-500/10 border-red-500/20",
                            BugFixed: "text-[#00c896] bg-[#00c896]/10 border-[#00c896]/20",
                            DeployStarted: "text-pink-400 bg-pink-500/10 border-pink-500/20",
                            DeploySucceeded: "text-amber-400 bg-amber-500/10 border-amber-500/20",
                            NeedApproval: "text-orange-400 bg-orange-500/10 border-orange-500/20 animate-pulse"
                          }[ev.type] || "text-white/50 bg-white/5 border-white/10";

                          return (
                            <div key={ev.id} className="p-2 bg-black/40 rounded border border-teal-950/15 flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className={`text-[8px] font-bold border px-1 rounded uppercase ${badges}`}>{ev.type}</span>
                                  <span className="text-white/40">{ev.senderName}</span>
                                </div>
                                <div className="text-white/70 mt-1">{ev.details?.message || JSON.stringify(ev.details)}</div>
                              </div>
                              <span className="text-white/30 text-[8px] shrink-0 mt-0.5">{new Date(ev.timestamp).toLocaleTimeString()}</span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* TAB: RETROSPECTIVES SPRINTS */}
                {activeSubTab === "sprints" && (
                  <div className="space-y-4">
                    <div className="space-y-3.5">
                      {!companyState.sprints || companyState.sprints.length === 0 ? (
                        <div className="text-xs text-white/30 italic text-center py-6 bg-black/10 rounded-2xl">
                          No sprints recorded yet. Run a sprint to add log records.
                        </div>
                      ) : (
                        companyState.sprints.map((sprint, idx) => (
                          <div key={idx} className="bg-[#031d10]/15 border border-teal-950/20 rounded-2xl p-4 space-y-3">
                            <div className="flex justify-between items-center border-b border-teal-950/15 pb-2">
                              <span className="text-xs font-bold text-white">Sprint Cycle {idx + 1}</span>
                              <span className={`text-[9px] px-2 py-0.5 rounded uppercase font-bold ${
                                sprint.status === "completed" ? "bg-teal-500/15 text-teal-400 border border-teal-500/20" : "bg-yellow-500/15 text-yellow-400 border border-yellow-500/20 animate-pulse"
                              }`}>
                                {sprint.status}
                              </span>
                            </div>

                            <div className="text-xs text-white/70 space-y-1 font-mono">
                              <div className="font-semibold text-white/90">Goal: {sprint.goal}</div>
                              <div>Started: <span className="opacity-60">{new Date(sprint.startedAt).toLocaleString()}</span></div>
                              {sprint.completedAt && (
                                <div>Completed: <span className="opacity-60">{new Date(sprint.completedAt).toLocaleString()}</span></div>
                              )}
                            </div>

                            {sprint.retrospective && (
                              <div className="bg-black/25 rounded-xl p-2.5 text-[10px] text-white/50 border border-teal-950/10 font-mono">
                                <span className="font-bold text-white/70 uppercase text-[9px] tracking-wide block mb-1">Sprint Retrospective</span>
                                {sprint.retrospective}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>

      </div>

      {/* Selected Agent Overlay Modal */}
      <AnimatePresence>
        {selectedAgent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setSelectedAgent(null)}
            />
            <motion.div
              initial={{ scale: 0.95, y: 15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 15, opacity: 0 }}
              className="relative w-full max-w-lg bg-[#031d10] border border-teal-950/40 rounded-2xl p-6 shadow-2xl overflow-hidden flex flex-col max-h-[500px]"
            >
              <div className="flex justify-between items-start border-b border-teal-950/20 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white">{selectedAgent.name}</h3>
                  <p className="text-[9px] uppercase tracking-wide text-purple-400 mt-0.5">{selectedAgent.role}</p>
                </div>
                <button
                  onClick={() => setSelectedAgent(null)}
                  className="text-white/40 hover:text-white/80 transition p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-4 space-y-4 text-xs scrollbar-thin">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-black/35 p-3 rounded-xl border border-teal-950/20">
                    <span className="text-[9px] uppercase tracking-wider text-white/40 block mb-1">Confidence Score</span>
                    <span className="text-white font-mono font-bold text-sm">{selectedAgent.confidenceScore}%</span>
                  </div>
                  <div className="bg-black/35 p-3 rounded-xl border border-teal-950/20">
                    <span className="text-[9px] uppercase tracking-wider text-white/40 block mb-1">Total API Cost</span>
                    <span className="text-[#00c896] font-mono font-bold text-sm">${selectedAgent.performance.totalApiCost.toFixed(4)}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[9px] uppercase tracking-wider text-white/45 font-bold block">Files Owned / Created</span>
                  <div className="max-h-20 overflow-y-auto bg-black/45 rounded-xl border border-teal-950/15 p-2 font-mono text-[9px] text-white/60 space-y-1">
                    {selectedAgent.filesOwned && selectedAgent.filesOwned.length > 0 ? (
                      selectedAgent.filesOwned.map((f, i) => <div key={i} className="truncate">{f}</div>)
                    ) : (
                      <span className="italic text-white/20">No files owned yet.</span>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[9px] uppercase tracking-wider text-white/45 font-bold block">Execution Action Logs</span>
                  <div className="max-h-36 overflow-y-auto bg-black/45 rounded-xl border border-teal-950/15 p-2.5 font-mono text-[9px] text-[#00c896]/80 space-y-1.5 leading-normal">
                    {selectedAgent.executionLogs && selectedAgent.executionLogs.length > 0 ? (
                      selectedAgent.executionLogs.slice().reverse().map((log, i) => <div key={i}>{log}</div>)
                    ) : (
                      <span className="italic text-white/20">No execution logs recorded.</span>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
