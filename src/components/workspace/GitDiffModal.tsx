import { useEffect, useState } from "react";
import { X } from "lucide-react";

type Commit = {hash:string; author:string; message:string; date:string};

export function GitDiffModal({ isOpen, onClose, projectId }: { isOpen:boolean; onClose:()=>void; projectId:string }) {
  const [commits,setCommits] = useState<Commit[]>([]);
  const [selected,setSelected] = useState("");
  const [diff,setDiff] = useState("");
  const [status,setStatus] = useState("");
  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    async function load() {
      try {
        setStatus("Loading…");
        const params = new URLSearchParams({projectId});
        if (selected) params.set("commitHash",selected);
        const res = await fetch(`/api/git/${selected ? "diff" : "history"}?${params}`,{signal:controller.signal});
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Git history unavailable.");
        if (selected) setDiff(data.diff || "No changes in this commit.");
        else setCommits(data.history);
        setStatus(!selected && !data.history.length ? "No commits yet." : "");
      } catch (error) { if (!controller.signal.aborted) setStatus(String(error)); }
    }
    void load();
    return () => controller.abort();
  },[isOpen,projectId,selected]);
  if (!isOpen) return null;
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/65">
    <section role="dialog" aria-label="Git history" className="flex max-h-[80vh] w-[min(90vw,800px)] flex-col rounded-lg border border-emerald-900 bg-[#081e16] p-4 text-sm">
      <header className="flex justify-between"><strong>Git history</strong><button aria-label="Close history" onClick={() => {setSelected("");onClose();}}><X size={18}/></button></header>
      <div className="mt-3 overflow-auto">
        {selected && <button onClick={() => setSelected("")}>← All commits</button>}
        {status ? <p role="status">{status}</p> : selected ? <pre className="mt-2 overflow-auto text-xs">{diff}</pre> : commits.map(c => <button key={c.hash} className="block w-full border-b border-white/10 py-2 text-left" onClick={() => setSelected(c.hash)}><code>{c.hash}</code> · {c.message}<small className="block text-white/50">{c.author} · {c.date}</small></button>)}
      </div>
    </section>
  </div>;
}
