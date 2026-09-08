"use client";

import {
  GitBranch,
  AlertTriangle,
  AlertCircle,
  Wifi,
  WifiOff,
  Sparkles,
  Save,
  Bell,
  Check,
} from "lucide-react";
import type { GitStatus } from "@/lib/git";

interface StatusBarProps {
  language: string;
  cursorLine: number;
  cursorColumn: number;
  encoding: string;
  gitBranch: string;
  isOnline: boolean;
  aiReady: boolean;
  aiStatus?: "ready" | "busy" | "offline";
  autoSaveEnabled: boolean;
  errorCount: number;
  warningCount: number;
  projectId: string;
  saveStatus: "saved" | "saving" | "unsaved";
  gitStatus?: GitStatus | null;
}

export default function StatusBar({
  language,
  cursorLine,
  cursorColumn,
  encoding,
  gitBranch,
  isOnline,
  aiReady,
  aiStatus,
  autoSaveEnabled,
  errorCount,
  warningCount,
  projectId,
  saveStatus,
  gitStatus,
}: StatusBarProps) {
  const currentBranch = gitStatus?.branch || gitBranch || "main";
  const changesCount = gitStatus?.pendingChanges?.length || 0;

  const currentAiStatus = aiStatus || (aiReady ? "ready" : "offline");

  return (
    <div
      className="h-[22px] flex items-center justify-between px-2.5 text-[11px] select-none shrink-0 border-t z-30 backdrop-blur-md"
      style={{
        backgroundColor: "rgba(11, 23, 18, 0.80)",
        borderColor: "rgba(255, 255, 255, 0.10)",
        color: "#CBD5E1",
      }}
    >
      {/* Left section */}
      <div className="flex items-center gap-3">
        {/* Git Branch & Changes */}
        <button className="flex items-center gap-1 hover:bg-white/10 px-1.5 py-0.5 rounded transition-colors cursor-pointer">
          <GitBranch className="w-3 h-3" />
          <span>{currentBranch}</span>
          {changesCount > 0 && (
            <span className="ml-1 bg-yellow-400 text-black px-1 rounded-full text-[9px] font-bold">
              {changesCount}
            </span>
          )}
        </button>

        {/* Errors & Warnings */}
        <button className="flex items-center gap-2 hover:bg-white/10 px-1.5 py-0.5 rounded transition-colors cursor-pointer">
          <span className="flex items-center gap-0.5">
            <AlertCircle className="w-3 h-3" />
            {errorCount}
          </span>
          <span className="flex items-center gap-0.5">
            <AlertTriangle className="w-3 h-3" />
            {warningCount}
          </span>
        </button>

        {/* Save Status */}
        <div className="flex items-center gap-1">
          {saveStatus === "saving" && (
            <>
              <Save className="w-3 h-3 animate-pulse" />
              <span className="opacity-80">Saving...</span>
            </>
          )}
          {saveStatus === "unsaved" && (
            <>
              <div className="w-1.5 h-1.5 rounded-full bg-yellow-300" />
              <span className="opacity-80">Unsaved</span>
            </>
          )}
          {saveStatus === "saved" && autoSaveEnabled && (
            <>
              <Save className="w-3 h-3 opacity-70" />
              <span className="opacity-70">Auto Save</span>
            </>
          )}
        </div>
      </div>

      {/* Right section */}
      <div className="flex items-center gap-3">
        {/* Cursor Position */}
        <button className="hover:bg-white/10 px-1.5 py-0.5 rounded transition-colors cursor-pointer">
          Ln {cursorLine}, Col {cursorColumn}
        </button>

        {/* Encoding */}
        <button className="hover:bg-white/10 px-1.5 py-0.5 rounded transition-colors cursor-pointer">
          {encoding}
        </button>

        {/* Language */}
        <button className="hover:bg-white/10 px-1.5 py-0.5 rounded transition-colors cursor-pointer capitalize">
          {language}
        </button>

        {/* Connection */}
        <div className="flex items-center gap-1">
          {isOnline ? (
            <Wifi className="w-3 h-3 opacity-80" />
          ) : (
            <WifiOff className="w-3 h-3 text-yellow-300" />
          )}
        </div>

        {/* AI Status Indicator */}
        <div className="flex items-center gap-1.5">
          <Sparkles className={`w-3 h-3 ${currentAiStatus === "busy" ? "text-amber-400 animate-spin" : currentAiStatus === "ready" ? "text-emerald-400" : "text-rose-400"}`} />
          <span className={currentAiStatus === "ready" ? "opacity-90 font-medium text-emerald-300" : currentAiStatus === "busy" ? "text-amber-300 font-medium opacity-90" : "opacity-60 text-rose-300"}>
            {currentAiStatus === "ready" ? "AI Ready" : currentAiStatus === "busy" ? "AI Generating..." : "AI Offline"}
          </span>
          <div
            className={`w-1.5 h-1.5 rounded-full ${
              currentAiStatus === "ready"
                ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                : currentAiStatus === "busy"
                ? "bg-amber-400 animate-pulse shadow-[0_0_8px_rgba(251,191,36,0.8)]"
                : "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]"
            }`}
          />
        </div>

        {/* Notifications */}
        <button className="hover:bg-white/10 px-1.5 py-0.5 rounded transition-colors cursor-pointer">
          <Bell className="w-3 h-3" />
        </button>

        {/* Project ID */}
        <span className="opacity-50 font-mono text-[10px]">
          {projectId.slice(0, 8)}
        </span>
      </div>
    </div>
  );
}
