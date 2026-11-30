import { useState } from "react";
import { GitBranch, RefreshCw } from "lucide-react";
import type { GitStatus } from "@/lib/git";

interface Props {
  projectId: string; gitStatus: GitStatus | null; remoteUrl: string; onRemoteUrlChange: (url: string) => void;
  isSyncing: boolean; onRefresh: () => Promise<void>; onHistory: () => void;
}

export default function SourceControlPanel({ projectId, gitStatus, remoteUrl, onRemoteUrlChange, isSyncing, onRefresh, onHistory }: Props) {
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const [diff,setDiff] = useState("");
  const disabled = busy || isSyncing;
  const changes = gitStatus?.pendingChanges ?? [];
  const staged = changes.filter(c => c.index && !["?", " "].includes(c.index));
  const unstaged = changes.filter(c => c.worktree ? c.worktree !== " " : true);
  async function operate(action: "stage" | "unstage" | "commit" | "push", file?: string) {
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch(action === "push" ? "/api/git/push" : "/api/git/index", {
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId,action,file,message,remoteUrl})
      });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.error || "Git operation failed.");
      if (action === "commit") setMessage("");
      setDiff("");
      setNotice({stage:"Staged file.",unstage:"Unstaged file.",commit:"Committed staged changes.",push:"Pushed to origin."}[action]);
      await onRefresh();
    } catch (error) { setNotice(String(error)); }
    finally { setBusy(false); }
  }
  async function inspect(file:string, staged:boolean) {
    try {
      const params = new URLSearchParams({projectId,file,staged:String(staged)});
      const res = await fetch(`/api/git/diff?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Diff unavailable.");
      setDiff(data.diff || "No tracked diff. Stage a new file to inspect its additions.");
    } catch (error) { setNotice(String(error)); }
  }
  return <section className="space-y-4 p-3 text-xs">
    <div className="flex justify-between"><span className="flex items-center gap-2"><GitBranch size={16}/>{gitStatus?.error ? "Git unavailable" : gitStatus?.branch || "Checking repository…"}</span>
      <button aria-label="Refresh Git status" disabled={disabled} onClick={onRefresh}><RefreshCw size={15}/></button></div>
    {gitStatus?.error ? <p role="alert" className="text-amber-200">{gitStatus.error}</p> : gitStatus && <>
      <label className="block">{gitStatus.connected ? "GitHub remote" : "Connect a GitHub remote"}<input aria-label="GitHub remote" value={remoteUrl} onChange={e => onRemoteUrlChange(e.target.value)} placeholder="https://github.com/owner/repo.git" className="mt-1 w-full rounded bg-black/25 p-2"/></label>
      {([["Staged",staged,true],["Unstaged",unstaged,false]] as const).map(([label,list,inIndex]) =>
        <section key={label}><h3 className="mb-1 font-semibold">{label} · {list.length}</h3>
          {list.map(c => <div key={c.path} className="flex items-center justify-between gap-2 py-1">
            <button onClick={() => inspect(c.path,inIndex)} title={c.path} className="truncate text-left">{inIndex ? c.index : c.worktree || c.status} · {c.path}</button>
            <button disabled={disabled} onClick={() => operate(inIndex ? "unstage" : "stage", c.path)}>{inIndex ? "Unstage" : "Stage"}</button>
          </div>)}
        </section>)}
      {diff && <pre className="max-h-64 overflow-auto rounded bg-black/30 p-2 text-[11px]">{diff}</pre>}
      <input aria-label="Commit message" placeholder="Commit message" value={message} onChange={e => setMessage(e.target.value)} className="w-full rounded bg-black/25 p-2"/>
      <div className="flex flex-wrap gap-2">
        <button disabled={disabled || !staged.length || !message.trim()} className="rounded bg-emerald-800 p-2 disabled:opacity-40" onClick={() => operate("commit")}>Commit staged</button>
        <button disabled={disabled || !remoteUrl || !gitStatus.lastCommit} className="p-2 disabled:opacity-40" onClick={() => operate("push")}>Push</button>
        <button onClick={onHistory}>History</button>
      </div>
    </>}
    <p role="status">{busy ? "Running Git…" : notice}</p>
  </section>;
}
