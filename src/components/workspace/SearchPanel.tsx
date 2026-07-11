"use client";

import { useState, useMemo, useCallback } from "react";
import {
  Search,
  Replace,
  ChevronDown,
  ChevronRight,
  CaseSensitive,
  Regex,
  WholeWord,
  X,
  FileCode,
} from "lucide-react";
import type { ProjectFile } from "@/types/file";

interface SearchResult {
  filePath: string;
  line: number;
  column: number;
  matchText: string;
  lineContent: string;
}

interface SearchPanelProps {
  files: ProjectFile[];
  onOpenFile: (path: string, line?: number) => void;
}

export default function SearchPanel({ files, onOpenFile }: SearchPanelProps) {
  const [query, setQuery] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [showReplace, setShowReplace] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [useRegex, setUseRegex] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [expandedFiles, setExpandedFiles] = useState<Set<string>>(new Set());

  const results = useMemo(() => {
    if (!query.trim()) return [];

    const matches: SearchResult[] = [];

    for (const file of files) {
      const lines = file.content.split("\n");

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        let searchQuery = query;
        let searchLine = line;

        if (!caseSensitive) {
          searchQuery = searchQuery.toLowerCase();
          searchLine = searchLine.toLowerCase();
        }

        let found = false;
        let column = 0;

        if (useRegex) {
          try {
            const flags = caseSensitive ? "g" : "gi";
            const regex = new RegExp(searchQuery, flags);
            const match = regex.exec(line);
            if (match) {
              found = true;
              column = match.index;
            }
          } catch {
            // Invalid regex
          }
        } else if (wholeWord) {
          const wordRegex = new RegExp(
            `\\b${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
            caseSensitive ? "g" : "gi"
          );
          const match = wordRegex.exec(line);
          if (match) {
            found = true;
            column = match.index;
          }
        } else {
          const idx = searchLine.indexOf(searchQuery);
          if (idx !== -1) {
            found = true;
            column = idx;
          }
        }

        if (found) {
          matches.push({
            filePath: file.path,
            line: i + 1,
            column,
            matchText: query,
            lineContent: line.trim(),
          });
        }
      }
    }

    return matches;
  }, [query, files, caseSensitive, useRegex, wholeWord]);

  // Group results by file
  const groupedResults = useMemo(() => {
    const groups = new Map<string, SearchResult[]>();
    for (const result of results) {
      const existing = groups.get(result.filePath) || [];
      existing.push(result);
      groups.set(result.filePath, existing);
    }
    return groups;
  }, [results]);

  // Auto-expand all files with results
  useMemo(() => {
    setExpandedFiles(new Set(groupedResults.keys()));
  }, [groupedResults]);

  const toggleFile = useCallback((path: string) => {
    setExpandedFiles((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const totalMatches = results.length;
  const totalFiles = groupedResults.size;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Search Header */}
      <div className="px-3 py-2 border-b border-white/5 space-y-2">
        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="w-full text-xs pl-8 pr-20 py-1.5 rounded bg-[#3c3c3c] border border-white/10 text-white placeholder:text-white/25 focus:outline-none focus:border-[#007acc]"
          />
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex gap-0.5">
            <button
              onClick={() => setCaseSensitive(!caseSensitive)}
              className={`p-0.5 rounded transition-colors cursor-pointer ${
                caseSensitive
                  ? "bg-[#007acc] text-white"
                  : "text-white/40 hover:text-white/60"
              }`}
              title="Match Case"
            >
              <CaseSensitive className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setWholeWord(!wholeWord)}
              className={`p-0.5 rounded transition-colors cursor-pointer ${
                wholeWord
                  ? "bg-[#007acc] text-white"
                  : "text-white/40 hover:text-white/60"
              }`}
              title="Match Whole Word"
            >
              <WholeWord className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setUseRegex(!useRegex)}
              className={`p-0.5 rounded transition-colors cursor-pointer ${
                useRegex
                  ? "bg-[#007acc] text-white"
                  : "text-white/40 hover:text-white/60"
              }`}
              title="Use Regular Expression"
            >
              <Regex className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Replace Input */}
        {showReplace && (
          <div className="relative">
            <Replace className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
            <input
              value={replaceText}
              onChange={(e) => setReplaceText(e.target.value)}
              placeholder="Replace"
              className="w-full text-xs pl-8 pr-3 py-1.5 rounded bg-[#3c3c3c] border border-white/10 text-white placeholder:text-white/25 focus:outline-none focus:border-[#007acc]"
            />
          </div>
        )}

        {/* Toggle Replace */}
        <button
          onClick={() => setShowReplace(!showReplace)}
          className="text-[10px] text-white/40 hover:text-white/60 flex items-center gap-1 cursor-pointer"
        >
          <Replace className="w-3 h-3" />
          {showReplace ? "Hide Replace" : "Replace"}
        </button>
      </div>

      {/* Results Summary */}
      {query.trim() && (
        <div className="px-3 py-1.5 text-[10px] text-white/40 border-b border-white/5">
          {totalMatches} result{totalMatches !== 1 ? "s" : ""} in {totalFiles}{" "}
          file{totalFiles !== 1 ? "s" : ""}
        </div>
      )}

      {/* Results */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {query.trim() && totalMatches === 0 && (
          <div className="px-4 py-8 text-center text-white/20 text-xs">
            No results found.
          </div>
        )}

        {Array.from(groupedResults.entries()).map(([filePath, fileResults]) => {
          const isExpanded = expandedFiles.has(filePath);
          const fileName = filePath.split("/").pop() || filePath;

          return (
            <div key={filePath}>
              {/* File Header */}
              <div
                className="flex items-center gap-1.5 px-3 py-1 cursor-pointer hover:bg-white/5 text-xs"
                onClick={() => toggleFile(filePath)}
              >
                {isExpanded ? (
                  <ChevronDown className="w-3 h-3 text-white/40 shrink-0" />
                ) : (
                  <ChevronRight className="w-3 h-3 text-white/40 shrink-0" />
                )}
                <FileCode className="w-3.5 h-3.5 text-white/40 shrink-0" />
                <span className="text-white/80 font-medium truncate">
                  {fileName}
                </span>
                <span className="text-white/30 text-[10px] shrink-0 ml-auto">
                  {fileResults.length}
                </span>
              </div>

              {/* File Results */}
              {isExpanded &&
                fileResults.map((result, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 px-3 pl-9 py-0.5 cursor-pointer hover:bg-white/5 text-[11px]"
                    onClick={() => onOpenFile(result.filePath, result.line)}
                  >
                    <span className="text-white/30 shrink-0 w-6 text-right font-mono text-[10px]">
                      {result.line}
                    </span>
                    <span className="text-white/60 truncate font-mono">
                      {highlightMatch(
                        result.lineContent,
                        query,
                        caseSensitive
                      )}
                    </span>
                  </div>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function highlightMatch(
  text: string,
  query: string,
  caseSensitive: boolean
): React.ReactNode {
  if (!query) return text;

  const flags = caseSensitive ? "g" : "gi";
  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  try {
    const parts = text.split(new RegExp(`(${escapedQuery})`, flags));
    return parts.map((part, i) => {
      const isMatch = part.toLowerCase() === query.toLowerCase();
      return isMatch ? (
        <span
          key={i}
          className="bg-[#515c6a] text-[#e8ab53] rounded-sm px-0.5"
        >
          {part}
        </span>
      ) : (
        <span key={i}>{part}</span>
      );
    });
  } catch {
    return text;
  }
}
