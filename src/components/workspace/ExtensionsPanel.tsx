"use client";

import { useState } from "react";
import {
  Search,
  Sparkles,
  Zap,
  Shield,
  Palette,
  ToggleLeft,
  ToggleRight,
  Star,
  Download,
  Bot,
} from "lucide-react";

interface Extension {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  enabled: boolean;
  author: string;
  category: string;
}

const defaultExtensions: Extension[] = [
  {
    id: "ai-copilot",
    name: "AutoGenesis AI Copilot",
    description: "AI-powered code completion, generation, and refactoring",
    icon: <Bot className="w-5 h-5 text-[#00c896]" />,
    enabled: true,
    author: "AutoGenesis",
    category: "AI",
  },
  {
    id: "ai-debugger",
    name: "Smart Debugger",
    description: "AI-assisted bug detection and auto-fix suggestions",
    icon: <Zap className="w-5 h-5 text-amber-400" />,
    enabled: true,
    author: "AutoGenesis",
    category: "AI",
  },
  {
    id: "code-security",
    name: "Security Scanner",
    description: "Real-time vulnerability scanning and secure coding patterns",
    icon: <Shield className="w-5 h-5 text-blue-400" />,
    enabled: true,
    author: "AutoGenesis",
    category: "Security",
  },
  {
    id: "theme-pack",
    name: "Aurora Theme Pack",
    description: "Premium dark themes with aurora-inspired color palettes",
    icon: <Palette className="w-5 h-5 text-purple-400" />,
    enabled: true,
    author: "AutoGenesis",
    category: "Themes",
  },
  {
    id: "ai-optimizer",
    name: "Performance Optimizer",
    description: "AI-driven code optimization and bundle size analysis",
    icon: <Sparkles className="w-5 h-5 text-pink-400" />,
    enabled: false,
    author: "AutoGenesis",
    category: "AI",
  },
];

export default function ExtensionsPanel() {
  const [extensions, setExtensions] = useState(defaultExtensions);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredExtensions = extensions.filter(
    (ext) =>
      ext.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ext.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleExtension = (id: string) => {
    setExtensions((prev) =>
      prev.map((ext) =>
        ext.id === id ? { ...ext, enabled: !ext.enabled } : ext
      )
    );
  };

  const enabledCount = extensions.filter((e) => e.enabled).length;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2 border-b border-white/5 flex items-center justify-between">
        <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">
          Extensions
        </span>
        <span className="text-[10px] text-white/30">
          {enabledCount} enabled
        </span>
      </div>

      {/* Search */}
      <div className="px-3 py-2 border-b border-white/5">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Extensions"
            className="w-full text-xs pl-8 pr-3 py-1.5 rounded bg-[#3c3c3c] border border-white/10 text-white placeholder:text-white/25 focus:outline-none focus:border-[#007acc]"
          />
        </div>
      </div>

      {/* Extension List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {filteredExtensions.map((ext) => (
          <div
            key={ext.id}
            className="flex items-start gap-2.5 px-3 py-2.5 border-b border-white/[0.03] hover:bg-white/[0.02] cursor-pointer transition-colors"
          >
            {/* Icon */}
            <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
              {ext.icon}
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-white/90 truncate">
                  {ext.name}
                </span>
                {ext.enabled && (
                  <Star className="w-2.5 h-2.5 text-amber-400 shrink-0 fill-amber-400" />
                )}
              </div>
              <p className="text-[10px] text-white/40 mt-0.5 line-clamp-2">
                {ext.description}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[9px] text-white/25">{ext.author}</span>
                <span className="text-[9px] text-white/15">•</span>
                <span className="text-[9px] text-white/25">{ext.category}</span>
              </div>
            </div>

            {/* Toggle */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleExtension(ext.id);
              }}
              className="shrink-0 mt-0.5 cursor-pointer"
              title={ext.enabled ? "Disable" : "Enable"}
            >
              {ext.enabled ? (
                <ToggleRight className="w-5 h-5 text-[#00c896]" />
              ) : (
                <ToggleLeft className="w-5 h-5 text-white/25" />
              )}
            </button>
          </div>
        ))}

        {/* Install more */}
        <div className="px-3 py-4 text-center">
          <button className="text-[10px] text-[#007acc] hover:text-[#1a9fff] flex items-center gap-1 mx-auto cursor-pointer">
            <Download className="w-3 h-3" />
            Browse Marketplace
          </button>
        </div>
      </div>
    </div>
  );
}
