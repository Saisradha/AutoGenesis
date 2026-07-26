"use client";

import React, { useState } from "react";
import {
  FileText,
  CheckCircle,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Layers,
  Code2,
  X,
} from "lucide-react";

interface PlanningModalProps {
  isOpen: boolean;
  onClose: () => void;
  prdContent: string;
  implementationPlanContent: string;
  isGeneratingPrd: boolean;
  isGeneratingPlan: boolean;
  onProceed: () => void;
  onRejectAndRegenerate: () => void;
}

export default function PlanningModal({
  isOpen,
  onClose,
  prdContent,
  implementationPlanContent,
  isGeneratingPrd,
  isGeneratingPlan,
  onProceed,
  onRejectAndRegenerate,
}: PlanningModalProps) {
  const [activeTab, setActiveTab] = useState<"prd" | "plan">("plan");

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#0B130E] border border-[#00C896]/40 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-[0_0_50px_rgba(0,200,150,0.15)] overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-[#071d13] via-[#0d3b27] to-[#071d13]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[#00C896]/10 text-[#00C896]">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                AutoGenesis Architectural Planning Workflow
              </h2>
              <p className="text-xs text-white/60">
                Automated PRD → Implementation Plan synthesis prior to code generation.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded hover:bg-white/10 text-white/50 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation & Status Badges */}
        <div className="px-6 py-2 bg-slate-950/60 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("prd")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                activeTab === "prd"
                  ? "bg-[#00C896] text-slate-950 shadow-[0_0_12px_rgba(0,200,150,0.3)]"
                  : "bg-white/5 text-white/70 hover:bg-white/10"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>PRD.md</span>
              {isGeneratingPrd ? (
                <Loader2 className="w-3 h-3 animate-spin text-amber-400" />
              ) : prdContent ? (
                <CheckCircle className="w-3 h-3 text-emerald-300" />
              ) : null}
            </button>

            <button
              onClick={() => setActiveTab("plan")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                activeTab === "plan"
                  ? "bg-[#00C896] text-slate-950 shadow-[0_0_12px_rgba(0,200,150,0.3)]"
                  : "bg-white/5 text-white/70 hover:bg-white/10"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>ImplementationPlan.md</span>
              {isGeneratingPlan ? (
                <Loader2 className="w-3 h-3 animate-spin text-amber-400" />
              ) : implementationPlanContent ? (
                <CheckCircle className="w-3 h-3 text-emerald-300" />
              ) : null}
            </button>
          </div>

          <div className="text-xs text-white/40 font-mono flex items-center gap-2">
            <span>Workflow Status:</span>
            {isGeneratingPrd ? (
              <span className="text-amber-400 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" /> Synthesizing PRD...
              </span>
            ) : isGeneratingPlan ? (
              <span className="text-amber-400 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" /> Building Technical Plan...
              </span>
            ) : (
              <span className="text-emerald-400 flex items-center gap-1">
                ● Awaiting Confirmation
              </span>
            )}
          </div>
        </div>

        {/* Markdown Document Content Area */}
        <div className="flex-1 p-6 overflow-y-auto custom-scrollbar font-sans text-sm text-white/90 leading-relaxed space-y-4">
          {activeTab === "prd" && (
            <div>
              {isGeneratingPrd ? (
                <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
                  <Loader2 className="w-10 h-10 text-[#00C896] animate-spin" />
                  <p className="text-sm text-white/70 font-medium">
                    Synthesizing Product Requirements Document (PRD.md)...
                  </p>
                  <p className="text-xs text-white/40 max-w-md">
                    Extracting vision, personas, functional specs, user stories, and metrics.
                  </p>
                </div>
              ) : prdContent ? (
                <article className="prose prose-invert max-w-none prose-headings:text-[#00C896] prose-a:text-blue-400 prose-pre:bg-slate-950 prose-pre:border prose-pre:border-white/10 font-mono text-xs whitespace-pre-wrap leading-normal">
                  {prdContent}
                </article>
              ) : (
                <p className="text-white/40 italic">No PRD document generated yet.</p>
              )}
            </div>
          )}

          {activeTab === "plan" && (
            <div>
              {isGeneratingPlan ? (
                <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
                  <Loader2 className="w-10 h-10 text-[#00C896] animate-spin" />
                  <p className="text-sm text-white/70 font-medium">
                    Generating Technical Implementation Plan (ImplementationPlan.md)...
                  </p>
                  <p className="text-xs text-white/40 max-w-md">
                    Building system architecture, folder map, schemas, and milestones based on PRD specs.
                  </p>
                </div>
              ) : implementationPlanContent ? (
                <article className="prose prose-invert max-w-none prose-headings:text-[#00C896] prose-a:text-blue-400 prose-pre:bg-slate-950 prose-pre:border prose-pre:border-white/10 font-mono text-xs whitespace-pre-wrap leading-normal">
                  {implementationPlanContent}
                </article>
              ) : (
                <p className="text-white/40 italic">No Implementation Plan generated yet.</p>
              )}
            </div>
          )}
        </div>

        {/* Action Controls Footer */}
        <div className="px-6 py-4 border-t border-white/10 bg-slate-950 flex items-center justify-between">
          <div className="text-xs text-white/50">
            {activeTab === "prd"
              ? "PRD.md is automatically created and stored in workspace root."
              : "Review the technical blueprint. Proceed to start autonomous development."}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onRejectAndRegenerate}
              disabled={isGeneratingPrd || isGeneratingPlan}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/10 transition cursor-pointer disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              <span>Reject & Regenerate Plan</span>
            </button>

            <button
              onClick={onProceed}
              disabled={isGeneratingPrd || isGeneratingPlan || !implementationPlanContent}
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold bg-gradient-to-r from-[#00C896] to-emerald-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 transition shadow-[0_0_20px_rgba(0,200,150,0.4)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Proceed to Autonomous Code Generation</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
