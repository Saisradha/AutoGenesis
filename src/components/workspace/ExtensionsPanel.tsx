import { useState } from "react";

export default function ExtensionsPanel({ enabled, onChange }: { enabled: boolean; onChange: (enabled: boolean) => void }) {
  const [query, setQuery] = useState("");
  const description = "Format pasted code when the current language has a Monaco formatting provider.";
  const matches = ("Paste formatter " + description).toLowerCase().includes(query.trim().toLowerCase());
  return <section className="p-3 text-xs text-emerald-50">
    <input type="search" aria-label="Search extensions" placeholder="Search extensions" value={query} onChange={e => setQuery(e.target.value)} className="w-full rounded border border-white/15 bg-black/20 p-2"/>
    {matches ? <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
      <div className="flex items-center justify-between"><strong>Paste formatter</strong><span className="text-white/50">1.0 · Built in</span></div>
      <p className="text-white/65">{description}</p>
      <label className="flex items-center justify-between">{enabled ? "Enabled" : "Disabled"}<input type="checkbox" aria-label="Enable paste formatter" checked={enabled} onChange={e => onChange(e.target.checked)}/></label>
    </div> : <p className="mt-4">No matching extensions.</p>}
  </section>;
}
