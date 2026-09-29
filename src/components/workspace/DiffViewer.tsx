"use client";

import { X, Check, AlertCircle, FileCode, CheckSquare, Square } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";

export interface DiffLine {
  type: "added" | "removed" | "unchanged";
  content: string;
}

export function parseToDiffLines(input: any): DiffLine[] {
  if (!input) return [];
  if (Array.isArray(input)) {
    if (input.length > 0 && typeof input[0] === "object" && input[0] !== null && "type" in input[0]) {
      return input as DiffLine[];
    }
    return input.map((line) => {
      const str = String(line || "");
      if (str.startsWith("+")) return { type: "added" as const, content: str.slice(1) };
      if (str.startsWith("-")) return { type: "removed" as const, content: str.slice(1) };
      return { type: "unchanged" as const, content: str };
    });
  }
  if (typeof input === "string") {
    const lines = input.split("\n");
    const result: DiffLine[] = [];
    for (const rawLine of lines) {
      if (rawLine.startsWith("---") || rawLine.startsWith("+++") || rawLine.startsWith("@@")) {
        continue;
      }
      if (rawLine.startsWith("+")) {
        result.push({ type: "added", content: rawLine.slice(1) });
      } else if (rawLine.startsWith("-")) {
        result.push({ type: "removed", content: rawLine.slice(1) });
      } else {
        result.push({ type: "unchanged", content: rawLine.startsWith(" ") ? rawLine.slice(1) : rawLine });
      }
    }
    return result;
  }
  if (typeof input === "object" && input !== null) {
    if (Array.isArray(input.diff)) return parseToDiffLines(input.diff);
    if (typeof input.diff === "string") return parseToDiffLines(input.diff);
    if (Array.isArray(input.lines)) return parseToDiffLines(input.lines);
  }
  return [];
}

interface DiffViewerProps {
  isOpen: boolean;
  onClose: () => void;
  filePath: string;
  diffLines?: any;
  onAccept: () => void;
  onReject: () => void;
  onAcceptAll?: () => void;
}

export default function DiffViewer({
  isOpen,
  onClose,
  filePath,
  diffLines = [],
  onAccept,
  onReject,
  onAcceptAll,
}: DiffViewerProps) {
  const [viewMode, setViewMode] = useState<"unified" | "split">("unified");

  if (!isOpen) return null;

  const parsed = parseToDiffLines(diffLines);
  const safeDiffLines = Array.isArray(parsed) ? parsed : [];

  // Compute stats safely
  const addedCount = safeDiffLines.filter((l) => l && l.type === "added").length;
  const removedCount = safeDiffLines.filter((l) => l && l.type === "removed").length;

  // Pre-calculate line numbers for both original and modified content
  let originalLineNum = 0;
  let modifiedLineNum = 0;

  const numberedLines = safeDiffLines.map((line) => {
    let originalNum: string | number = "";
    let modifiedNum: string | number = "";

    const lType = line?.type || "unchanged";

    if (lType === "unchanged") {
      originalLineNum++;
      modifiedLineNum++;
      originalNum = originalLineNum;
      modifiedNum = modifiedLineNum;
    } else if (lType === "removed") {
      originalLineNum++;
      originalNum = originalLineNum;
    } else if (lType === "added") {
      modifiedLineNum++;
      modifiedNum = modifiedLineNum;
    }

    return {
      type: lType,
      content: line?.content || "",
      originalNum,
      modifiedNum,
    };
  });

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 backdrop-blur-md bg-black/70"
        onClick={onClose}
      />

      {/* Main Container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 12 }}
        className="relative w-full max-w-5xl h-[85vh] rounded-2xl overflow-hidden flex flex-col border border-zinc-800 bg-[#0c0c0e] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80 bg-[#121214] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <FileCode className="w-5 h-5 text-teal-400 shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block">
                Line-by-line Diff Review
              </span>
              <span className="text-xs font-mono font-bold text-zinc-200 truncate block mt-0.5" title={filePath}>
                {filePath}
              </span>
            </div>
            {/* Diff Stats Badge */}
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-mono shrink-0 ml-2">
              <span className="text-green-400">+{addedCount}</span>
              <span className="text-zinc-600">|</span>
              <span className="text-red-400">-{removedCount}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* View Mode Toggle */}
            <div className="flex bg-zinc-900 border border-zinc-850 p-1 rounded-lg">
              <button
                onClick={() => setViewMode("unified")}
                className={`px-2.5 py-1 text-[10px] font-medium rounded-md transition-all cursor-pointer ${
                  viewMode === "unified"
                    ? "bg-[#18181b] text-white shadow-sm border border-zinc-800/40"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Unified
              </button>
              <button
                onClick={() => setViewMode("split")}
                className={`px-2.5 py-1 text-[10px] font-medium rounded-md transition-all cursor-pointer ${
                  viewMode === "split"
                    ? "bg-[#18181b] text-white shadow-sm border border-zinc-800/40"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Split View
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg border border-zinc-800 hover:bg-zinc-900 text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Diff Content Area */}
        <div className="flex-1 overflow-auto p-4 font-mono text-[11px] leading-relaxed bg-[#09090b] select-text">
          {numberedLines.length === 0 ? (
            <div className="h-full flex items-center justify-center text-zinc-600 italic">
              No differences detected (identical content)
            </div>
          ) : viewMode === "unified" ? (
            /* Unified Layout */
            <div className="min-w-max space-y-[1px]">
              {numberedLines.map((line, idx) => {
                let bg = "hover:bg-zinc-900/20";
                let numColor = "text-zinc-600";
                let sign = " ";

                if (line.type === "added") {
                  bg = "bg-green-500/5 hover:bg-green-500/10 text-green-300 border-l-2 border-green-500/50";
                  numColor = "text-green-500/55";
                  sign = "+";
                } else if (line.type === "removed") {
                  bg = "bg-red-500/5 hover:bg-red-500/10 text-red-300 border-l-2 border-red-500/50 line-through decoration-red-900/60";
                  numColor = "text-red-500/55";
                  sign = "-";
                }

                return (
                  <div key={idx} className={`flex px-2 py-0.5 rounded-sm transition-colors ${bg}`}>
                    {/* Line numbers columns */}
                    <span className={`w-8 text-right shrink-0 select-none pr-3 font-mono opacity-60 ${numColor}`}>
                      {line.originalNum}
                    </span>
                    <span className={`w-8 text-right shrink-0 select-none pr-3 font-mono opacity-60 ${numColor}`}>
                      {line.modifiedNum}
                    </span>
                    {/* Prefix Column */}
                    <span className={`w-5 shrink-0 opacity-45 select-none font-bold font-mono ${line.type === "added" ? "text-green-400" : line.type === "removed" ? "text-red-400" : "text-zinc-600"}`}>
                      {sign}
                    </span>
                    {/* Content Column */}
                    <span className="whitespace-pre-wrap break-all pr-4">{line.content || " "}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Split View Layout */
            <div className="min-w-[900px] grid grid-cols-2 gap-4 h-full">
              {/* Left Side: Original */}
              <div className="border-r border-zinc-900/60 pr-2 overflow-y-auto h-full space-y-[1px]">
                <div className="sticky top-0 bg-[#09090b] py-1 border-b border-zinc-900/60 text-[10px] text-zinc-500 uppercase tracking-wider font-semibold mb-2">
                  Original Code
                </div>
                {(Array.isArray(numberedLines) ? numberedLines : [])
                  .filter((l) => l && l.type !== "added")
                  .map((line, idx) => (
                    <div
                      key={idx}
                      className={`flex px-2 py-0.5 rounded-sm transition-colors ${
                        line.type === "removed"
                          ? "bg-red-500/5 text-red-300 border-l-2 border-red-500/40 line-through decoration-red-900/40"
                          : "hover:bg-zinc-900/20 text-zinc-400"
                      }`}
                    >
                      <span className="w-8 text-right shrink-0 pr-3 opacity-30 select-none font-mono">
                        {line.originalNum}
                      </span>
                      <span className="whitespace-pre-wrap break-all pr-2">{line.content || " "}</span>
                    </div>
                  ))}
              </div>

              {/* Right Side: Modified */}
              <div className="pl-2 overflow-y-auto h-full space-y-[1px]">
                <div className="sticky top-0 bg-[#09090b] py-1 border-b border-zinc-900/60 text-[10px] text-zinc-500 uppercase tracking-wider font-semibold mb-2">
                  Modified Code
                </div>
                {(Array.isArray(numberedLines) ? numberedLines : [])
                  .filter((l) => l && l.type !== "removed")
                  .map((line, idx) => (
                    <div
                      key={idx}
                      className={`flex px-2 py-0.5 rounded-sm transition-colors ${
                        line.type === "added"
                          ? "bg-green-500/5 text-green-300 border-l-2 border-green-500/40"
                          : "hover:bg-zinc-900/20 text-zinc-300"
                      }`}
                    >
                      <span className="w-8 text-right shrink-0 pr-3 opacity-30 select-none font-mono">
                        {line.modifiedNum}
                      </span>
                      <span className="whitespace-pre-wrap break-all pr-2">{line.content || " "}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Controls footer */}
        <div className="p-4 border-t border-zinc-850/80 bg-[#121214] flex justify-between items-center gap-3 shrink-0">
          <span className="text-[10px] text-zinc-500 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 text-zinc-400" />
            Check the edits carefully before confirming.
          </span>
          <div className="flex gap-2.5">
            <button
              onClick={onReject}
              className="px-4 py-2 border border-red-900/30 hover:border-red-900/50 bg-red-950/10 text-red-400 hover:bg-red-950/20 font-bold text-xs rounded-xl transition-all cursor-pointer"
            >
              Reject
            </button>
            <button
              onClick={onAccept}
              className="px-4 py-2 border border-teal-500/30 bg-teal-500/10 hover:bg-teal-500/20 font-bold text-xs text-teal-300 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" /> Accept
            </button>
            {onAcceptAll && (
              <button
                onClick={onAcceptAll}
                className="px-5 py-2 bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 font-bold text-xs text-white rounded-xl shadow-lg shadow-teal-500/20 flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5" /> Accept All
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
