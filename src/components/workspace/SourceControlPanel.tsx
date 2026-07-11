"use client";

import {
  GitBranch,
  GitCommit,
  RotateCcw,
  Plus,
  Minus,
  CheckCircle2,
  Clock,
  FileCode,
} from "lucide-react";
import type { ProjectFile } from "@/types/file";

interface SourceControlPanelProps {
  files: ProjectFile[];
  projectName: string;
}

export default function SourceControlPanel({
  files,
  projectName,
}: SourceControlPanelProps) {
  const modifiedFiles = files.slice(0, Math.min(files.length, 8));

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2 border-b border-white/5 flex items-center justify-between">
        <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">
          Source Control
        </span>
        <div className="flex gap-1">
          <button
            className="p-1 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors cursor-pointer"
            title="Refresh"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            className="p-1 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors cursor-pointer"
            title="Commit"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Commit message */}
      <div className="px-3 py-2 border-b border-white/5">
        <input
          placeholder="Message (Ctrl+Enter to commit)"
          className="w-full text-xs px-2.5 py-1.5 rounded bg-[#3c3c3c] border border-white/10 text-white placeholder:text-white/25 focus:outline-none focus:border-[#007acc]"
        />
      </div>

      {/* Branch Info */}
      <div className="px-3 py-2 border-b border-white/5">
        <div className="flex items-center gap-2 text-xs">
          <GitBranch className="w-3.5 h-3.5 text-[#00c896]" />
          <span className="text-white/70 font-medium">main</span>
          <span className="text-white/30 text-[10px]">• synced</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {/* Changes section */}
        <div className="py-1">
          <div className="px-3 py-1.5 flex items-center justify-between text-xs text-white/50 hover:bg-white/5 cursor-pointer">
            <span className="font-medium">Changes</span>
            <span className="text-[10px] bg-white/10 px-1.5 rounded">
              {modifiedFiles.length}
            </span>
          </div>

          {modifiedFiles.map((file) => {
            const fileName = file.path.split("/").pop() || file.path;
            const dirPath = file.path.includes("/")
              ? file.path.slice(0, file.path.lastIndexOf("/"))
              : "";

            return (
              <div
                key={file.id}
                className="flex items-center gap-2 px-3 pl-6 py-1 text-xs text-white/60 hover:bg-white/5 cursor-pointer group"
              >
                <FileCode className="w-3.5 h-3.5 shrink-0 text-white/30" />
                <span className="truncate flex-1">
                  <span className="text-white/80">{fileName}</span>
                  {dirPath && (
                    <span className="text-white/25 ml-1.5">{dirPath}</span>
                  )}
                </span>
                <span className="text-[10px] font-bold text-green-400 shrink-0">
                  M
                </span>
                <div className="hidden group-hover:flex gap-0.5">
                  <button className="p-0.5 hover:bg-white/10 rounded cursor-pointer" title="Stage">
                    <Plus className="w-3 h-3 text-white/40" />
                  </button>
                  <button className="p-0.5 hover:bg-white/10 rounded cursor-pointer" title="Discard">
                    <RotateCcw className="w-3 h-3 text-white/40" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Recent commits */}
        <div className="border-t border-white/5 py-1">
          <div className="px-3 py-1.5 text-xs text-white/50 font-medium">
            Recent Commits
          </div>

          {[
            { hash: "802eeb0", msg: "feat: add framework selector", time: "2h ago" },
            { hash: "bba73d7", msg: "feat: smart project generation", time: "4h ago" },
            { hash: "d39153e", msg: "fix: route API calls through proxy", time: "1d ago" },
          ].map((commit) => (
            <div
              key={commit.hash}
              className="flex items-center gap-2 px-3 pl-6 py-1.5 text-xs hover:bg-white/5 cursor-pointer"
            >
              <GitCommit className="w-3.5 h-3.5 text-[#00c896] shrink-0" />
              <div className="flex-1 truncate">
                <span className="text-white/70 font-mono text-[10px]">
                  {commit.hash}
                </span>
                <span className="text-white/50 ml-1.5">{commit.msg}</span>
              </div>
              <span className="text-white/25 text-[10px] shrink-0 flex items-center gap-1">
                <Clock className="w-2.5 h-2.5" />
                {commit.time}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
