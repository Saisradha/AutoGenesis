"use client";

import { Layers, Sparkles, BookOpen, Clock, Activity, Zap } from "lucide-react";
import type { BuildHistoryItem } from "@/lib/projects";
import { timeAgo } from "@/lib/timeAgo";

interface SidebarActivityProps {
  buildHistory: BuildHistoryItem[];
  onSelectTemplate: (templateId: string, name: string, framework: string, prompt: string) => void;
  onOpenWorkspace: (id: string) => void;
}

const TEMPLATES = [
  {
    id: "nextjs-blog",
    name: "▲ Next.js Blog",
    framework: "Next.js",
    desc: "Next.js App Router blog with markdown support, MDX parsing, and metadata SEO configurations.",
    prompt: "Create a modern Next.js blog with MDX page rendering, category filter tabs, global searching, and light/dark theme toggles.",
    color: "from-[#0F5132]/80 via-[#142019]/90 to-[#0B1712]",
    badgeColor: "text-[#22C55E] bg-[#0F5132]/40 border-[#22C55E]/40",
  },
  {
    id: "react-portfolio",
    name: "⚛️ React Portfolio",
    framework: "React",
    desc: "Single page developer portfolio with interactive workspace preview sections, and custom contact forms.",
    prompt: "Build an interactive developer portfolio website with dynamic page scroll animations, showcase cards, contact forms, and client reviews.",
    color: "from-purple-900/60 via-[#142019]/90 to-[#0B1712]",
    badgeColor: "text-purple-400 bg-purple-900/40 border-purple-500/40",
  },
  {
    id: "python-fastapi",
    name: "🐍 Python API",
    framework: "auto",
    desc: "Robust Python FastAPI microservice template with database setup and automatic swagger logs.",
    prompt: "Generate a Python FastAPI backend service with SQLite integration, secure authentication JWT, dynamic routers, and fully typed request schemas.",
    color: "from-teal-900/60 via-[#142019]/90 to-[#0B1712]",
    badgeColor: "text-cyan-400 bg-teal-900/40 border-cyan-500/40",
  },
];

export default function SidebarActivity({
  buildHistory,
  onSelectTemplate,
  onOpenWorkspace,
}: SidebarActivityProps) {
  return (
    <div className="flex flex-col gap-8 h-full">
      {/* Templates Section */}
      <div className="space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-widest flex items-center gap-2 text-[#94A3B8]">
          <Layers className="w-3.5 h-3.5 text-[#22C55E]" />
          <span>Starter Templates</span>
        </h2>

        <div className="flex flex-col gap-3">
          {TEMPLATES.map((t) => (
            <div
              key={t.id}
              onClick={() => onSelectTemplate(t.id, `my-${t.id}`, t.framework, t.prompt)}
              className={`p-4 rounded-xl bg-gradient-to-br ${t.color} border border-white/10 hover:border-[#22C55E]/60 transition-all duration-300 cursor-pointer group relative overflow-hidden shadow-lg`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <h3 className="text-xs font-bold text-white group-hover:text-[#22C55E] transition-colors">
                  {t.name}
                </h3>
                <span className={`text-[9px] font-bold uppercase ${t.badgeColor} px-2 py-0.5 rounded border tracking-wide opacity-0 group-hover:opacity-100 transition-all`}>
                  Use
                </span>
              </div>
              <p className="text-[10px] text-[#94A3B8] leading-relaxed">
                {t.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Activity Feed Section */}
      <div className="space-y-4">
        <h2 className="text-white text-xs font-bold uppercase tracking-widest flex items-center gap-2 text-white/50">
          <Activity className="w-3.5 h-3.5 text-purple-400" />
          <span>Recent activity</span>
        </h2>

        <div className="space-y-3.5">
          {buildHistory.length === 0 ? (
            <div className="p-4 rounded-xl bg-white/[0.01] border border-white/[0.03] text-center text-[10px] text-white/20">
              No recent compile logs found. Create your first workspace.
            </div>
          ) : (
            buildHistory.map((item) => (
              <div
                key={item.id}
                onClick={() => onOpenWorkspace(item.project_id)}
                className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-white/[0.02] cursor-pointer group transition-colors border border-transparent hover:border-white/[0.04]"
              >
                <div className="mt-1 flex items-center justify-center shrink-0">
                  {item.status === "completed" ? (
                    <Zap className="w-3.5 h-3.5 text-[#00C896] animate-pulse" />
                  ) : item.status === "failed" ? (
                    <Zap className="w-3.5 h-3.5 text-red-400" />
                  ) : (
                    <Zap className="w-3.5 h-3.5 text-purple-400" />
                  )}
                </div>
                <div className="min-w-0 space-y-0.5">
                  <h4 className="text-[11px] font-semibold text-white/80 group-hover:text-white transition-colors truncate capitalize">
                    Workspace {item.event} {item.status}
                  </h4>
                  <p className="text-[10px] text-white/35 truncate">
                    Project: {item.projects?.name || "Unknown"}
                  </p>
                  <span className="text-[9px] text-white/20 block font-medium">
                    {timeAgo(item.created_at)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
