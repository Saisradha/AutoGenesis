"use client";

import { motion } from "framer-motion";
import {
  Brain,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  Play,
  ArrowRight,
  Shield,
  Layers,
  Code2,
  Database,
  Terminal,
  FileText,
  Activity,
} from "lucide-react";
import { useState } from "react";

export interface AgentNodeState {
  role: string;
  title: string;
  description: string;
  dependencies: string[];
  status: "pending" | "running" | "completed" | "failed" | "skipped";
  progress: number;
  logs: string[];
  output?: any;
  error?: string;
}

interface AgentDashboardViewProps {
  projectId: string;
  nodes: AgentNodeState[];
  onTriggerGraphRun: () => void;
  isRunning: boolean;
}

const ROLE_ICONS: Record<string, any> = {
  ceo: Brain,
  pm: FileText,
  architect: Layers,
  frontend: Code2,
  backend: Terminal,
  database: Database,
  ai: Activity,
  qa: CheckCircle2,
  security: Shield,
  reviewer: CheckCircle2,
  devops: Terminal,
  documentation: FileText,
};

export default function AgentDashboardView({
  projectId,
  nodes,
  onTriggerGraphRun,
  isRunning,
}: AgentDashboardViewProps) {
  const [selectedRole, setSelectedRole] = useState<string>("ceo");
  const selectedNode = nodes.find((n) => n.role === selectedRole) || nodes[0];

  const totalCount = nodes.length;
  const completedCount = nodes.filter((n) => n.status === "completed").length;
  const runningCount = nodes.filter((n) => n.status === "running").length;
  const percentComplete = Math.round((completedCount / totalCount) * 100);

  return (
    <div className="h-full flex flex-col bg-[#050a0f] text-white font-sans overflow-hidden">
      {/* Header Bar */}
      <div className="p-4 border-b border-white/10 bg-white/[0.02] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00C896] to-[#7C4DFF] p-0.5 flex items-center justify-center">
            <div className="w-full h-full bg-[#080d14] rounded-[10px] flex items-center justify-center">
              <Brain className="w-5 h-5 text-[#00C896]" />
            </div>
          </div>
          <div>
            <h2 className="text-sm font-extrabold tracking-wide text-white">Autonomous Agent Task Graph</h2>
            <p className="text-xs text-white/40">10-Role Multi-Agent Dependency DAG Pipeline</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-white/40">Pipeline Progress:</span>
            <div className="w-32 h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#00C896] to-[#0099ff] transition-all duration-500"
                style={{ width: `${percentComplete}%` }}
              />
            </div>
            <span className="font-mono text-[#00C896] font-bold">{percentComplete}%</span>
          </div>

          <button
            onClick={onTriggerGraphRun}
            disabled={isRunning}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#00d4aa] to-[#0099ff] hover:opacity-90 font-bold text-xs text-black cursor-pointer flex items-center gap-2 border-none shadow-[0_0_15px_rgba(0,200,150,0.3)] disabled:opacity-50"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-black" />
                Executing Graph...
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-black text-black" />
                Run Agent Pipeline
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="flex-1 grid grid-cols-12 gap-0 overflow-hidden">
        {/* Left 7 Cols: Dependency Graph View */}
        <div className="col-span-7 p-6 border-r border-white/10 overflow-y-auto space-y-4">
          <h3 className="text-xs font-bold text-white/50 uppercase tracking-wider mb-4">
            Dependency Graph Nodes
          </h3>

          <div className="grid grid-cols-2 gap-3">
            {nodes.map((node) => {
              const Icon = ROLE_ICONS[node.role] || Brain;
              const isSelected = selectedRole === node.role;

              let statusBadge = (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/5 text-white/40 border border-white/10 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Pending
                </span>
              );

              if (node.status === "running") {
                statusBadge = (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" /> Running
                  </span>
                );
              } else if (node.status === "completed") {
                statusBadge = (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Done
                  </span>
                );
              } else if (node.status === "failed") {
                statusBadge = (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> Failed
                  </span>
                );
              }

              return (
                <motion.div
                  key={node.role}
                  whileHover={{ scale: 1.01 }}
                  onClick={() => setSelectedRole(node.role)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#0c1524] border-[#00C896] shadow-[0_0_20px_rgba(0,200,150,0.15)]"
                      : "bg-white/[0.02] border-white/10 hover:border-white/20"
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 rounded-xl ${isSelected ? "bg-[#00C896]/20 text-[#00C896]" : "bg-white/5 text-white/60"}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">{node.title}</h4>
                        <p className="text-[10px] text-white/40 font-mono">@{node.role}</p>
                      </div>
                    </div>
                    {statusBadge}
                  </div>

                  <p className="text-[11px] text-white/50 line-clamp-2 leading-relaxed mb-3">
                    {node.description}
                  </p>

                  {node.dependencies.length > 0 && (
                    <div className="flex items-center gap-1 text-[10px] text-white/30">
                      <span>Requires:</span>
                      {node.dependencies.map((d) => (
                        <span key={d} className="px-1.5 py-0.5 rounded bg-white/5 font-mono text-white/60">
                          {d}
                        </span>
                      ))}
                    </div>
                  )}

                  {node.status === "running" && (
                    <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden mt-3">
                      <div
                        className="h-full bg-[#00C896] transition-all duration-300"
                        style={{ width: `${node.progress}%` }}
                      />
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Right 5 Cols: Selected Agent Detail & Logs */}
        <div className="col-span-5 p-6 flex flex-col bg-[#02070b] overflow-hidden space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#00C896]" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                {selectedNode.title} Log Feed
              </h3>
            </div>
            <span className="font-mono text-[10px] text-white/40 font-bold uppercase">
              Role: {selectedNode.role}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-white/[0.02] border border-white/10 space-y-2">
            <p className="text-xs text-white/70">{selectedNode.description}</p>
            <div className="flex items-center gap-4 text-[11px] text-white/40 pt-1">
              <span>Status: <strong className="text-white capitalize">{selectedNode.status}</strong></span>
              <span>Progress: <strong className="text-[#00C896] font-mono">{selectedNode.progress}%</strong></span>
            </div>
          </div>

          {/* Logs Terminal Box */}
          <div className="flex-1 rounded-2xl bg-black border border-white/10 p-4 font-mono text-[11px] overflow-y-auto space-y-1.5 shadow-inner">
            {selectedNode.logs.length === 0 ? (
              <p className="text-white/20 italic">No execution logs for this agent role yet.</p>
            ) : (
              selectedNode.logs.map((log, idx) => (
                <div key={idx} className="flex items-start gap-2 leading-relaxed">
                  <span className="text-[#00C896] font-bold">&gt;</span>
                  <span className="text-white/80">{log}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
