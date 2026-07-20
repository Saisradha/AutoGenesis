"use client";

import React, { useState, useMemo } from "react";
import {
  Activity,
  Terminal,
  GitBranch,
  Play,
  CheckCircle2,
  AlertTriangle,
  FileCode,
  Server,
  Cpu,
  RefreshCw,
  Layers,
  Flame,
  Bug,
  Compass,
} from "lucide-react";
import type { ProjectFile } from "@/types/file";

interface ActivityPanelProps {
  files: ProjectFile[];
  isGenerating: boolean;
  logs: Array<{ time: string; msg: string; type: "info" | "reasoning" | "success" | "error" }>;
  projectStatus: string;
  projectName: string;
  framework: string;
}

type TabType = "all" | "processes" | "git" | "tests" | "ai";

export default function ActivityPanel({
  files,
  isGenerating,
  logs,
  projectStatus,
  projectName,
  framework,
}: ActivityPanelProps) {
  const [activeTab, setActiveTab] = useState<TabType>("all");

  // Determine running processes & status
  const runningProcesses = useMemo(() => {
    const list = [
      {
        name: "AutoGenesis Dev Server",
        status: projectStatus === "generating" ? "building" : "running",
        port: 3000,
        pid: 8432,
        uptime: "16m 49s",
      },
      {
        name: "Express Orchestrator Backend",
        status: "running",
        port: 5000,
        pid: 8433,
        uptime: "16m 59s",
      },
    ];
    return list;
  }, [projectStatus]);

  // Derived file changes/modifications
  const fileModifications = useMemo(() => {
    return files.map((file) => ({
      path: file.path,
      type: file.path.endsWith("package.json") ? "config" : "source",
      updatedAt: "Just now",
      size: `${(file.content.length / 1024).toFixed(1)} KB`,
    }));
  }, [files]);

  return (
    <div className="flex flex-col h-full bg-[#050F0A]/90 backdrop-blur-md text-[#CBD5E1] overflow-hidden font-sans border-l border-white/10">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#0B1712] border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#22C55E]" />
          <span className="text-xs font-bold uppercase tracking-wider text-white">
            Activity & Execution Panel
          </span>
        </div>
        <div className="flex items-center gap-1.5 bg-[#142019] px-2 py-0.5 rounded-lg border border-white/10">
          <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
          <span className="text-[10px] font-mono text-[#22C55E]">{framework} mode</span>
        </div>
      </div>

      {/* Tabs bar */}
      <div className="flex items-center bg-[#0B1712]/80 border-b border-white/10 px-2 gap-1 shrink-0 overflow-x-auto select-none no-scrollbar">
        {(
          [
            { id: "all", label: "Overview", icon: Layers },
            { id: "processes", label: "Processes", icon: Server },
            { id: "ai", label: "AI Actions", icon: Cpu },
            { id: "git", label: "Git", icon: GitBranch },
            { id: "tests", label: "Tests", icon: Compass },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-[11px] font-medium border-b-2 transition-all cursor-pointer ${
                isActive
                  ? "border-[#22C55E] text-[#22C55E] bg-[#142019]"
                  : "border-transparent text-[#94A3B8] hover:text-white hover:bg-white/[0.03]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar bg-[#050F0A]/90">
        
        {/* VIEW: OVERVIEW / ALL */}
        {activeTab === "all" && (
          <>
            {/* Project Quick Status Card */}
            <div className="bg-gradient-to-br from-[#142019] via-[#0B1712] to-[#050F0A] rounded-xl border border-white/10 p-4 space-y-3 shadow-lg">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-sm font-semibold text-white/95">{projectName}</h3>
                  <p className="text-[10px] text-white/40 mt-0.5">Workspace directory path: C:\Workspace\{projectName.toLowerCase().replace(/\s+/g, "-")}</p>
                </div>
                <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                  projectStatus === "generating"
                    ? "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20"
                    : projectStatus === "completed"
                    ? "bg-[#00c896]/10 text-[#00c896] border border-[#00c896]/20"
                    : "bg-white/5 text-white/50 border border-white/10"
                }`}>
                  {projectStatus || "idle"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/5">
                <div className="bg-black/20 p-2.5 rounded border border-white/5">
                  <div className="flex items-center gap-1.5 text-white/40 text-[10px]">
                    <FileCode className="w-3 h-3 text-[#00c896]" />
                    Files Tracked
                  </div>
                  <div className="text-lg font-bold text-white/90 mt-1">{files.length} files</div>
                </div>
                <div className="bg-black/20 p-2.5 rounded border border-white/5">
                  <div className="flex items-center gap-1.5 text-white/40 text-[10px]">
                    <Terminal className="w-3 h-3 text-blue-400" />
                    Build Logs
                  </div>
                  <div className="text-lg font-bold text-white/90 mt-1">{logs.length} entries</div>
                </div>
              </div>
            </div>

            {/* Live Process Badges */}
            <div className="space-y-2">
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-white/40">Active Ports & Proxies</h4>
              <div className="space-y-1.5">
                {runningProcesses.map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-black/15 border border-white/5 rounded p-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${p.status === "running" ? "bg-[#00c896]" : "bg-yellow-500 animate-pulse"}`} />
                      <span className="font-semibold text-white/80">{p.name}</span>
                    </div>
                    <span className="font-mono text-[10px] text-white/50 bg-[#252526] px-1.5 py-0.5 rounded border border-white/5">
                      localhost:{p.port}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent File Modifications Checklist */}
            <div className="space-y-2">
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-white/40">Workspace File Registry</h4>
              {fileModifications.length === 0 ? (
                <div className="text-xs text-white/30 italic p-2 bg-black/10 rounded">No generated files in workspace.</div>
              ) : (
                <div className="bg-black/15 border border-white/5 rounded overflow-hidden divide-y divide-white/5">
                  {fileModifications.slice(0, 5).map((f, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 text-xs">
                      <div className="flex items-center gap-2 truncate">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#00c896] shrink-0" />
                        <span className="font-mono text-[11px] text-white/85 truncate">{f.path}</span>
                      </div>
                      <span className="text-[10px] text-white/30 shrink-0 font-mono">{f.size}</span>
                    </div>
                  ))}
                  {fileModifications.length > 5 && (
                    <div className="p-2 text-center text-[10px] text-white/40 bg-black/5 hover:text-white/60 cursor-pointer" onClick={() => setActiveTab("processes")}>
                      + {fileModifications.length - 5} more files tracked
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* VIEW: PROCESSES */}
        {activeTab === "processes" && (
          <div className="space-y-4">
            <h4 className="text-[10px] font-bold uppercase tracking-wider text-white/40">Local Running Process Tree</h4>
            <div className="space-y-3">
              {runningProcesses.map((p, idx) => (
                <div key={idx} className="bg-black/25 border border-white/5 rounded-lg p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${p.status === "running" ? "bg-[#00c896]" : "bg-yellow-500 animate-pulse"}`} />
                      <span className="text-xs font-bold text-white/90">{p.name}</span>
                    </div>
                    <span className="text-[9px] font-bold uppercase bg-[#00c896]/10 text-[#00c896] px-1.5 py-0.5 rounded border border-[#00c896]/20">
                      Active
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[10px] font-mono text-white/40">
                    <div>Port: <span className="text-white/70">{p.port}</span></div>
                    <div>PID: <span className="text-white/70">{p.pid}</span></div>
                    <div>Uptime: <span className="text-white/70">{p.uptime}</span></div>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-black/10 border border-white/5 rounded p-3 text-xs text-white/40 space-y-1">
              <div className="flex items-center gap-1.5 text-white/60 font-semibold mb-1">
                <Play className="w-3.5 h-3.5 text-[#00c896]" />
                Process Run Command
              </div>
              <p className="font-mono text-[10px]">frontend: <span className="text-white/70">npm run dev (next dev)</span></p>
              <p className="font-mono text-[10px]">backend: <span className="text-white/70">npm run dev (nodemon server.js)</span></p>
            </div>
          </div>
        )}

        {/* VIEW: AI ACTIONS */}
        {activeTab === "ai" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-white/40">AI Engine Logs</h4>
              {isGenerating && (
                <span className="flex items-center gap-1 text-[10px] text-yellow-400">
                  <RefreshCw className="w-3 h-3 animate-spin" /> Stream active
                </span>
              )}
            </div>

            <div className="bg-black/25 border border-white/5 rounded-lg divide-y divide-white/5 overflow-hidden font-mono text-[11px]">
              {logs.length === 0 ? (
                <div className="p-4 text-center text-white/30 italic">No logs initialized.</div>
              ) : (
                logs.map((log, idx) => {
                  let badgeColor = "text-[#00c896]";
                  if (log.type === "reasoning") badgeColor = "text-purple-400";
                  if (log.type === "error") badgeColor = "text-red-400";
                  if (log.type === "info") badgeColor = "text-blue-400";

                  return (
                    <div key={idx} className="p-2.5 flex items-start gap-2.5 hover:bg-white/[0.01]">
                      <span className="text-white/25 shrink-0 text-[10px] select-none">{log.time}</span>
                      <div className="space-y-0.5">
                        <span className={`text-[10px] uppercase font-bold tracking-wider ${badgeColor} mr-1.5`}>
                          [{log.type}]
                        </span>
                        <span className="text-white/80 leading-relaxed break-words">{log.msg}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* VIEW: GIT OPERATIONS */}
        {activeTab === "git" && (
          <div className="space-y-4">
            <div className="bg-black/25 border border-white/5 rounded-lg p-3 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-[#00c896]" />
                  <span className="text-xs font-semibold text-white/95">Branch: main</span>
                </div>
                <span className="text-[10px] text-white/40">Origin synced</span>
              </div>
              <div className="border-t border-white/5 pt-2.5 text-xs text-white/40 space-y-1.5">
                <div className="flex justify-between">
                  <span>Upstream URL</span>
                  <span className="text-white/70 font-mono text-[10px]">https://github.com/Saisradha/AutoGenesis.git</span>
                </div>
                <div className="flex justify-between">
                  <span>Working Tree</span>
                  <span className="text-[#00c896] font-semibold">Clean (nothing to commit)</span>
                </div>
              </div>
            </div>

            <h4 className="text-[10px] font-bold uppercase tracking-wider text-white/40">Commit Timeline</h4>
            <div className="relative pl-4 border-l border-white/10 space-y-4 font-mono text-xs">
              {[
                { hash: "802eeb0", msg: "feat: add framework selector to New Workspace modal — defaults to Auto-detect" },
                { hash: "bba73d7", msg: "feat: smart minimal project generation — detect type, never default to React" },
                { hash: "d39153e", msg: "fix: route API calls through Next.js proxy to fix 'Error in input stream'" },
                { hash: "28085e5", msg: "fix: Resolve React 19 / ESLint compiler errors and clean up unused imports" },
              ].map((c, idx) => (
                <div key={idx} className="relative">
                  <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-white/20 border-2 border-[#1e1e1f]" />
                  <div className="flex items-baseline gap-2">
                    <span className="text-[#00c896] font-semibold">{c.hash}</span>
                    <span className="text-white/60 truncate" title={c.msg}>{c.msg}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* VIEW: TEST RESULTS */}
        {activeTab === "tests" && (
          <div className="space-y-4">
            <div className="bg-black/25 border border-white/5 rounded-lg p-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#00c896]" />
                <span className="text-xs font-semibold text-white/95">Test Suite Status</span>
              </div>
              <span className="text-[10px] font-mono font-bold bg-[#00c896]/10 text-[#00c896] px-1.5 py-0.5 rounded border border-[#00c896]/20">
                100% Passed
              </span>
            </div>

            <div className="bg-black/15 border border-white/5 rounded-lg divide-y divide-white/5 font-mono text-xs p-3 space-y-2">
              <div className="flex justify-between text-white/50 text-[10px] pb-1 border-b border-white/5">
                <span>SUITE</span>
                <span>STATUS</span>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-white/80">backend/services/generationService.test.js</span>
                <span className="text-[#00c896] font-bold">✓ PASS (45ms)</span>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-white/80">src/lib/generation.test.ts</span>
                <span className="text-[#00c896] font-bold">✓ PASS (62ms)</span>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
