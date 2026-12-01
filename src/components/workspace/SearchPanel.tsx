"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { CaseSensitive, Regex, WholeWord, X } from "lucide-react";
import type { ProjectFile } from "@/types/file";

export default function SearchPanel({ files, onOpenFile }: {
  files: ProjectFile[];
  onOpenFile: (path: string, line?: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [strict, setStrict] = useState(false);
  const [regex, setRegex] = useState(false);
  const [whole, setWhole] = useState(false);
  const term = useDeferredValue(query);
  const pattern = useMemo(() => {
    const source = regex ? term : term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    try {
      return new RegExp(whole ? `\\b(?:${source})\\b` : source, strict ? "" : "i");
    } catch { return null; }
  }, [term, regex, whole, strict]);

  const groups = useMemo(() => {
    if (!term.trim() || !pattern) return [];
    return files.flatMap(file => {
      if (/(^|\/)(node_modules|\.git|\.next|dist|coverage)(\/|$)/.test(file.path)) return [];
      const name = pattern.exec(file.path);
      const lines = file.content.split("\n").flatMap((text, index) => {
        const match = pattern.exec(text);
        return match ? [{ text, line: index + 1, match }] : [];
      });
      return name || lines.length ? [{ path: file.path, name, lines }] : [];
    });
  }, [files, pattern, term]);

  function highlight(text: string, match: RegExpExecArray | null) {
    if (!match) return text;
    return <>{text.slice(0, match.index)}<mark className="bg-emerald-800 text-white">{match[0]}</mark>{text.slice(match.index + match[0].length)}</>;
  }

  return <div className="p-3 space-y-3 text-xs text-emerald-50">
    <div className="flex gap-1">
      <input type="search" aria-label="Search project files" placeholder="Search files and code" value={query}
        onChange={e => setQuery(e.target.value)} className="min-w-0 flex-1 rounded border border-white/15 bg-black/20 p-2" />
      {query && <button aria-label="Clear search" onClick={() => setQuery("")}><X size={16}/></button>}
    </div>
    <div className="flex gap-2">
      {([[CaseSensitive, "Match case", strict, setStrict], [WholeWord, "Whole word", whole, setWhole], [Regex, "Regular expression", regex, setRegex]] as const).map(([Icon,label,on,toggle]) =>
        <button key={label} aria-label={label} title={label} aria-pressed={on} onClick={() => toggle(!on)} className="rounded p-1 aria-pressed:bg-emerald-800"><Icon size={16}/></button>)}
    </div>
    <p role="status" className="text-white/60">{term !== query ? "Searching…" : !term.trim() ? "" : !pattern ? "Invalid regular expression." : groups.length ? `${groups.length} matching files` : "No matches in this project."}</p>
    {groups.map(group => <details key={group.path} open className="border-t border-white/10 pt-2">
      <summary className="cursor-pointer break-all">{group.path}</summary>
      {group.name && <button className="block py-1 text-left break-all" onClick={() => onOpenFile(group.path)}>{highlight(group.path, group.name)}</button>}
      {group.lines.map(({text,line,match}) => <button key={line} className="flex w-full gap-2 py-1 text-left font-mono hover:bg-white/5" onClick={() => onOpenFile(group.path,line)}>
        <span className="text-white/45">{line}</span><span className="truncate">{highlight(text,match)}</span>
      </button>)}
    </details>)}
  </div>;
}
