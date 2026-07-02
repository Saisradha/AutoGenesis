"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Sparkles, Loader2, Rocket, Download, Settings,
  RotateCcw, ChevronDown, Share2, MoreHorizontal,
} from "lucide-react";
import type { Project } from "@/types/project";

interface TopBarProps {
  project: Project;
  prompt: string;
  onPromptChange: (value: string) => void;
  onGenerate: () => void;
  onDownloadZip: () => void;
  onDeploy: () => void;
  isGenerating: boolean;
  hasFiles: boolean;
}

export default function TopBar({
  project,
  prompt,
  onPromptChange,
  onGenerate,
  onDownloadZip,
  onDeploy,
  isGenerating,
  hasFiles,
}: TopBarProps) {
  const router = useRouter();
  const [showSettings, setShowSettings] = useState(false);

  return (
    <div
      className="h-14 border-b border-white/[0.06] flex items-center justify-between px-4 z-30 shrink-0"
      style={{
        background: "rgba(6,21,16,0.95)",
        backdropFilter: "blur(20px)",
      }}
    >
      {/* Left: Back + project info */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={() => router.push("/dashboard")}
          aria-label="Back to dashboard"
          className="p-2 rounded-lg hover:bg-white/5 transition-colors text-white/50 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="hidden sm:block min-w-0">
          <h1 className="text-sm font-semibold text-white truncate max-w-[160px]">
            {project.name}
          </h1>
          <p className="text-[10px] text-white/35">{project.framework}</p>
        </div>
        <div className="h-5 w-px bg-white/10 mx-1 hidden md:block" />
      </div>

      {/* Center: Prompt input */}
      <div className="flex-1 max-w-2xl mx-4 relative">
        <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
          <Sparkles
            className="w-4 h-4 animate-pulse"
            style={{ color: "#00C896" }}
          />
        </div>
        <input
          type="text"
          placeholder="Describe what you want to build..."
          className="w-full rounded-xl py-2 pl-10 pr-4 text-sm text-white/80 placeholder:text-white/25 focus:outline-none transition-all disabled:opacity-50"
          style={{
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(0,200,150,0.2)",
          }}
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          disabled={isGenerating}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !isGenerating && prompt.trim()) {
              onGenerate();
            }
          }}
        />
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={onGenerate}
          disabled={isGenerating || !prompt.trim()}
          className="btn-aurora-primary relative overflow-hidden px-4 py-1.5 rounded-lg text-white text-xs font-bold transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span className="relative z-10 flex items-center gap-2">
            {isGenerating ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" /> Generating
              </>
            ) : hasFiles ? (
              <>
                <RotateCcw className="w-3 h-3" /> Regenerate
              </>
            ) : (
              <>
                <Rocket className="w-3 h-3" /> Generate
              </>
            )}
          </span>
        </button>

        {hasFiles && (
          <>
            <button
              onClick={onDownloadZip}
              title="Download as ZIP"
              className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-colors"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={onDeploy}
              title="Deploy"
              className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-colors"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </>
        )}

        <div className="relative">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-colors"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {showSettings && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowSettings(false)}
              />
              <div
                className="absolute right-0 mt-2 w-48 rounded-xl overflow-hidden z-50"
                style={{
                  background: "#06180f",
                  border: "1px solid rgba(255,255,255,0.1)",
                  boxShadow: "0 20px 60px rgba(0,0,0,0.6)",
                }}
              >
                <button
                  onClick={() => {
                    setShowSettings(false);
                    router.push("/dashboard");
                  }}
                  className="w-full flex items-center gap-2 px-4 py-3 text-xs text-left hover:bg-white/5 transition-colors text-white/60"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
                </button>
                <button
                  onClick={() => {
                    setShowSettings(false);
                    onDownloadZip();
                  }}
                  disabled={!hasFiles}
                  className="w-full flex items-center gap-2 px-4 py-3 text-xs text-left hover:bg-white/5 transition-colors text-white/60 disabled:opacity-30"
                >
                  <Download className="w-3.5 h-3.5" /> Download ZIP
                </button>
                <button
                  onClick={() => {
                    setShowSettings(false);
                    onDeploy();
                  }}
                  disabled={!hasFiles}
                  className="w-full flex items-center gap-2 px-4 py-3 text-xs text-left hover:bg-white/5 transition-colors text-white/60 disabled:opacity-30"
                >
                  <Rocket className="w-3.5 h-3.5" /> Deploy Project
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
