"use client";

import { useEffect, useRef, useState } from "react";
import { Terminal as TerminalIcon, Activity, Clock, ShieldCheck, Cpu } from "lucide-react";

interface TerminalLog {
  time: string;
  msg: string;
  type: "info" | "reasoning" | "success" | "error";
}

interface TerminalPanelProps {
  logs: TerminalLog[];
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function TerminalPanel({
  logs,
  activeTab,
  setActiveTab,
}: TerminalPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs, activeTab]);

  return (
    <div className="flex flex-col h-full bg-[#030a06]">
      {/* Header tabs */}
      <div className="h-9 border-b border-white/5 flex items-center px-4 gap-6 shrink-0 bg-[#071510]">
        <button
          onClick={() => setActiveTab("terminal")}
          className={`flex items-center gap-2 text-[10px] font-bold h-full border-b-2 transition-colors ${
            activeTab === "terminal"
              ? "text-slate-200 border-[#00C896]"
              : "text-slate-500 hover:text-slate-300 border-transparent"
          }`}
        >
          <TerminalIcon className="w-3.5 h-3.5" /> TERMINAL
        </button>
        <button
          onClick={() => setActiveTab("reasoning")}
          className={`flex items-center gap-2 text-[10px] font-bold h-full border-b-2 transition-colors ${
            activeTab === "reasoning"
              ? "text-slate-200 border-[#00C896]"
              : "text-slate-500 hover:text-slate-300 border-transparent"
          }`}
        >
          <Activity className="w-3.5 h-3.5" /> AI REASONING
        </button>
      </div>

      {/* Log output */}
      <div
        ref={containerRef}
        className="flex-1 p-4 font-mono text-[11px] space-y-1.5 overflow-y-auto custom-scrollbar scroll-smooth"
      >
        {activeTab === "terminal" ? (
          logs.length === 0 ? (
            <div className="text-white/20">Waiting for commands or logs...</div>
          ) : (
            logs
              .filter((log) => log.type !== "reasoning")
              .map((log, i) => (
                <div key={i} className="flex gap-3">
                  <span className="text-slate-600 shrink-0">[{log.time}]</span>
                  <span
                    className={
                      log.type === "success"
                        ? "text-emerald-400"
                        : log.type === "error"
                        ? "text-red-400"
                        : "text-slate-300"
                    }
                  >
                    {log.type === "success" && "✓ "}
                    {log.type === "error" && "✕ "}
                    {log.msg}
                  </span>
                </div>
              ))
          )
        ) : (
          logs
            .filter((log) => log.type === "reasoning")
            .map((log, i) => (
              <div key={i} className="flex gap-3 items-start">
                <span className="text-slate-600 shrink-0">[{log.time}]</span>
                <span className="text-amber-400/80 leading-relaxed">
                  ➤ {log.msg}
                </span>
              </div>
            ))
        )}
      </div>
    </div>
  );
}
