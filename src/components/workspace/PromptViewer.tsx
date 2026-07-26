"use client";

import React, { useState } from "react";
import { Sparkles, Copy, Check, ChevronDown, ChevronUp, FileText, Play } from "lucide-react";

interface PromptViewerProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  onGeneratePlan?: () => void;
  isGenerating?: boolean;
  disabled?: boolean;
}

export default function PromptViewer({
  prompt,
  onPromptChange,
  onGeneratePlan,
  isGenerating = false,
  disabled = false,
}: PromptViewerProps) {
  const [copied, setCopied] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const handleCopy = () => {
    if (!prompt) return;
    navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full bg-[#101B14] border border-[#00C896]/30 rounded-lg p-2.5 flex flex-col gap-2 shadow-[0_4px_16px_rgba(0,200,150,0.08)] transition-all">
      {/* Header bar */}
      <div className="flex items-center justify-between text-xs text-white/70 select-none border-b border-white/10 pb-1.5">
        <div className="flex items-center gap-1.5 font-medium text-[#00C896]">
          <Sparkles className="w-3.5 h-3.5 animate-pulse" />
          <span>Project Specification Prompt</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            title="Copy prompt text"
            className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            title={isExpanded ? "Collapse height" : "Expand height"}
            className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white transition cursor-pointer"
          >
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Multiline scrollable textarea */}
      <textarea
        value={prompt}
        onChange={(e) => onPromptChange(e.target.value)}
        disabled={disabled || isGenerating}
        placeholder="Describe what you want to build... (e.g. Build an AI-powered SaaS code snippet manager with tag filtering, dark mode, and export)"
        className={`w-full bg-transparent text-xs text-white/90 placeholder:text-white/30 focus:outline-none resize-none font-mono leading-relaxed whitespace-pre-wrap break-words overflow-y-auto custom-scrollbar transition-all ${
          isExpanded ? "h-[180px]" : "h-[85px]"
        }`}
      />

      {/* Action footer */}
      {onGeneratePlan && (
        <div className="flex items-center justify-between border-t border-white/5 pt-1.5">
          <span className="text-[10px] text-white/40 font-mono">
            {prompt.trim().length} characters
          </span>

          <button
            onClick={onGeneratePlan}
            disabled={disabled || isGenerating || !prompt.trim()}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded bg-gradient-to-r from-[#00C896] to-emerald-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 transition-all shadow-[0_0_12px_rgba(0,200,150,0.3)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{isGenerating ? "Generating Plan..." : "Generate PRD & Plan"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
