"use client";

import React, { useState } from "react";
import {
  FileText,
  CheckCircle,
  CheckCircle2,
  Loader2,
  Sparkles,
  Layers,
  X,
} from "lucide-react";

interface PlanningModalProps {
  isOpen: boolean;
  onClose: () => void;
  prdContent: string;
  implementationPlanContent: string;
  isGeneratingPrd: boolean;
  isGeneratingPlan: boolean;
}

export default function PlanningModal({
  isOpen,
  onClose,
  prdContent,
  implementationPlanContent,
  isGeneratingPrd,
  isGeneratingPlan,
}: PlanningModalProps) {
  const [activeTab, setActiveTab] = useState<"prd" | "plan">("plan");

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#0B130E] border border-[#00C896]/40 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-[0_0_50px_rgba(0,200,150,0.15)] overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#00C896]/10 border border-[#00C896]/30 flex items-center justify-center text-[#00C896]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide">
                Autonomous Software Engineering Architecture
              </h2>
              <p className="text-[11px] text-white/50">
                Self-validated PRD and Implementation Plan generated autonomously by AutoGenesis.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/40 hover:text-white p-1 rounded-md hover:bg-white/5 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center px-6 border-b border-white/10 bg-slate-950/30 gap-4 pt-2">
          <button
            onClick={() => setActiveTab("prd")}
            className={`pb-2 text-xs font-semibold flex items-center gap-2 border-b-2 transition ${
              activeTab === "prd"
                ? "border-[#00C896] text-[#00C896]"
                : "border-transparent text-white/50 hover:text-white/80"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PRD.md</span>
            {isGeneratingPrd ? (
              <Loader2 className="w-3 h-3 animate-spin text-[#00C896]" />
            ) : prdContent ? (
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            ) : null}
          </button>

          <button
            onClick={() => setActiveTab("plan")}
            className={`pb-2 text-xs font-semibold flex items-center gap-2 border-b-2 transition ${
              activeTab === "plan"
                ? "border-[#00C896] text-[#00C896]"
                : "border-transparent text-white/50 hover:text-white/80"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>ImplementationPlan.md</span>
            {isGeneratingPlan ? (
              <Loader2 className="w-3 h-3 animate-spin text-[#00C896]" />
            ) : implementationPlanContent ? (
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            ) : null}
          </button>

          <div className="ml-auto text-[11px] text-[#00C896] flex items-center gap-1.5 pb-2 font-mono">
            {isGeneratingPrd ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" /> Synthesizing PRD...
              </>
            ) : isGeneratingPlan ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" /> Generating & Validating Plan...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Autonomous Validation Passed
              </>
            )}
          </div>
        </div>

        {/* Content Viewer Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-[#040806]/80 selection:bg-[#00C896]/30">
          {activeTab === "prd" && (
            <div>
              {isGeneratingPrd ? (
                <div className="py-20 flex flex-col items-center justify-center gap-3 text-white/60">
                  <Loader2 className="w-8 h-8 animate-spin text-[#00C896]" />
                  <p className="text-xs font-mono">
                    Synthesizing Product Requirements Document (PRD.md)...
                  </p>
                  <p className="text-[11px] text-white/40">
                    Conducting market research, personas, acceptance criteria, and folder structure.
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
                <div className="py-20 flex flex-col items-center justify-center gap-3 text-white/60">
                  <Loader2 className="w-8 h-8 animate-spin text-[#00C896]" />
                  <p className="text-xs font-mono">
                    Synthesizing Technical Implementation Plan (ImplementationPlan.md)...
                  </p>
                  <p className="text-[11px] text-white/40">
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
        <div className="px-6 py-3 border-t border-white/10 bg-slate-950 flex items-center justify-between">
          <div className="text-xs text-white/60 flex items-center gap-2 font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Autonomous Engine: Artifacts validated and self-corrected autonomously without human confirmation.</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/10 transition cursor-pointer"
            >
              <span>Close</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
