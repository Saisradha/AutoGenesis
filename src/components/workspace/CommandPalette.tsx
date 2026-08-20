"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { FileCode, Folder, Search, Clock, X } from "lucide-react";
import type { ProjectFile } from "@/types/file";

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  files: ProjectFile[];
  recentFiles: string[];
  onFileSelect: (path: string) => void;
}

function getFileIconColor(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "tsx":
    case "ts":
      return "#3b82f6";
    case "jsx":
    case "js":
      return "#eab308";
    case "css":
    case "scss":
      return "#ec4899";
    case "json":
      return "#f59e0b";
    case "md":
      return "rgba(255,255,255,0.4)";
    case "html":
      return "#f97316";
    case "py":
      return "#3b82f6";
    case "go":
      return "#06b6d4";
    default:
      return "rgba(255,255,255,0.3)";
  }
}

export default function CommandPalette({
  isOpen,
  onClose,
  files,
  recentFiles,
  onFileSelect,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Reset on open
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        setQuery("");
        setSelectedIndex(0);
        inputRef.current?.focus();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Fuzzy search results
  const results = useMemo(() => {
    if (!query.trim()) {
      // Show recent files first, then all files
      const recent = recentFiles
        .map((path) => files.find((f) => f.path === path))
        .filter(Boolean) as ProjectFile[];
      const rest = files.filter((f) => !recentFiles.includes(f.path));
      return [...recent, ...rest].slice(0, 20);
    }

    const lowerQuery = query.toLowerCase();
    const scored = files
      .map((file) => {
        const fileName = file.path.split("/").pop()?.toLowerCase() || "";
        const filePath = file.path.toLowerCase();

        let score = 0;

        // Exact filename match
        if (fileName === lowerQuery) score += 100;
        // Filename starts with query
        else if (fileName.startsWith(lowerQuery)) score += 80;
        // Filename contains query
        else if (fileName.includes(lowerQuery)) score += 60;
        // Path contains query
        else if (filePath.includes(lowerQuery)) score += 40;
        // Fuzzy match: all query chars appear in order
        else {
          let qi = 0;
          for (let i = 0; i < filePath.length && qi < lowerQuery.length; i++) {
            if (filePath[i] === lowerQuery[qi]) qi++;
          }
          if (qi === lowerQuery.length) score += 20;
        }

        // Boost recent files
        if (recentFiles.includes(file.path)) score += 10;

        return { file, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);

    return scored.map((s) => s.file);
  }, [query, files, recentFiles]);

  // Reset selection when results change
  useEffect(() => {
    const timer = setTimeout(() => {
      setSelectedIndex(0);
    }, 0);
    return () => clearTimeout(timer);
  }, [results]);

  // Scroll selected item into view
  useEffect(() => {
    if (listRef.current) {
      const item = listRef.current.children[selectedIndex] as HTMLElement;
      if (item) {
        item.scrollIntoView({ block: "nearest" });
      }
    }
  }, [selectedIndex]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, results.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (results[selectedIndex]) {
          onFileSelect(results[selectedIndex].path);
          onClose();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    },
    [results, selectedIndex, onFileSelect, onClose]
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh]">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Palette */}
      <div
        className="relative w-full max-w-lg rounded-xl overflow-hidden glass-modal border border-white/10"
        style={{
          boxShadow: "0 25px 60px rgba(0,0,0,0.7)",
        }}
      >
        {/* Search Input */}
        <div className="flex items-center px-3 border-b border-white/10">
          <Search className="w-4 h-4 text-white/30 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search files by name..."
            className="flex-1 text-sm px-3 py-3 bg-transparent text-white placeholder:text-white/25 focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="p-1 text-white/30 hover:text-white/60 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Results */}
        <div
          ref={listRef}
          className="max-h-[300px] overflow-y-auto custom-scrollbar"
        >
          {results.length === 0 && (
            <div className="px-4 py-6 text-center text-xs text-white/30">
              No matching files found.
            </div>
          )}

          {results.map((file, idx) => {
            const fileName = file.path.split("/").pop() || file.path;
            const dirPath = file.path.includes("/")
              ? file.path.slice(0, file.path.lastIndexOf("/"))
              : "";
            const isRecent = recentFiles.includes(file.path);
            const isSelected = idx === selectedIndex;

            return (
              <div
                key={file.path}
                className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer transition-colors ${
                  isSelected ? "bg-[#04395e]" : "hover:bg-white/[0.04]"
                }`}
                onClick={() => {
                  onFileSelect(file.path);
                  onClose();
                }}
                onMouseEnter={() => setSelectedIndex(idx)}
              >
                <div
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: getFileIconColor(file.path) }}
                />
                <span className="text-sm text-white/90 font-medium">
                  {fileName}
                </span>
                {dirPath && (
                  <span className="text-xs text-white/25 truncate">{dirPath}</span>
                )}
                {isRecent && (
                  <Clock className="w-3 h-3 text-white/20 ml-auto shrink-0" />
                )}
              </div>
            );
          })}
        </div>

        {/* Footer hints */}
        <div className="px-3 py-1.5 border-t border-white/5 flex items-center gap-4 text-[10px] text-white/25">
          <span>
            <kbd className="px-1 py-0.5 rounded bg-white/10 text-white/40 mr-0.5">↑↓</kbd>
            navigate
          </span>
          <span>
            <kbd className="px-1 py-0.5 rounded bg-white/10 text-white/40 mr-0.5">↵</kbd>
            open
          </span>
          <span>
            <kbd className="px-1 py-0.5 rounded bg-white/10 text-white/40 mr-0.5">esc</kbd>
            close
          </span>
        </div>
      </div>
    </div>
  );
}
