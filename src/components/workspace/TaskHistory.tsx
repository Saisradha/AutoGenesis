"use client";

import { History, RotateCcw, Check, Sparkles, AlertCircle, FileCode, Clock } from "lucide-react";
import { useState } from "react";

export interface TaskHistoryItem {
  id: string;
  project_id: string;
  prompt: string;
  mode: "create" | "edit" | "fix" | "explain" | "refactor" | "optimize";
  status: "pending" | "running" | "completed" | "failed" | "undone";
  files_changed: Array<{
    path: string;
    action: "create" | "edit" | "delete";
    linesAdded: number;
    linesRemoved: number;
  }>;
  created_at: string;
}

interface TaskHistoryProps {
  tasks: TaskHistoryItem[];
  onUndo: (taskId: string) => Promise<void>;
}

export default function TaskHistory({ tasks = [], onUndo }: TaskHistoryProps) {
  const [undoingTaskId, setUndoingTaskId] = useState<string | null>(null);

  const getModeBadgeColor = (mode: string) => {
    switch (mode) {
      case "create":
        return "bg-green-500/10 text-green-400 border-green-500/20";
      case "fix":
        return "bg-red-500/10 text-red-400 border-red-500/20";
      case "refactor":
        return "bg-purple-500/10 text-purple-400 border-purple-500/20";
      case "optimize":
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      case "explain":
        return "bg-blue-500/10 text-blue-400 border-blue-500/20";
      default:
        return "bg-zinc-800 text-zinc-400 border-zinc-700/50";
    }
  };

  const handleUndoClick = async (taskId: string) => {
    setUndoingTaskId(taskId);
    try {
      await onUndo(taskId);
    } finally {
      setUndoingTaskId(null);
    }
  };

  if (tasks.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-zinc-500 space-y-2">
        <History className="w-8 h-8 text-zinc-600" />
        <p className="text-xs">No AI operations recorded yet.</p>
        <p className="text-[10px] text-zinc-600 text-center max-w-[180px]">
          Approved modifications will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="p-3 border-b border-zinc-800 bg-zinc-900/30 flex items-center gap-2 shrink-0">
        <History className="w-4 h-4 text-zinc-400" />
        <span className="text-xs font-semibold text-zinc-300">AI Task History</span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {tasks.map((task) => {
          const isUndoing = undoingTaskId === task.id;
          const isCompleted = task.status === "completed";
          const isUndone = task.status === "undone";
          const formattedDate = new Date(task.created_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          });

          return (
            <div
              key={task.id}
              className={`p-3.5 border rounded-xl bg-zinc-900/35 transition-all ${
                isUndone
                  ? "border-zinc-800/40 opacity-50"
                  : "border-zinc-850 hover:border-zinc-800"
              }`}
            >
              {/* Top row */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className={`text-[9px] uppercase font-mono font-bold tracking-wider px-1.5 py-0.5 border rounded ${getModeBadgeColor(task.mode)}`}>
                    {task.mode}
                  </span>
                  {isUndone && (
                    <span className="text-[9px] text-zinc-500 font-mono bg-zinc-800 px-1 py-0.5 rounded">
                      UNDONE
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-zinc-500 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {formattedDate}
                </span>
              </div>

              {/* Prompt */}
              <p className="text-xs text-zinc-200 line-clamp-3 mb-3 bg-zinc-950/20 p-2 rounded-lg border border-zinc-900/40 font-mono">
                {task.prompt}
              </p>

              {/* Files stats */}
              {task.files_changed && task.files_changed.length > 0 && (
                <div className="space-y-1 mb-3">
                  <div className="text-[9px] text-zinc-500 uppercase tracking-wider font-semibold">
                    Files Modified ({task.files_changed.length})
                  </div>
                  <div className="max-h-[80px] overflow-y-auto space-y-1">
                    {task.files_changed.map((file, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[10px] text-zinc-400 bg-zinc-950/30 px-2 py-1 rounded">
                        <span className="truncate max-w-[160px]" title={file.path}>
                          {file.path.split("/").pop()}
                        </span>
                        <div className="flex items-center gap-1 font-mono">
                          {file.linesAdded > 0 && <span className="text-green-500/80">+{file.linesAdded}</span>}
                          {file.linesRemoved > 0 && <span className="text-red-500/80">-{file.linesRemoved}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Undo action */}
              {isCompleted && (
                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => handleUndoClick(task.id)}
                    disabled={isUndoing}
                    className="px-2.5 py-1.5 border border-zinc-800 hover:border-zinc-700 bg-zinc-950/30 hover:bg-zinc-900/60 disabled:opacity-40 disabled:pointer-events-none text-[10px] font-bold text-zinc-300 hover:text-white rounded-lg flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    {isUndoing ? (
                      <>
                        <RotateCcw className="w-3 h-3 animate-spin text-teal-400" /> Undoing...
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-3 h-3 text-teal-500" /> Undo Change
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
