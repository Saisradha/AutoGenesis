"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Sparkles, Loader2, Rocket, Download,
  RotateCcw, Share2, MoreHorizontal, Maximize2, Minimize2,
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
      className="h-10 border-b border-[#2d2d2d] flex items-center justify-between px-3 z-30 shrink-0 select-none text-[#cccccc]"
      style={{
        background: "#1e1e1e",
      }}
    >
      {/* Left: Breadcrumbs / Path */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={() => router.push("/dashboard")}
          aria-label="Back to dashboard"
          className="p-1 rounded hover:bg-white/5 transition-colors text-white/50 hover:text-white shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
        <div className="flex items-center gap-1.5 text-xs text-white/40 min-w-0">
          <span className="text-white/70 hover:text-white truncate cursor-pointer transition-colors font-medium">
            {project.name.toLowerCase().replace(/\s+/g, "-")}
          </span>
          <span>&gt;</span>
          <span className="truncate">workspace</span>
        </div>
      </div>

      {/* Center: AI Generation Bar */}
      <div className="flex-1 max-w-xl mx-4 relative flex items-center">
        <div className="absolute left-3 flex items-center pointer-events-none z-10">
          <Sparkles
            className="w-3.5 h-3.5 animate-pulse"
            style={{ color: "#00C896" }}
          />
        </div>
        <input
          type="text"
          placeholder="Describe what you want to build or modify in the workspace..."
          className="w-full rounded-md py-1 pl-9 pr-20 text-xs text-white/80 placeholder:text-white/20 focus:outline-none transition-all disabled:opacity-50"
          style={{
            background: "#252526",
            border: "1px solid #3c3c3c",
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
        <div className="absolute right-2 flex items-center gap-1.5">
          <button
            onClick={onGenerate}
            disabled={isGenerating || !prompt.trim()}
            className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#00c896] hover:bg-[#00e0a7] text-black transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {isGenerating ? (
              <span className="flex items-center gap-1">
                <Loader2 className="w-2.5 h-2.5 animate-spin" /> Generating...
              </span>
            ) : hasFiles ? (
              "Regenerate"
            ) : (
              "Generate"
            )}
          </button>
        </div>
      </div>

      {/* Right: Window Controls / Actions */}
      <div className="flex items-center gap-1.5">
        {hasFiles && (
          <>
            <button
              onClick={onDownloadZip}
              title="Download Project ZIP"
              className="p-1.5 rounded hover:bg-white/5 text-white/40 hover:text-white transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onDeploy}
              title="Deploy Site"
              className="p-1.5 rounded hover:bg-white/5 text-white/40 hover:text-white transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        <div className="relative">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="p-1.5 rounded hover:bg-white/5 text-white/40 hover:text-white transition-colors cursor-pointer"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
          {showSettings && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowSettings(false)}
              />
              <div
                className="absolute right-0 mt-1 w-44 rounded overflow-hidden z-50 text-xs"
                style={{
                  background: "#252526",
                  border: "1px solid #3c3c3c",
                  boxShadow: "0 10px 25px rgba(0,0,0,0.5)",
                }}
              >
                <button
                  onClick={() => {
                    setShowSettings(false);
                    router.push("/dashboard");
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-white/5 text-white/60 hover:text-white transition-colors cursor-pointer"
                >
                  Close Workspace
                </button>
                <button
                  onClick={() => {
                    setShowSettings(false);
                    onDownloadZip();
                  }}
                  disabled={!hasFiles}
                  className="w-full px-3 py-2 text-left hover:bg-white/5 text-white/60 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                  Download ZIP
                </button>
                <button
                  onClick={() => {
                    setShowSettings(false);
                    onDeploy();
                  }}
                  disabled={!hasFiles}
                  className="w-full px-3 py-2 text-left hover:bg-white/5 text-white/60 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                  Deploy
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
