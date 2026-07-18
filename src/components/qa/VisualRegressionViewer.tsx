"use client";

import React, { useState } from "react";
import { VisualRegressionReport, VisualRegressionDiff } from "@/types/qa";
import { Eye, CheckCircle2, AlertCircle, Layers, Sliders } from "lucide-react";

interface VisualRegressionViewerProps {
  report: VisualRegressionReport;
}

export function VisualRegressionViewer({ report }: VisualRegressionViewerProps) {
  const [selectedDiff, setSelectedDiff] = useState<VisualRegressionDiff>(report.diffs[0] || null);
  const [sliderPos, setSliderPos] = useState<number>(50);

  if (!selectedDiff) {
    return <div className="text-center text-[#8b949e] py-8">No visual regression data available.</div>;
  }

  return (
    <div className="bg-[#0d1117] border border-[#30363d] rounded-xl p-6 text-[#c9d1d9]">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Eye className="w-5 h-5 text-cyan-400" /> Playwright Visual Regression Studio
          </h3>
          <p className="text-xs text-[#8b949e] mt-1">
            Build Score: <span className="text-emerald-400 font-bold">{report.overallScore}%</span> • {report.matchedCount}/{report.totalComparisons} viewports matched perfectly
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold rounded-md">
            Side-by-Side Diff Active
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Flow list sidebar */}
        <div className="lg:col-span-1 space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#8b949e] mb-3">Tested Viewports</h4>
          {report.diffs.map((diff, idx) => (
            <button
              key={idx}
              onClick={() => setSelectedDiff(diff)}
              className={`w-full text-left p-3 rounded-lg border text-xs transition-all flex items-center justify-between ${
                selectedDiff.flow === diff.flow
                  ? "bg-cyan-500/10 border-cyan-500/50 text-white font-medium shadow-md"
                  : "bg-[#161b22] border-[#30363d] text-[#8b949e] hover:text-[#c9d1d9] hover:bg-[#21262d]"
              }`}
            >
              <div className="truncate pr-2">
                <p className="font-mono truncate">{diff.flow}</p>
                <p className="text-[10px] text-[#8b949e]">Mismatch: {diff.mismatchPercentage}%</p>
              </div>
              {diff.status === "MATCH" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              )}
            </button>
          ))}
        </div>

        {/* Visual comparison workspace */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-[#161b22] p-4 rounded-lg border border-[#30363d] flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-white uppercase">{selectedDiff.flow}</p>
              <p className="text-xs text-[#8b949e]">
                Status: <span className={selectedDiff.status === "MATCH" ? "text-emerald-400" : "text-amber-400"}>{selectedDiff.status}</span>
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-[#8b949e] flex items-center gap-1">
                <Sliders className="w-3.5 h-3.5" /> Diff Overlay Slider:
              </span>
              <input
                type="range"
                min="0"
                max="100"
                value={sliderPos}
                onChange={(e) => setSliderPos(Number(e.target.value))}
                className="w-32 accent-cyan-500 cursor-pointer"
              />
              <span className="text-xs font-mono text-cyan-400">{sliderPos}%</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-3">
              <span className="text-xs font-bold text-[#8b949e] block mb-2">Previous Build Baseline</span>
              <div className="aspect-video bg-[#0d1117] rounded border border-[#30363d]/50 flex items-center justify-center p-4">
                <div className="w-full h-full border border-dashed border-cyan-500/40 rounded flex flex-col items-center justify-center p-4 bg-cyan-950/20 text-center">
                  <Layers className="w-8 h-8 text-cyan-400 mb-2 opacity-80" />
                  <p className="text-xs font-semibold text-cyan-200">Baseline Build</p>
                  <p className="text-[10px] text-[#8b949e] mt-1">{selectedDiff.flow}</p>
                </div>
              </div>
            </div>

            <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-3">
              <span className="text-xs font-bold text-[#8b949e] block mb-2">Current Build Candidate</span>
              <div className="aspect-video bg-[#0d1117] rounded border border-[#30363d]/50 flex items-center justify-center p-4">
                <div className="w-full h-full border border-emerald-500/40 rounded flex flex-col items-center justify-center p-4 bg-emerald-950/20 text-center">
                  <Layers className="w-8 h-8 text-emerald-400 mb-2 opacity-80" />
                  <p className="text-xs font-semibold text-emerald-200">Current Build</p>
                  <p className="text-[10px] text-[#8b949e] mt-1">Variance: {selectedDiff.mismatchPercentage}%</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
