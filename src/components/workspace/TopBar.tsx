"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Sparkles,
  Loader2,
  Download,
  GitBranch,
  Play,
  Bell,
  Settings,
  User,
  Rocket,
  Bot,
  Check,
  Terminal,
  RotateCcw,
} from "lucide-react";
import type { Project } from "@/types/project";

interface TopBarProps {
  project: Project;
  branch?: string;
  prompt: string;
  onPromptChange: (value: string) => void;
  onGenerate: () => void;
  onRetry?: () => void;
  onDownloadZip: () => void;
  onDeploy: () => void;
  isGenerating: boolean;
  hasFiles: boolean;
  saveStatus?: "saved" | "saving" | "unsaved";
  isChatSending?: boolean;
  onRun?: () => void;
  onToggleTerminal?: () => void;
  isTerminalOpen?: boolean;
  onOpenGitDiff?: () => void;
  onOpenFeedback?: () => void;
  onOpenObservability?: () => void;
  onOpenBilling?: () => void;
  onOpenTeam?: () => void;
  onOpenAdmin?: () => void;
}

export default function TopBar({
  project, branch,
  prompt,
  onPromptChange,
  onGenerate,
  onRetry,
  onDownloadZip,
  onDeploy,
  isGenerating,
  hasFiles,
  saveStatus = "saved",
  isChatSending = false,
  onRun,
  onToggleTerminal,
  isTerminalOpen = false,
  onOpenGitDiff,
  onOpenFeedback,
  onOpenObservability,
  onOpenBilling,
  onOpenTeam,
  onOpenAdmin,
}: TopBarProps) {
  const router = useRouter();
  const [showPromptModal, setShowPromptModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [notifications] = useState(0);

  return (
    <div
      className="h-[38px] border-b border-[#00C896]/30 flex items-center justify-between px-2.5 z-30 shrink-0 select-none bg-gradient-to-r from-[#071d13] via-[#0d3b27] to-[#071d13] shadow-[0_4px_20px_rgba(0,200,150,0.15)]"
      style={{
        color: "#E2E8F0",
      }}
    >
      {/* Left: Navigation & Project Info */}
      <div className="flex items-center gap-1.5 min-w-0 shrink-0">
        <button
          onClick={() => router.push("/dashboard")}
          aria-label="Back to dashboard"
          className="p-1.5 rounded hover:bg-white/10 transition-colors text-white/50 hover:text-white shrink-0 cursor-pointer min-h-[32px] min-w-[32px] flex items-center justify-center"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        {/* Project name */}
        <span className="text-xs font-semibold text-white/80 truncate max-w-[85px] xs:max-w-[120px] sm:max-w-[150px]">
          {project.name}
        </span>

        {/* Git branch (hidden on small mobile) */}
        <div className="hidden sm:flex items-center gap-1 text-xs text-white/40">
          <span className="text-white/20 text-xs">—</span>
          <GitBranch className="w-3 h-3" />
          <span>{branch || "…"}</span>
        </div>

        {/* Save status */}
        <div className="hidden md:flex items-center gap-1 text-xs ml-1">
          {saveStatus === "saving" && (
            <span className="text-yellow-400/70 flex items-center gap-1">
              <Loader2 className="w-2.5 h-2.5 animate-spin" />
              Saving
            </span>
          )}
          {saveStatus === "saved" && (
            <span className="text-white/30 flex items-center gap-1">
              <Check className="w-2.5 h-2.5" />
              Saved
            </span>
          )}
          {saveStatus === "unsaved" && (
            <span className="text-amber-400/70 flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              Unsaved
            </span>
          )}
        </div>
      </div>

      {/* Mobile Prompt Trigger (< 768px) */}
      <div className="flex md:hidden items-center mx-1">
        <button
          onClick={() => setShowPromptModal(true)}
          className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#142019] border border-white/15 text-xs text-white/80 hover:text-white shrink-0 min-h-[32px] touch-manipulation cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#22C55E]" />
          <span className="text-[11px] font-mono font-medium">Prompt</span>
        </button>
      </div>

      {/* Center: AI Generation & Multiline Prompt Bar (>= 768px) */}
      <div className="hidden md:block flex-1 max-w-xl mx-2 lg:mx-3 relative">
        <div className="flex items-center gap-2 bg-[#142019] border border-white/15 rounded-md py-1 px-2.5 shadow-inner">
          <Sparkles
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: isGenerating ? "#f59e0b" : "#22C55E" }}
          />
          <button
            onClick={() => setShowPromptModal(!showPromptModal)}
            className="flex-1 text-left text-xs font-mono text-white/90 truncate hover:text-white transition cursor-pointer"
            title={prompt || "Click to view/edit multiline prompt"}
          >
            {prompt.trim() ? (
              <span className="line-clamp-1">{prompt}</span>
            ) : (
              <span className="text-white/30 italic">Describe what you want to build... (Click for Multiline Prompt Viewer)</span>
            )}
          </button>

          <button
            onClick={() => setShowPromptModal(!showPromptModal)}
            className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-white/60 hover:text-white transition cursor-pointer shrink-0"
          >
            {showPromptModal ? "Close" : "Expand (4-5 lines)"}
          </button>

          <button
            onClick={onGenerate}
            disabled={isGenerating || !prompt.trim()}
            className="px-2.5 py-[3px] rounded text-[10px] font-semibold bg-[#0F5132] hover:bg-[#14663F] text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-[0_0_12px_rgba(34,197,94,0.25)] shrink-0 flex items-center gap-1"
          >
            {isGenerating ? (
              <span className="flex items-center gap-1">
                <Loader2 className="w-2.5 h-2.5 animate-spin" /> Planning...
              </span>
            ) : (
              "Plan & Build"
            )}
          </button>

          {onRetry && (
            <button
              onClick={onRetry}
              disabled={isGenerating || isChatSending}
              title="Retry last AI generation / re-send prompt"
              className="px-2.5 py-[3px] rounded text-[10px] font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-sm shrink-0 flex items-center gap-1"
            >
              <RotateCcw className="w-2.5 h-2.5 text-amber-400" />
              <span>Retry</span>
            </button>
          )}
        </div>

        {/* Floating Multiline Prompt Viewer Popover */}
        {showPromptModal && (
          <div className="absolute top-10 left-0 right-0 z-50 bg-[#0B130E] border border-[#00C896]/40 rounded-xl p-3 shadow-[0_10px_30px_rgba(0,0,0,0.8)] backdrop-blur-xl animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center justify-between text-xs text-white/70 mb-2 font-mono">
              <span className="text-[#00C896] font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Multiline Prompt Specification (4–5 Lines Visible)
              </span>
              <button
                onClick={() => setShowPromptModal(false)}
                className="text-white/40 hover:text-white text-xs px-1.5 py-0.5 rounded bg-white/5 cursor-pointer"
              >
                Done ✕
              </button>
            </div>

            <textarea
              value={prompt}
              onChange={(e) => onPromptChange(e.target.value)}
              placeholder="Type or paste your project specification here... (Preserves line breaks and formatting)"
              className="w-full h-[120px] bg-black/50 border border-white/10 rounded-lg p-2.5 text-xs font-mono text-white/90 placeholder:text-white/30 focus:outline-none focus:border-[#00C896]/50 resize-none leading-relaxed custom-scrollbar whitespace-pre-wrap break-words overflow-y-auto"
            />

            <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-white/10 text-[10px] text-white/40 font-mono">
              <span>{prompt.trim().length} characters | Line breaks preserved</span>
              <button
                onClick={() => {
                  setShowPromptModal(false);
                  onGenerate();
                }}
                disabled={isGenerating || !prompt.trim()}
                className="px-3 py-1 bg-[#00C896] hover:bg-emerald-400 text-slate-950 font-bold rounded text-xs transition cursor-pointer shadow-[0_0_12px_rgba(0,200,150,0.3)] disabled:opacity-40"
              >
                Generate PRD & Plan ➔
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Floating Multiline Prompt Viewer Popover for Mobile */}
      {showPromptModal && (
        <div className="fixed inset-x-2 top-12 z-50 md:hidden bg-[#0B130E] border border-[#00C896]/40 rounded-xl p-3 shadow-[0_10px_30px_rgba(0,0,0,0.9)] backdrop-blur-xl animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center justify-between text-xs text-white/70 mb-2 font-mono">
            <span className="text-[#00C896] font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Prompt Specification
            </span>
            <button
              onClick={() => setShowPromptModal(false)}
              className="text-white/40 hover:text-white text-xs px-2 py-1 rounded bg-white/5 cursor-pointer"
            >
              Done ✕
            </button>
          </div>

          <textarea
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            placeholder="Type or paste your project specification here..."
            className="w-full h-[110px] bg-black/50 border border-white/10 rounded-lg p-2.5 text-xs font-mono text-white/90 placeholder:text-white/30 focus:outline-none focus:border-[#00C896]/50 resize-none leading-relaxed custom-scrollbar whitespace-pre-wrap break-words overflow-y-auto"
          />

          <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-white/10 text-[10px] text-white/40 font-mono">
            <span>{prompt.trim().length} chars</span>
            <button
              onClick={() => {
                setShowPromptModal(false);
                onGenerate();
              }}
              disabled={isGenerating || !prompt.trim()}
              className="px-3 py-1.5 bg-[#00C896] hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-xs transition cursor-pointer shadow-[0_0_12px_rgba(0,200,150,0.3)] disabled:opacity-40"
            >
              Generate ➔
            </button>
          </div>
        </div>
      )}

      {/* Right: Actions */}
      <div className="flex items-center gap-1 shrink-0">
        {/* AI Status (Desktop only) */}
        <div className="hidden lg:flex items-center gap-1 px-2 py-1 rounded text-[10px] text-white/40 mr-1">
          <Bot className="w-3 h-3 text-[#00c896]" />
          <span>
            {isGenerating || isChatSending ? "Working..." : "AI Ready"}
          </span>
          <div
            className={`w-1.5 h-1.5 rounded-full ${
              isGenerating || isChatSending
                ? "bg-amber-400 animate-pulse"
                : "bg-[#00c896]"
            }`}
          />
        </div>

        {/* Terminal Toggle Button */}
        <button
          onClick={onToggleTerminal}
          title={isTerminalOpen ? "Hide Terminal Console" : "Open Terminal Console"}
          className={`px-2 py-1 sm:px-2.5 sm:py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer min-h-[32px] ${
            isTerminalOpen
              ? "bg-[#0F5132] text-[#22C55E] border border-[#22C55E]/40 shadow-[0_0_12px_rgba(34,197,94,0.2)]"
              : "bg-[#142019] text-[#CBD5E1] hover:text-white border border-white/10 hover:border-[#22C55E]/50 shadow-sm"
          }`}
        >
          <Terminal className="w-3.5 h-3.5 text-[#22C55E]" />
          <span className="hidden sm:inline">Terminal</span>
        </button>

        {/* Run / Preview button */}
        <button
          onClick={onRun}
          title="Run Project Preview"
          className="p-1.5 sm:p-2 rounded-lg bg-emerald-950/60 border border-emerald-500/30 hover:bg-emerald-900/60 text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer min-h-[32px] min-w-[32px] flex items-center justify-center shadow-sm"
        >
          <Play className="w-3.5 h-3.5 fill-emerald-400/20 text-emerald-400" />
        </button>

        {/* Deploy (hidden on mobile, in dropdown) */}
        {hasFiles && (
          <button
            onClick={onDeploy}
            title="Deploy"
            className="hidden sm:flex p-1.5 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors cursor-pointer"
          >
            <Rocket className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Download (hidden on mobile, in dropdown) */}
        {hasFiles && (
          <button
            onClick={onDownloadZip}
            title="Download ZIP"
            className="hidden sm:flex p-1.5 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Notifications */}
        <button className="p-1.5 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors cursor-pointer relative">
          <Bell className="w-3.5 h-3.5" />
          {notifications > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#007acc] text-[8px] flex items-center justify-center text-white font-bold">
              {notifications}
            </span>
          )}
        </button>

        {/* Settings dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="p-1.5 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          {showSettings && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowSettings(false)}
              />
              <div
                className="absolute right-0 mt-1 w-48 rounded-md overflow-hidden z-50 text-xs py-1"
                style={{
                  background: "#252526",
                  border: "1px solid #454545",
                  boxShadow: "0 10px 25px rgba(0,0,0,0.5)",
                }}
              >
                <button
                  onClick={() => {
                    setShowSettings(false);
                    router.push("/dashboard");
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#04395e] text-white/70 hover:text-white transition-colors cursor-pointer"
                >
                  Close Workspace
                </button>
                <button
                  onClick={() => {
                    setShowSettings(false);
                    onDownloadZip();
                  }}
                  disabled={!hasFiles}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#04395e] text-white/70 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                  Download ZIP
                </button>
                <button
                  onClick={() => {
                    setShowSettings(false);
                    onDeploy();
                  }}
                  disabled={!hasFiles}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#04395e] text-white/70 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                  Deploy
                </button>
                <div className="border-t border-white/10 my-1" />
                {onOpenGitDiff && (
                  <button
                    onClick={() => { setShowSettings(false); onOpenGitDiff(); }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#04395e] text-indigo-300 hover:text-white transition-colors cursor-pointer"
                  >
                    Enterprise Git & Diff
                  </button>
                )}
                {onOpenObservability && (
                  <button
                    onClick={() => { setShowSettings(false); onOpenObservability(); }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#04395e] text-cyan-300 hover:text-white transition-colors cursor-pointer"
                  >
                    Observability & Telemetry
                  </button>
                )}
                {onOpenBilling && (
                  <button
                    onClick={() => { setShowSettings(false); onOpenBilling(); }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#04395e] text-emerald-300 hover:text-white transition-colors cursor-pointer"
                  >
                    Billing & Subscription
                  </button>
                )}
                {onOpenTeam && (
                  <button
                    onClick={() => { setShowSettings(false); onOpenTeam(); }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#04395e] text-indigo-300 hover:text-white transition-colors cursor-pointer"
                  >
                    Team & RBAC
                  </button>
                )}
                {onOpenFeedback && (
                  <button
                    onClick={() => { setShowSettings(false); onOpenFeedback(); }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#04395e] text-amber-300 hover:text-white transition-colors cursor-pointer"
                  >
                    Beta Feedback
                  </button>
                )}
                {onOpenAdmin && (
                  <button
                    onClick={() => { setShowSettings(false); onOpenAdmin(); }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#04395e] text-purple-300 hover:text-white transition-colors cursor-pointer"
                  >
                    Beta Admin Control
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* User Avatar */}
        <button className="ml-1 w-6 h-6 rounded-full bg-[#00c896]/20 border border-[#00c896]/30 flex items-center justify-center text-[#00c896] hover:bg-[#00c896]/30 transition-colors cursor-pointer">
          <User className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
