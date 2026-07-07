"use client";

import { Search, SlidersHorizontal, Archive, Trash2, X, Star } from "lucide-react";
import { useState } from "react";

interface SearchFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  frameworkFilter: string;
  onFrameworkChange: (value: string) => void;
  sortBy: string;
  onSortChange: (value: string) => void;
  selectedTag: string | null;
  onTagSelect: (tag: string | null) => void;
  allTags: string[];
  viewMode: "active" | "archived" | "trash";
  onViewModeChange: (mode: "active" | "archived" | "trash") => void;
}

export default function SearchFilterBar({
  searchQuery,
  onSearchChange,
  frameworkFilter,
  onFrameworkChange,
  sortBy,
  onSortChange,
  selectedTag,
  onTagSelect,
  allTags,
  viewMode,
  onViewModeChange,
}: SearchFilterBarProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <div className="w-full flex flex-col gap-4">
      {/* Primary search and view selectors */}
      <div className="flex flex-col sm:flex-row items-center gap-3 w-full">
        {/* Search Input */}
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
          <input
            type="text"
            placeholder="Search workspaces by name or prompt..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-[#00C896]/40 focus:bg-white/[0.06] transition-all duration-300"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-white/10 text-white/40 hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* View Mode Buttons */}
        <div className="flex items-center gap-1 bg-white/[0.03] border border-white/[0.06] p-1 rounded-xl w-full sm:w-auto shrink-0 select-none">
          <button
            onClick={() => onViewModeChange("active")}
            className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition-all ${
              viewMode === "active"
                ? "bg-[#00C896]/15 text-[#00C896] border border-[#00C896]/30 shadow-sm"
                : "text-white/45 hover:text-white border border-transparent"
            }`}
          >
            Active
          </button>
          <button
            onClick={() => onViewModeChange("archived")}
            className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition-all flex items-center justify-center gap-1.5 ${
              viewMode === "archived"
                ? "bg-[#00C896]/15 text-[#00C896] border border-[#00C896]/30 shadow-sm"
                : "text-white/45 hover:text-white border border-transparent"
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Archived</span>
          </button>
          <button
            onClick={() => onViewModeChange("trash")}
            className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition-all flex items-center justify-center gap-1.5 ${
              viewMode === "trash"
                ? "bg-red-500/10 text-red-400 border border-red-500/20 shadow-sm"
                : "text-white/45 hover:text-white border border-transparent"
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Trash</span>
          </button>
        </div>

        {/* Advanced toggle */}
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className={`px-3.5 py-2.5 rounded-xl border flex items-center gap-2 text-xs font-semibold transition-all w-full sm:w-auto justify-center cursor-pointer ${
            showAdvanced || selectedTag || frameworkFilter !== "all" || sortBy !== "recent"
              ? "bg-[#00C896]/10 border-[#00C896]/30 text-[#00C896]"
              : "bg-white/[0.03] border-white/[0.08] text-white/50 hover:text-white"
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Filters</span>
        </button>
      </div>

      {/* Advanced Filters Panel */}
      {showAdvanced && (
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.05] flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Framework Select */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-white/30 uppercase tracking-widest block">
                Framework
              </label>
              <select
                value={frameworkFilter}
                onChange={(e) => onFrameworkChange(e.target.value)}
                className="w-full bg-[#1e1e1e] border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white/70 outline-none focus:border-[#00C896]/40"
              >
                <option value="all">⚡ All Frameworks</option>
                <option value="React">⚛️ React</option>
                <option value="Next.js">▲ Next.js</option>
                <option value="auto">🤖 Auto-detect</option>
              </select>
            </div>

            {/* Sort Selector */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-white/30 uppercase tracking-widest block">
                Sort By
              </label>
              <select
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value)}
                className="w-full bg-[#1e1e1e] border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white/70 outline-none focus:border-[#00C896]/40"
              >
                <option value="recent">🕒 Last Opened</option>
                <option value="updated">🔄 Last Updated</option>
                <option value="name">🔤 Workspace Name (A-Z)</option>
                <option value="starred">⭐️ Pinned First</option>
              </select>
            </div>

            {/* Reset Filters */}
            <div className="flex items-end">
              <button
                onClick={() => {
                  onFrameworkChange("all");
                  onSortChange("recent");
                  onTagSelect(null);
                  onSearchChange("");
                }}
                className="w-full py-2 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs font-semibold text-white/40 hover:text-white hover:bg-white/[0.05] transition-all cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          </div>

          {/* Tags list */}
          {allTags.length > 0 && (
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-white/30 uppercase tracking-widest block">
                Filter by Tag
              </label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => onTagSelect(null)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-all ${
                    selectedTag === null
                      ? "bg-[#00C896]/15 text-[#00C896] border border-[#00C896]/20"
                      : "bg-white/[0.02] border border-white/[0.06] text-white/40 hover:text-white"
                  }`}
                >
                  All Tags
                </button>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => onTagSelect(tag)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-all ${
                      selectedTag === tag
                        ? "bg-[#00C896]/15 text-[#00C896] border border-[#00C896]/20"
                        : "bg-white/[0.02] border border-white/[0.06] text-white/40 hover:text-white"
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
