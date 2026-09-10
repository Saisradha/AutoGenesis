"use client";

import { useState } from "react";
import {
  GitBranch,
  GitCommit,
  RotateCcw,
  CheckCircle2,
  Clock,
  FileCode,
  Globe,
  Loader2,
  Check,
  AlertTriangle,
} from "lucide-react";
import type { GitStatus } from "@/lib/git";

interface SourceControlPanelProps {
  projectName: string;
  gitStatus: GitStatus | null;
  remoteUrl: string;
  onRemoteUrlChange: (url: string) => void;
  onCommitAndPush: (message: string) => void;
  isSyncing: boolean;
  onRefresh: () => void;
}

export default function SourceControlPanel({
  projectName,
  gitStatus,
  remoteUrl,
  onRemoteUrlChange,
  onCommitAndPush,
  isSyncing,
  onRefresh,
}: SourceControlPanelProps) {
  const [commitMessage, setCommitMessage] = useState("");

  const handleCommitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSyncing) return;
    onCommitAndPush(commitMessage.trim());
    setCommitMessage("");
  };

  const pendingChanges = gitStatus?.pendingChanges || [];
  const lastCommit = gitStatus?.lastCommit;

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#050F0A]/90 backdrop-blur-md text-[#CBD5E1]">
      {/* Header */}
      <div className="px-3 py-2 border-b border-white/10 bg-[#0B1712] flex items-center justify-between">
        <span className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest flex items-center gap-1.5">
          <GitBranch className="w-3.5 h-3.5 text-[#22C55E]" /> {projectName ? `${projectName} • Git` : "Source Control"}
        </span>
        <div className="flex gap-1">
          <button
            onClick={onRefresh}
            disabled={isSyncing}
            className="p-1 rounded hover:bg-white/10 text-[#94A3B8] hover:text-white transition-colors cursor-pointer disabled:opacity-30"
            title="Refresh Git Status"
          >
            {isSyncing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#22C55E]" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* GitHub Repository Connection */}
      <div className="px-3 py-2 border-b border-white/10 space-y-2 bg-[#0B1712]/50">
        <div className="flex items-center gap-1.5 text-[10px] text-[#94A3B8] font-bold uppercase tracking-wider">
          <Globe className="w-3.5 h-3.5 text-[#22C55E]" />
          <span>GitHub Remote (Origin)</span>
        </div>
        <input
          value={remoteUrl}
          onChange={(e) => onRemoteUrlChange(e.target.value)}
          placeholder="https://github.com/user/repo.git"
          className="w-full text-xs px-2.5 py-1.5 rounded-lg bg-[#142019] border border-white/10 text-white placeholder:text-white/30 focus:outline-none focus:border-[#0F5132]"
        />
      </div>

      {/* Commit Input Form */}
      <form onSubmit={handleCommitSubmit} className="px-3 py-2.5 border-b border-white/10 space-y-2 bg-[#0B1712]/30">
        <input
          value={commitMessage}
          onChange={(e) => setCommitMessage(e.target.value)}
          placeholder="Message (Ctrl+Enter to Commit & Push)"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              handleCommitSubmit(e);
            }
          }}
          className="w-full text-xs px-2.5 py-1.5 rounded-lg bg-[#142019] border border-white/10 text-white placeholder:text-white/30 focus:outline-none focus:border-[#0F5132]"
        />
        <button
          type="submit"
          disabled={isSyncing || (!commitMessage.trim() && pendingChanges.length === 0)}
          className="w-full py-2 rounded-xl bg-gradient-to-r from-[#0F5132] to-[#14663F] hover:from-[#14663F] hover:to-[#22C55E] text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed shadow-[0_0_15px_rgba(34,197,94,0.25)]"
        >
          {isSyncing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Syncing...
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" /> Commit & Push
            </>
          )}
        </button>
      </form>

      {/* Branch Info */}
      <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between text-xs bg-[#0B1712]/60">
        <div className="flex items-center gap-2">
          <GitBranch className="w-3.5 h-3.5 text-[#22C55E]" />
          <span className="text-white font-semibold">
            {gitStatus?.branch || "main"}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {gitStatus?.connected ? (
            <span className="text-[10px] text-[#22C55E] font-bold flex items-center gap-1">
              <Check className="w-3 h-3" /> Connected
            </span>
          ) : (
            <span className="text-[10px] text-[#94A3B8] font-semibold">
              Local Only
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {/* Changes section */}
        <div className="py-1">
          <div className="px-3 py-1.5 flex items-center justify-between text-xs text-white/50">
            <span className="font-semibold">Changes</span>
            <span className="text-[10px] bg-white/10 px-1.5 py-0.5 rounded-full font-bold">
              {pendingChanges.length}
            </span>
          </div>

          {pendingChanges.length === 0 ? (
            <div className="px-6 py-4 text-center text-xs text-white/20 italic">
              No unstaged changes in repository
            </div>
          ) : (
            pendingChanges.map((change, idx) => {
              const fileName = change.path.split("/").pop() || change.path;
              const dirPath = change.path.includes("/")
                ? change.path.slice(0, change.path.lastIndexOf("/"))
                : "";

              // Map git porcelain statuses to colors/labels
              let badgeColor = "text-green-400";
              let badgeText = "A";
              if (change.status === "M") {
                badgeColor = "text-amber-400";
                badgeText = "M";
              } else if (change.status === "D") {
                badgeColor = "text-red-400";
                badgeText = "D";
              } else if (change.status === "??") {
                badgeColor = "text-green-400";
                badgeText = "U";
              }

              return (
                <div
                  key={idx}
                  className="flex items-center gap-2 px-3 pl-6 py-1 text-xs hover:bg-white/[0.03] cursor-pointer group"
                >
                  <FileCode className="w-3.5 h-3.5 shrink-0 text-white/30" />
                  <span className="truncate flex-1">
                    <span className="text-white/80">{fileName}</span>
                    {dirPath && (
                      <span className="text-white/20 ml-1.5 text-[10px]">
                        {dirPath}
                      </span>
                    )}
                  </span>
                  <span className={`text-[10px] font-bold ${badgeColor} shrink-0 w-4 text-center`}>
                    {badgeText}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Last Commit details */}
        {lastCommit && (
          <div className="border-t border-white/5 py-2">
            <div className="px-3 py-1.5 text-[10px] font-bold text-white/40 uppercase tracking-widest">
              Last Commit
            </div>
            <div className="px-3 py-2 bg-white/[0.01] border border-white/5 rounded-md mx-3 space-y-1">
              <div className="flex items-center gap-1.5 text-xs">
                <GitCommit className="w-3.5 h-3.5 text-[#00c896]" />
                <span className="text-[#00c896] font-mono font-semibold">
                  {lastCommit.hash}
                </span>
                <span className="text-white/70 truncate flex-1 font-medium">
                  {lastCommit.message}
                </span>
              </div>
              <div className="flex items-center gap-1 text-[10px] text-white/30 pl-5">
                <Clock className="w-2.5 h-2.5" />
                <span>{lastCommit.time}</span>
              </div>
            </div>
          </div>
        )}

        {/* Sync / Error warnings */}
        {gitStatus?.error && (
          <div className="mx-3 mt-2 p-2.5 rounded bg-red-500/5 border border-red-500/10 text-red-400 text-[11px] leading-relaxed flex gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <div className="break-all">{gitStatus.error}</div>
          </div>
        )}
      </div>
    </div>
  );
}
