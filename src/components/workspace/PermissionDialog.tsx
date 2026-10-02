"use client";

import { X, Check, FileCode, ChevronRight, AlertTriangle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import type { ExecutionResultFile } from "@/lib/ai";

function sanitizeGoalDisplay(text: string): string {
  if (!text) return "";
  // Strip out long base64 image data strings
  let cleaned = text.replace(/data:image\/[^;]+;base64,[A-Za-z0-9+/=]+/g, "[Attached Image]");
  // Strip markdown image blocks
  cleaned = cleaned.replace(/!\[.*?\]\(.*?\)/g, "[Image]");
  // Clean up repeated Mode markers or excess whitespace
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  // Truncate gracefully if excessively long
  if (cleaned.length > 280) {
    cleaned = cleaned.slice(0, 280) + "...";
  }
  return cleaned;
}

interface PermissionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  files: ExecutionResultFile[];
  goal: string;
  onApprove: (selectedPaths: string[]) => void;
  onReject: () => void;
  onReviewFile: (file: ExecutionResultFile) => void;
  commands?: string[];
}

export default function PermissionDialog({
  isOpen,
  onClose,
  files = [],
  goal,
  onApprove,
  onReject,
  onReviewFile,
  commands = [],
}: PermissionDialogProps) {
  const [selectedFiles, setSelectedFiles] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (Array.isArray(files)) {
      files.forEach((f) => {
        if (f && f.path) initial[f.path] = true;
      });
    }
    return initial;
  });

  // Re-synchronize selectedFiles whenever modal opens or new files are proposed
  useEffect(() => {
    if (isOpen && Array.isArray(files)) {
      const updated: Record<string, boolean> = {};
      files.forEach((f) => {
        if (f && f.path) updated[f.path] = true;
      });
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedFiles(updated);
    }
  }, [isOpen, files]);

  if (!isOpen || !Array.isArray(files) || files.length === 0) return null;

  const toggleFile = (path: string) => {
    setSelectedFiles((prev) => ({
      ...prev,
      [path]: !prev[path],
    }));
  };

  const selectedCount = Object.values(selectedFiles || {}).filter(Boolean).length;

  const handleApprove = () => {
    const approvedPaths = (Array.isArray(files) ? files : [])
      .filter((f) => f && selectedFiles[f.path])
      .map((f) => f.path);
    onApprove(approvedPaths);
  };

  const getActionBadge = (action: string) => {
    switch (action) {
      case "create":
        return <span className="text-[10px] bg-green-500/10 text-green-400 border border-green-500/20 px-1.5 py-0.5 rounded font-mono font-medium">NEW</span>;
      case "delete":
        return <span className="text-[10px] bg-red-500/10 text-red-400 border border-red-500/20 px-1.5 py-0.5 rounded font-mono font-medium">DELETE</span>;
      default:
        return <span className="text-[10px] bg-blue-500/10 text-blue-400 border border-blue-500/20 px-1.5 py-0.5 rounded font-mono font-medium">MODIFIED</span>;
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/60 backdrop-blur-md"
          onClick={onClose || onReject}
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-lg glass-modal border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="p-6 border-b border-zinc-800/60 bg-gradient-to-r from-teal-500/5 to-transparent">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-pulse" />
                <h3 className="text-lg font-bold text-zinc-100">AI Permission Required</h3>
              </div>
              <button
                onClick={onClose || onReject}
                className="text-zinc-400 hover:text-zinc-200 transition-colors p-1 rounded-lg hover:bg-zinc-800/50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
              AI wants to apply modifications to your project workspace. Review the requested updates below.
            </p>
            {goal && (
              <div className="mt-3 bg-zinc-900/60 border border-zinc-800/55 p-3 rounded-lg text-xs text-zinc-300 max-h-24 overflow-y-auto">
                <span className="text-zinc-500 font-medium mr-1.5 uppercase text-[10px] tracking-wider block mb-1">Goal:</span>
                <p className="text-[11px] text-zinc-300 leading-relaxed break-words">
                  {sanitizeGoalDisplay(goal)}
                </p>
              </div>
            )}
          </div>

          {/* Files List */}
          <div className="flex-1 max-h-[300px] overflow-y-auto p-4 space-y-2">
            <div className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider px-2 mb-2">
              Proposed Changes ({files.length} file{files.length !== 1 ? "s" : ""})
            </div>
            {files.map((file) => {
              const stats = file.stats || { linesAdded: 0, linesRemoved: 0 };
              const isChecked = !!selectedFiles[file.path];

              return (
                <div
                  key={file.path}
                  className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                    isChecked
                      ? "bg-zinc-900/50 border-zinc-700/60 hover:bg-zinc-900/80"
                      : "bg-zinc-900/10 border-zinc-800/30 opacity-60 hover:opacity-85"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleFile(file.path)}
                      className="w-4 h-4 rounded border-zinc-800 text-teal-500 focus:ring-teal-500/20 bg-zinc-950 accent-teal-500 cursor-pointer"
                    />
                    <FileCode className="w-4.5 h-4.5 text-zinc-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-zinc-200 truncate" title={file.path}>
                        {file.path.split("/").pop()}
                      </div>
                      <div className="text-[10px] text-zinc-500 truncate" title={file.path}>
                        {file.path}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 text-[10px]">
                      {getActionBadge(file.action)}
                      {stats.linesAdded > 0 && (
                        <span className="text-green-500">+{stats.linesAdded}</span>
                      )}
                      {stats.linesRemoved > 0 && (
                        <span className="text-red-500">-{stats.linesRemoved}</span>
                      )}
                    </div>

                    <button
                      onClick={() => onReviewFile(file)}
                      className="text-xs text-teal-400 hover:text-teal-300 font-medium px-2 py-1 rounded bg-teal-500/5 hover:bg-teal-500/10 border border-teal-500/10 hover:border-teal-500/20 transition-all flex items-center gap-1"
                    >
                      Diff <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Commands List */}
          {commands && commands.length > 0 && (
            <div className="p-4 border-t border-zinc-800/60 bg-amber-500/5 space-y-2">
              <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Requested Shell Commands</span>
              </div>
              <p className="text-[10px] text-zinc-400 leading-normal">
                Warning: The AI wants to execute the following commands on your system. Verify safety before continuing.
              </p>
              <div className="space-y-1.5 mt-2 max-h-[120px] overflow-y-auto">
                {commands.map((cmd, idx) => (
                  <div
                    key={idx}
                    className="font-mono text-[11px] p-2.5 bg-[#020e08] border border-teal-950/20 text-[#00c896] rounded-lg flex items-center gap-2"
                  >
                    <span className="text-zinc-500 shrink-0">$</span>
                    <span className="truncate">{cmd}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="p-5 border-t border-zinc-800/60 bg-zinc-900/30 flex items-center justify-between gap-3">
            <button
              onClick={onReject}
              className="px-4 py-2 border border-zinc-800 hover:border-zinc-700 text-xs font-semibold text-zinc-300 hover:text-white rounded-xl hover:bg-zinc-800/30 transition-all cursor-pointer"
            >
              Reject Plan
            </button>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-zinc-500 mr-1">
                {selectedCount} of {files.length} selected
              </span>
              <button
                onClick={handleApprove}
                disabled={selectedCount === 0}
                className="px-4 py-2 border border-teal-500/30 bg-teal-500/10 hover:bg-teal-500/20 disabled:opacity-40 disabled:pointer-events-none text-xs font-bold text-teal-300 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> Approve
              </button>
              <button
                onClick={() => {
                  const allPaths = files.map((f) => f.path);
                  onApprove(allPaths);
                }}
                className="px-5 py-2.5 bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-xs font-bold text-white shadow-lg shadow-teal-500/20 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" /> Accept All
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
