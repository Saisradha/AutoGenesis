"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Users,
  MessageSquare,
  Cpu,
  GitMerge,
  Server,
  Terminal,
  Activity,
  Play,
  RefreshCw,
  TrendingUp,
  Award,
  AlertCircle,
  HelpCircle,
  FileText,
  DollarSign,
  Layers,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";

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
  status: "idle" | "planning" | "coding" | "reviewing" | "failed";
  currentTaskId: string | null;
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
  status: "pending" | "running" | "completed" | "failed";
}

interface CompanyState {
  agents: Record<string, AgentState>;
  messages: CompanyMessage[];
  sharedMemory: {
    requirements: string;
    architecture: string;
    decisions: string[];
    conventions: string;
    userPreferences: string;
  };
  sprints: Array<{
    id: string;
    goal: string;
    status: string;
    tasks: CompanyTask[];
    startedAt: string;
    completedAt: string | null;
    retrospective?: string;
  }>;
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
  const [activeSubTab, setActiveSubTab] = useState<"agents" | "communication" | "sprints" | "observability">("agents");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load initial company status
  useEffect(() => {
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
    loadStatus();
  }, [projectId]);

  // Scroll to bottom of message list whenever new messages arrive
  useEffect(() => {
    if (activeSubTab === "communication") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [companyState?.messages, activeSubTab]);

  const handleRunSprint = async () => {
    if (!promptInput.trim() || isRunning) return;
    setIsRunning(true);
    setCompanyState(null);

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
                // Fetch full fresh state on status updates
                const res = await fetch(`/api/company/status?projectId=${projectId}`);
                if (res.ok) {
                  const state = await res.json();
                  setCompanyState(state);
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

  if (!companyState) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-[#1b1b1c] text-white/50 gap-3 font-sans">
        <RefreshCw className="w-8 h-8 animate-spin text-[#00c896]" />
        <span className="text-xs font-medium">Loading AI Autonomous Company...</span>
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

  return (
    <div className="flex flex-col h-full bg-[#141416] text-white overflow-hidden font-sans border-l border-[#232325]">
      {/* Header bar */}
      <div className="flex items-center justify-between px-6 py-4 bg-[#1b1b1d] border-b border-[#232325] shrink-0">
        <div className="flex items-center gap-3">
          <div className="bg-[#00c896]/10 p-2 rounded-lg border border-[#00c896]/20">
            <Users className="w-5 h-5 text-[#00c896]" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white tracking-wide uppercase">AutoGenesis Software Co.</h2>
            <p className="text-[10px] text-white/40 mt-0.5">11 Autonomous Expert Agents Collaboration Engine</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isRunning ? (
            <span className="flex items-center gap-2 px-3 py-1 rounded bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs font-semibold animate-pulse">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Sprint Executing...
            </span>
          ) : (
            <button
              onClick={handleReset}
              className="px-3 py-1 rounded border border-white/10 hover:bg-white/5 text-xs text-white/60 hover:text-white/90 transition cursor-pointer"
            >
              Reset State
            </button>
          )}
        </div>
      </div>

      {/* Main Container */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Side Panel (Controls, Planning & Graphs) */}
        <div className="w-1/2 flex flex-col border-r border-[#232325] overflow-y-auto p-6 space-y-6 bg-[#161618]">
          {/* Input control card */}
          <div className="bg-gradient-to-br from-[#1b1b1d] to-[#141416] rounded-xl border border-white/5 p-5 space-y-4 shadow-xl">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#00c896]" />
              <span className="text-xs font-semibold text-white/80 uppercase tracking-wider">Execute Software Sprint</span>
            </div>
            <textarea
              disabled={isRunning}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="e.g. Build an authentication service with login page and Supabase RLS security policies"
              className="w-full h-24 bg-black/35 rounded-lg border border-white/10 p-3 text-xs text-white/90 focus:outline-none focus:border-[#00c896]/50 placeholder-white/20 resize-none font-mono leading-relaxed"
            />
            <button
              onClick={handleRunSprint}
              disabled={isRunning || !promptInput.trim()}
              className="w-full py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:bg-zinc-800 disabled:text-white/30 text-black font-semibold text-xs transition duration-200 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isRunning ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Running Company Sprint...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" /> Run Company Sprint
                </>
              )}
            </button>
          </div>

          {/* Sprints Dependency Graph Vis (Part 5) */}
          <div className="bg-[#1b1b1d]/40 border border-white/5 rounded-xl p-5 space-y-4 shadow-md">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-white/80 uppercase tracking-wider">Sprint Dependency Graph</span>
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
                      pending: "border-white/10 bg-black/20 text-white/40",
                      running: "border-yellow-500/35 bg-yellow-500/5 text-yellow-400 animate-pulse",
                      completed: "border-[#00c896]/35 bg-[#00c896]/5 text-[#00c896]",
                      failed: "border-red-500/35 bg-red-500/5 text-red-400",
                    };

                    return (
                      <div
                        key={task.id}
                        className={`border rounded-lg p-3 text-xs flex flex-col justify-between ${statusColors[task.status]}`}
                      >
                        <div>
                          <div className="font-bold flex items-center justify-between">
                            <span className="truncate max-w-[130px]">{task.title}</span>
                            <span className="text-[8px] uppercase tracking-wide opacity-50">{task.assignedRole}</span>
                          </div>
                          <p className="text-[10px] opacity-60 mt-1 line-clamp-2">{task.description}</p>
                        </div>
                        {task.dependencies.length > 0 && (
                          <div className="mt-2.5 pt-1.5 border-t border-white/5 flex items-center gap-1 text-[9px] opacity-40">
                            <Layers className="w-3 h-3" /> Needs: {task.dependencies.join(", ")}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="text-xs text-white/30 italic text-center py-6 bg-black/10 rounded-lg">
                No active task dependency graph. Input instructions and run a sprint.
              </div>
            )}
          </div>
        </div>

        {/* Right Side Panel (Dynamic Tab Content: Agents, Chats, Observability) */}
        <div className="w-1/2 flex flex-col bg-[#1b1b1d]/20 overflow-hidden">
          {/* Sub tabs header */}
          <div className="flex bg-[#19191b] border-b border-[#232325] px-4 pt-1 shrink-0 overflow-x-auto gap-2">
            {(
              [
                { id: "agents", label: "Active Agents", icon: Users },
                { id: "communication", label: "Communications", icon: MessageSquare },
                { id: "sprints", label: "Sprint Log", icon: Layers },
                { id: "observability", label: "Observability", icon: TrendingUp },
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
                      ? "border-[#00c896] text-[#00c896] bg-[#1b1b1d]/40"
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
          <div className="flex-1 overflow-y-auto p-6">
            {/* TAB: ACTIVE AGENTS (Part 9) */}
            {activeSubTab === "agents" && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white/40">Software Company Team</h3>
                  <span className="text-[10px] text-white/40 font-semibold">{agents.length} Active Employee Agents</span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {agents.length === 0 ? (
                    <div className="col-span-2 text-xs text-white/30 italic text-center py-6 bg-black/10 rounded-lg">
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
                      };

                      return (
                        <div
                          key={agent.id}
                          className="bg-[#1b1b1d]/60 border border-white/5 rounded-xl p-4 space-y-3 flex flex-col justify-between shadow-md"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-white/85">{agent.name}</span>
                              <span
                                className={`text-[8px] font-bold uppercase border px-1.5 py-0.5 rounded ${
                                  statusBadges[agent.status]
                                }`}
                              >
                                {agent.status}
                              </span>
                            </div>
                            <p className="text-[9px] uppercase tracking-wide text-white/40 mt-0.5">{agent.role}</p>
                          </div>

                          <div className="border-t border-white/5 pt-2 space-y-1.5">
                            <div className="flex justify-between text-[10px] text-white/35">
                              <span>Completed / Failed</span>
                              <span className="text-white/70 font-mono">
                                {agent.performance.tasksCompleted} / {agent.performance.tasksFailed}
                              </span>
                            </div>
                            <div className="flex justify-between text-[10px] text-white/35">
                              <span>Token usage</span>
                              <span className="text-white/70 font-mono">
                                {((agent.performance.totalTokensInput + agent.performance.totalTokensOutput) / 1000).toFixed(1)}k
                              </span>
                            </div>
                            <div className="flex justify-between text-[10px] text-white/35">
                              <span>API cost</span>
                              <span className="text-[#00c896] font-mono">${agent.performance.totalApiCost.toFixed(4)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* TAB: COMMUNICATIONS (Part 3) */}
            {activeSubTab === "communication" && (
              <div className="flex flex-col h-full space-y-4">
                <div className="flex justify-between items-center shrink-0">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white/40">Live Slack-style Communications</h3>
                  <span className="text-[10px] text-white/40 font-semibold">{messages.length} Persistent Messages</span>
                </div>

                <div className="flex-1 bg-black/25 border border-white/5 rounded-xl p-4 overflow-y-auto space-y-3.5 h-[340px] max-h-[340px] custom-scrollbar font-mono text-[11px] leading-relaxed">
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
                      }[msg.type] || "text-white/50 bg-white/5";

                      return (
                        <div key={msg.id} className="space-y-1 bg-white/[0.01] p-2.5 rounded border border-white/5">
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

            {/* TAB: SPRINTS (Part 12) */}
            {activeSubTab === "sprints" && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/40">Sprint Velocity & Retrospectives</h3>
                <div className="space-y-3.5">
                  {!companyState.sprints || companyState.sprints.length === 0 ? (
                    <div className="text-xs text-white/30 italic text-center py-6 bg-black/10 rounded-lg">
                      No sprints recorded yet. Run a sprint to add log records.
                    </div>
                  ) : (
                    companyState.sprints.map((sprint, idx) => (
                      <div key={idx} className="bg-[#1b1b1d]/60 border border-white/5 rounded-xl p-4 space-y-3">
                        <div className="flex justify-between items-center border-b border-white/5 pb-2">
                          <span className="text-xs font-bold text-white">Sprint Cycle {idx + 1}</span>
                          <span className={`text-[9px] px-2 py-0.5 rounded uppercase font-bold ${
                            sprint.status === "completed" ? "bg-teal-500/15 text-teal-400 border border-teal-500/20" : "bg-yellow-500/15 text-yellow-400 border border-yellow-500/20 animate-pulse"
                          }`}>
                            {sprint.status}
                          </span>
                        </div>

                        <div className="text-xs text-white/70 space-y-1">
                          <div className="font-semibold text-white/90">Goal: {sprint.goal}</div>
                          <div>Started: <span className="opacity-60">{new Date(sprint.startedAt).toLocaleString()}</span></div>
                          {sprint.completedAt && (
                            <div>Completed: <span className="opacity-60">{new Date(sprint.completedAt).toLocaleString()}</span></div>
                          )}
                        </div>

                        {sprint.retrospective && (
                          <div className="bg-black/25 rounded p-2.5 text-[10px] text-white/50 border border-white/5">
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

            {/* TAB: OBSERVABILITY (Part 13) */}
            {activeSubTab === "observability" && (
              <div className="space-y-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/40">Observability & Sprint Cost Analytics</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-black/20 border border-white/5 rounded-xl p-4 text-center">
                    <span className="text-[10px] text-white/35 uppercase font-bold tracking-wider">Total Sprint API Cost</span>
                    <h4 className="text-2xl font-bold text-[#00c896] mt-2 flex items-center justify-center">
                      <DollarSign className="w-5 h-5 shrink-0" />
                      {observability.totalApiCost.toFixed(4)}
                    </h4>
                  </div>
                  <div className="bg-black/20 border border-white/5 rounded-xl p-4 text-center">
                    <span className="text-[10px] text-white/35 uppercase font-bold tracking-wider">Total Latency Accumulated</span>
                    <h4 className="text-2xl font-bold text-teal-400 mt-2">
                      {(observability.totalLatencyMs / 1000).toFixed(1)}s
                    </h4>
                  </div>
                  <div className="bg-black/20 border border-white/5 rounded-xl p-4 text-center">
                    <span className="text-[10px] text-white/35 uppercase font-bold tracking-wider">Total Prompts Input / Output</span>
                    <h4 className="text-lg font-mono font-bold text-white/80 mt-2">
                      {Math.round(observability.totalTokensInput / 1000)}k / {Math.round(observability.totalTokensOutput / 1000)}k
                    </h4>
                  </div>
                  <div className="bg-black/20 border border-white/5 rounded-xl p-4 text-center">
                    <span className="text-[10px] text-white/35 uppercase font-bold tracking-wider">Verification Build Count</span>
                    <h4 className="text-2xl font-bold text-blue-400 mt-2">
                      {observability.buildCount}
                    </h4>
                  </div>
                </div>

                <div className="bg-black/15 border border-white/5 rounded-xl p-4 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="opacity-40">Task Pass Rate</span>
                    <span className="text-teal-400 font-bold">
                      {observability.successCount + observability.failureCount > 0
                        ? `${Math.round((observability.successCount / (observability.successCount + observability.failureCount)) * 100)}%`
                        : "100%"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="opacity-40">Total Tasks Succeeded</span>
                    <span className="text-white/80 font-mono font-semibold">{observability.successCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="opacity-40">Total Tasks Failed</span>
                    <span className="text-white/80 font-mono font-semibold">{observability.failureCount}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
