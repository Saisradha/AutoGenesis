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
    color: "from-zinc-700 to-zinc-900",
  },
  {
    id: "react-portfolio",
    name: "⚛️ React Portfolio",
    framework: "React",
    desc: "Single page developer portfolio with interactive workspace preview sections, and custom contact forms.",
    prompt: "Build an interactive developer portfolio website with dynamic page scroll animations, showcase cards, contact forms, and client reviews.",
    color: "from-blue-900/30 to-[#7C4DFF]/15",
  },
  {
    id: "python-fastapi",
    name: "🐍 Python API",
    framework: "auto",
    desc: "Robust Python FastAPI microservice template with database setup and automatic swagger logs.",
    prompt: "Generate a Python FastAPI backend service with SQLite integration, secure authentication JWT, dynamic routers, and fully typed request schemas.",
    color: "from-teal-900/20 to-emerald-900/10",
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
        <h2 className="text-white text-xs font-bold uppercase tracking-widest flex items-center gap-2 text-white/50">
          <Layers className="w-3.5 h-3.5 text-[#00C896]" />
          <span>Starter Templates</span>
        </h2>

        <div className="flex flex-col gap-3">
          {TEMPLATES.map((t) => (
            <div
              key={t.id}
              onClick={() => onSelectTemplate(t.id, `my-${t.id}`, t.framework, t.prompt)}
              className={`p-4 rounded-xl bg-gradient-to-br ${t.color} border border-white/[0.04] hover:border-white/[0.12] transition-all cursor-pointer group relative overflow-hidden`}
              style={{
                boxShadow: "0 4px 15px rgba(0,0,0,0.1)",
              }}
            >
              <div className="absolute inset-0 bg-white/[0.01] opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
              <div className="flex items-center justify-between mb-1.5">
                <h3 className="text-xs font-bold text-white group-hover:text-[#00C896] transition-colors">
                  {t.name}
                </h3>
                <span className="text-[9px] font-bold uppercase text-[#00C896] bg-[#00C896]/10 px-2 py-0.5 rounded border border-[#00C896]/25 tracking-wide opacity-0 group-hover:opacity-100 transition-all">
                  Use
                </span>
              </div>
              <p className="text-[10px] text-white/45 leading-relaxed">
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
