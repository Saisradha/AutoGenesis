import { useState } from "react";
import { ChevronsLeft, ChevronsRight, Files, Search, GitBranch, Rocket, Puzzle, Settings, type LucideIcon } from "lucide-react";

export const navigation = [
  { id: "explorer", label: "Explorer", icon: Files, description: "Browse and manage project files." },
  { id: "search", label: "Search", icon: Search, description: "Search across project files and code." },
  { id: "git", label: "Source Control", icon: GitBranch, description: "Manage project Git changes." },
  { id: "deploy", label: "Deploy", icon: Rocket, description: "Configure and deploy your project." },
  { id: "extensions", label: "Extensions", icon: Puzzle, description: "Manage workspace extensions." },
  { id: "settings", label: "Settings", icon: Settings, description: "Configure editor and workspace preferences." },
] as const;
export type Activity = typeof navigation[number]["id"];

export default function ActivitySidebar({ active, expanded, onSelect, onToggle }: {
  active: Activity; expanded: boolean; onSelect: (id: Activity) => void; onToggle: () => void;
}) {
  const [tip, setTip] = useState<{ label: string; text: string; top: number; left: number }>();
  function button(label: string, description: string, Icon: LucideIcon, click: () => void, id?: Activity) {
    function show(el: HTMLButtonElement) {
      const rect = el.getBoundingClientRect();
      setTip({ label, text: description, top: rect.top + rect.height / 2, left: rect.right + 10 });
    }
    return <button key={id ?? "toggle"} type="button" aria-label={label} aria-current={id === active ? "page" : undefined}
      aria-describedby={tip?.label === label ? "activity-tip" : undefined} aria-expanded={id ? undefined : expanded}
      onKeyDown={event => { if (event.key === "Escape") setTip(undefined); }}
      onMouseEnter={e => show(e.currentTarget)} onFocus={e => show(e.currentTarget)}
      onMouseLeave={() => setTip(undefined)} onBlur={() => setTip(undefined)} onClick={() => { setTip(undefined); click(); }}
      className={`relative flex h-10 w-full items-center overflow-hidden rounded-md text-[13px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-emerald-300 ${expanded ? "gap-3 px-3" : "justify-center"} ${active === id ? "bg-[#075237] text-emerald-50 before:absolute before:left-0 before:h-5 before:w-0.5 before:bg-[#00e5a0]" : "text-[#a3b8ae] hover:bg-white/5 hover:text-white"}`}>
      <Icon size={19} strokeWidth={1.65} className="shrink-0" aria-hidden/>{expanded && <span>{id ? label : "Collapse"}</span>}
    </button>;
  }
  const item = (entry: typeof navigation[number]) => button(entry.label, entry.description, entry.icon, () => onSelect(entry.id), entry.id);
  return <nav aria-label="Workspace navigation" className={`flex min-h-0 shrink-0 flex-col border-r border-[#244638] bg-[#081e16] px-1.5 py-2 transition-[width] duration-200 motion-reduce:transition-none ${expanded ? "w-40" : "w-[50px]"}`}>
    {button(expanded ? "Collapse sidebar" : "Expand sidebar", expanded ? "Hide navigation labels." : "Show navigation labels.", expanded ? ChevronsLeft : ChevronsRight, onToggle)}
    <div className="mt-2 flex-1 space-y-1 overflow-y-auto p-0.5">{navigation.slice(0,-1).map(item)}</div>
    <div className="mt-2 border-t border-[#244638] pt-2">{item(navigation[5])}</div>
    {tip && <div id="activity-tip" role="tooltip" style={{top:tip.top,left:tip.left}} className="pointer-events-none fixed z-50 -translate-y-1/2 rounded border border-[#345548] bg-[#10291f] px-3 py-2 text-xs text-white shadow-lg">{tip.label} · {tip.text}</div>}
  </nav>;
}
