export const editorDefaults = {
  fontSize: 13, tabSize: 2, wordWrap: true, minimapEnabled: true, autoSave: true, autoCommit: true,
  editorTheme: "autogenesis-dark", formatOnPaste: true,
};
export type EditorPreferences = typeof editorDefaults;

export default function EditorSettings({ prefs, update, expanded, toggle }: {
  prefs: EditorPreferences; update: (value: Partial<EditorPreferences>) => void; expanded: boolean; toggle: () => void;
}) {
  return <div className="space-y-4 p-3 text-xs text-[#dae8e0]">
    {([["fontSize","Font size",[11,12,13,14,15,16,18,20,24]],["tabSize","Tab size",[2,4,8]]] as const).map(([key,label,values]) =>
      <label key={key} className="flex items-center justify-between">{label}
        <select className="rounded bg-[#142e23] p-1" value={prefs[key]} onChange={e => update({[key]:Number(e.target.value)})}>{values.map(n => <option key={n}>{n}</option>)}</select>
      </label>)}
    <label className="flex items-center justify-between">Editor theme
      <select className="rounded bg-[#142e23] p-1" value={prefs.editorTheme} onChange={e => update({editorTheme:e.target.value})}>
        <option value="autogenesis-dark">AutoGenesis</option><option value="vs-dark">Dark</option><option value="vs">Light</option><option value="hc-black">High contrast</option>
      </select>
    </label>
    {([["wordWrap","Word wrap"],["minimapEnabled","Minimap"],["autoSave","Auto Save"],["autoCommit","Auto-commit saved edits"]] as const).map(([key,label]) =>
      <label key={key} className="flex items-center justify-between">{label}<input type="checkbox" checked={prefs[key]} onChange={e => update({[key]:e.target.checked})}/></label>)}
    <label className="flex items-center justify-between">Expanded sidebar<input type="checkbox" checked={expanded} onChange={toggle}/></label>
  </div>;
}
