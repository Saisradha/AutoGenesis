"use client";

import { CheckCircle2, Circle, Loader2, Play, AlertCircle } from "lucide-react";

export interface ProgressStep {
  id: string;
  label: string;
  status: "pending" | "running" | "completed" | "error";
  message?: string;
  progressPercent?: number; // 0 to 100
}

interface AIProgressPanelProps {
  steps: ProgressStep[];
  statusMessage?: string;
}

export default function AIProgressPanel({ steps = [], statusMessage }: AIProgressPanelProps) {
  const getStepIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="w-5 h-5 text-teal-400 shrink-0" />;
      case "running":
        return <Loader2 className="w-5 h-5 text-teal-400 animate-spin shrink-0" />;
      case "error":
        return <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />;
      default:
        return <Circle className="w-5 h-5 text-zinc-600 shrink-0" />;
    }
  };

  const getStepColor = (status: string) => {
    switch (status) {
      case "completed":
        return "text-teal-400";
      case "running":
        return "text-zinc-100 font-medium";
      case "error":
        return "text-red-400";
      default:
        return "text-zinc-500";
    }
  };

  return (
    <div className="bg-[#1e1e24]/60 border border-zinc-800/80 rounded-xl p-4 space-y-4 shadow-xl backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-zinc-800/40 pb-2">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-500"></span>
          </span>
          <span className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">AI Operations Status</span>
        </div>
        {statusMessage && (
          <span className="text-[10px] text-zinc-500 max-w-[180px] truncate" title={statusMessage}>
            {statusMessage}
          </span>
        )}
      </div>

      <div className="space-y-3">
        {steps.map((step) => {
          const isRunning = step.status === "running";
          const progressVal = step.progressPercent ?? (isRunning ? 60 : 0);

          return (
            <div key={step.id} className="space-y-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {getStepIcon(step.status)}
                  <span className={`text-xs ${getStepColor(step.status)}`}>
                    {step.label}
                  </span>
                </div>
                {isRunning && (
                  <span className="text-[10px] text-teal-400 font-mono font-semibold">
                    {progressVal}%
                  </span>
                )}
              </div>

              {/* Progress bar */}
              {(isRunning || step.status === "completed") && (
                <div className="h-1 bg-zinc-900 rounded-full overflow-hidden ml-8">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      step.status === "completed"
                        ? "bg-teal-500"
                        : "bg-teal-400 animate-pulse"
                    }`}
                    style={{ width: `${step.status === "completed" ? 100 : progressVal}%` }}
                  />
                </div>
              )}

              {step.message && isRunning && (
                <div className="text-[10px] text-zinc-500 ml-8 italic">
                  {step.message}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
