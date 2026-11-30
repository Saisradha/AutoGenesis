import { useEffect, useState } from "react";

type Release = { id: string; status: string; environment: string; created: number; url: string | null; logs: string | null };

export default function DeploymentPanel({projectId, canDeploy}: { projectId: string; canDeploy: boolean }) {
  const endpoint = `/api/deployment/workspace?projectId=${encodeURIComponent(projectId)}`;
  const [history, setHistory] = useState<Release[]>([]);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [environment, setEnvironment] = useState("preview");
  const [buildCommand, setBuildCommand] = useState("");
  const [outputDirectory, setOutputDirectory] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const response = await fetch(endpoint, {signal:controller.signal, cache:"no-store"});
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load deployment history.");
        setConnected(true);
        setHistory(data.deployments);
        if (data.deployments.some((r: Release) => ["QUEUED","INITIALIZING","BUILDING"].includes(r.status))) timer = setTimeout(load, 5000);
      } catch (err) {
        if (!controller.signal.aborted) { setConnected(false); setError(String(err)); }
      }
    }
    void load();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [endpoint, refresh]);

  async function deploy() {
    if (environment === "production" && !window.confirm("Deploy the saved project to production?")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, { method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({environment,buildCommand,outputDirectory}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Deployment request failed.");
      setHistory(prev => [data.deployment,...prev]);
      setRefresh(n => n + 1);
    } catch (err) { setError(String(err)); }
    finally { setBusy(false); }
  }
  return <section className="space-y-4 p-3 text-xs">
    <div className="flex justify-between"><strong>Vercel</strong><button onClick={() => {setError(""); setRefresh(n => n+1);}}>Refresh</button></div>
    {error && <p role="alert" className="break-words text-amber-200">{error}</p>}
    {!connected && !error && <p role="status">Checking connection…</p>}
    {connected && <>
      <label className="block">Environment<select className="mt-1 w-full rounded bg-[#142e23] p-2" value={environment} onChange={e => setEnvironment(e.target.value)}><option value="preview">Preview</option><option value="production">Production</option></select></label>
      {([["Build command", buildCommand, setBuildCommand],["Output directory",outputDirectory,setOutputDirectory]] as const).map(([label,value,set]) =>
        <label key={label} className="block">{label}<input value={value} onChange={e => set(e.target.value)} placeholder="Provider default" className="mt-1 w-full rounded bg-[#142e23] p-2"/></label>)}
      <button disabled={busy || !canDeploy} className="w-full rounded bg-emerald-800 p-2 disabled:opacity-50" onClick={deploy}>{busy ? "Submitting…" : history.length ? "Redeploy saved files" : "Deploy saved files"}</button>
      {!canDeploy && <p>Save project files before deploying.</p>}
      <h3 className="border-t border-white/10 pt-3 font-semibold">Deployment history</h3>
      {!history.length && <p>No deployments for this project.</p>}
      {history.map(r => <article key={r.id} className="space-y-1 border-b border-white/10 pb-2">
        <strong>{r.status}</strong> · {r.environment}<p>{new Date(r.created).toLocaleString()}</p>
        {r.logs && <a className="mr-3 underline" href={r.logs} target="_blank" rel="noreferrer">Build logs</a>}
        {r.status === "READY" && r.url && <a className="underline" href={r.url} target="_blank" rel="noreferrer">Open deployment</a>}
      </article>)}
    </>}
  </section>;
}
