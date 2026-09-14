"use client";

import React from "react";
import { AlertTriangle, RefreshCw, X, WifiOff, Terminal } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface GenerationErrorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRetry: () => void;
  errorMessage?: string;
  stageName?: string;
}

export default function GenerationErrorModal({
  isOpen,
  onClose,
  onRetry,
  errorMessage = "AI generation stream was interrupted or disconnected.",
  stageName = "Code Generation",
}: GenerationErrorModalProps) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        role="dialog"
        aria-modal="true"
      >
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/75 backdrop-blur-md"
          onClick={onClose}
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-lg max-h-[90vh] rounded-2xl overflow-hidden border border-amber-500/30 bg-[#0C120E] shadow-[0_0_50px_rgba(245,158,11,0.15)] flex flex-col my-auto z-10"
        >
          {/* Header Bar */}
          <div className="p-4 sm:p-5 border-b border-amber-500/20 bg-amber-500/5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0">
                <WifiOff className="w-5 h-5 text-amber-400 animate-pulse" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-amber-500/80 uppercase tracking-widest block font-mono">
                  {stageName} Alert
                </span>
                <h3 className="text-sm sm:text-base font-bold text-zinc-100 truncate">
                  AI Connection Interrupted
                </h3>
              </div>
            </div>

            <button
              onClick={onClose}
              className="text-zinc-400 hover:text-white transition p-2 rounded-lg hover:bg-white/5 cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center shrink-0"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 sm:p-6 space-y-3 sm:space-y-4 overflow-y-auto flex-1 custom-scrollbar">
            <p className="text-xs text-zinc-300 leading-relaxed">
              The AI code generation stream stopped unexpectedly or went offline before completing. Your <code className="text-teal-400 font-mono">PRD.md</code> and <code className="text-teal-400 font-mono">ImplementationPlan.md</code> remain safely preserved in your workspace.
            </p>

            {/* Error Message Box with scroll boundary */}
            <div className="p-3.5 bg-black/60 border border-amber-500/20 rounded-xl space-y-1.5 max-h-[150px] overflow-y-auto custom-scrollbar">
              <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold font-mono sticky top-0 bg-black/60 py-0.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Error Log</span>
              </div>
              <p className="text-xs font-mono text-zinc-300 break-words whitespace-pre-wrap leading-relaxed pl-6">
                {errorMessage}
              </p>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-mono">
              <Terminal className="w-3.5 h-3.5 text-teal-400 shrink-0" />
              <span>Click <strong className="text-amber-400 font-semibold">Retry Generation</strong> below to restart code synthesis immediately.</span>
            </div>
          </div>

          {/* Footer Actions with Stacked/Fluid Buttons and 44px Touch Targets */}
          <div className="p-3 sm:p-4 border-t border-zinc-800/80 bg-zinc-950/70 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 shrink-0">
            <button
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2.5 border border-zinc-800 hover:border-zinc-700 text-xs font-semibold text-zinc-300 hover:text-white rounded-xl transition cursor-pointer min-h-[44px] flex items-center justify-center touch-manipulation"
            >
              Dismiss
            </button>
            <button
              onClick={() => {
                onClose();
                onRetry();
              }}
              className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-amber-500 via-emerald-500 to-teal-500 hover:from-amber-400 hover:to-teal-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition cursor-pointer min-h-[44px] touch-manipulation"
            >
              <RefreshCw className="w-4 h-4 animate-spin-slow" />
              <span>Retry Generation</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
