"use client";

import { X, Check, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";

export interface DiffLine {
  type: "added" | "removed" | "unchanged";
  content: string;
}

interface DiffViewerProps {
  isOpen: boolean;
  onClose: () => void;
  filePath: string;
  diffLines: DiffLine[];
  onAccept: () => void;
  onReject: () => void;
}

export default function DiffViewer({
  isOpen,
  onClose,
  filePath,
  diffLines = [],
  onAccept,
  onReject,
}: DiffViewerProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 backdrop-blur-sm bg-black/70"
        onClick={onClose}
      />

      {/* Main diff viewer container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 16 }}
        className="relative w-full max-w-4xl h-[80vh] rounded-xl overflow-hidden flex flex-col aurora-border bg-[#1e1e1e]"
        style={{
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "0 40px 80px rgba(0,0,0,0.7)",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/5 bg-[#252526]">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#00c896]" />
            <span className="text-xs font-semibold text-white/40 uppercase tracking-wider">
              Verify Code Modification
            </span>
            <span className="text-xs font-mono text-white/80 bg-white/5 px-2 py-0.5 rounded">
              {filePath}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-white/5 text-white/40 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Diff view */}
        <div className="flex-1 overflow-y-auto p-4 font-mono text-xs leading-relaxed space-y-0.5 custom-scrollbar bg-[#1e1e1e] select-text">
          {diffLines.length === 0 ? (
            <div className="h-full flex items-center justify-center text-white/30 italic">
              No differences detected (identical content)
            </div>
          ) : (
            diffLines.map((line, idx) => {
              let bg = "bg-transparent text-white/60";
              let prefix = " ";
              if (line.type === "added") {
                bg = "bg-green-500/10 text-green-400 border-l-2 border-green-500/50";
                prefix = "+";
              } else if (line.type === "removed") {
                bg = "bg-red-500/10 text-red-400 border-l-2 border-red-500/50 line-through";
                prefix = "-";
              }

              return (
                <div key={idx} className={`flex px-2 py-0.5 rounded-sm ${bg}`}>
                  <span className="w-6 shrink-0 opacity-30 select-none">{prefix}</span>
                  <span className="whitespace-pre-wrap break-all">{line.content || " "}</span>
                </div>
              );
            })
          )}
        </div>

        {/* Controls footer */}
        <div className="p-4 border-t border-white/5 bg-[#252526] flex justify-end gap-2.5 shrink-0">
          <button
            onClick={onReject}
            className="px-4 py-2 rounded-lg border border-red-500/20 bg-red-500/5 text-red-400 hover:bg-red-500/10 font-semibold text-xs transition-colors cursor-pointer"
          >
            Reject Changes
          </button>
          <button
            onClick={onAccept}
            className="btn-aurora-primary px-5 py-2 rounded-lg font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4.5 h-4.5" /> Accept & Apply Changes
          </button>
        </div>
      </motion.div>
    </div>
  );
}
