"use client";

import { motion } from "framer-motion";
import { Database, Brain, Sparkles, Filter, Plus, Save, Loader2, Check } from "lucide-react";
import { useState, useEffect, useCallback } from "react";

interface MemoryItem {
  id?: string;
  project_id: string;
  agent_role: string;
  memory_type: string;
  key: string;
  value: any;
  created_at?: string;
}

interface MemoryViewProps {
  projectId: string;
}

export default function MemoryView({ projectId }: MemoryViewProps) {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<string>("all");

  // New Memory Modal State
  const [isAdding, setIsAdding] = useState(false);
  const [newRole, setNewRole] = useState("architect");
  const [newType, setNewType] = useState("coding_style");
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchMemories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/memory?projectId=${projectId}`);
      if (res.ok) {
        const data = await res.json();
        setMemories(data.memories || []);
      }
    } catch (e) {
      console.warn("Fetch memories error:", e);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMemories();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchMemories]);

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey || !newValue) return;

    setSaving(true);
    try {
      let parsedValue: any = newValue;
      try {
        parsedValue = JSON.parse(newValue);
      } catch (e) {
        // use string if not valid json
      }

      const res = await fetch("/api/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          agentRole: newRole,
          memoryType: newType,
          key: newKey,
          value: parsedValue,
        }),
      });

      if (res.ok) {
        setIsAdding(false);
        setNewKey("");
        setNewValue("");
        fetchMemories();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const filteredMemories = roleFilter === "all"
    ? memories
    : memories.filter((m) => m.agent_role === roleFilter);

  return (
    <div className="h-full flex flex-col bg-[#050a0f] text-white font-sans overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-white/10 bg-white/[0.02] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7C4DFF] to-[#0099ff] p-0.5 flex items-center justify-center">
            <div className="w-full h-full bg-[#080d14] rounded-[10px] flex items-center justify-center">
              <Database className="w-5 h-5 text-[#7C4DFF]" />
            </div>
          </div>
          <div>
            <h2 className="text-sm font-extrabold tracking-wide text-white">Supabase Multi-Agent Memory</h2>
            <p className="text-xs text-white/40">Cross-Session Style, Preferences, Fixes &amp; Learning Store</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs">
            <Filter className="w-3.5 h-3.5 text-white/40" />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="bg-transparent text-white text-xs outline-none cursor-pointer border-none"
            >
              <option value="all" className="bg-[#0c121d]">All Agent Roles</option>
              <option value="ceo" className="bg-[#0c121d]">CEO</option>
              <option value="pm" className="bg-[#0c121d]">PM</option>
              <option value="architect" className="bg-[#0c121d]">Architect</option>
              <option value="frontend" className="bg-[#0c121d]">Frontend</option>
              <option value="backend" className="bg-[#0c121d]">Backend</option>
              <option value="qa" className="bg-[#0c121d]">QA</option>
              <option value="security" className="bg-[#0c121d]">Security</option>
              <option value="devops" className="bg-[#0c121d]">DevOps</option>
            </select>
          </div>

          <button
            onClick={() => setIsAdding(!isAdding)}
            className="px-4 py-2 rounded-xl bg-[#7C4DFF] hover:bg-[#6b3deb] font-bold text-xs text-white cursor-pointer flex items-center gap-2 border-none shadow-[0_0_15px_rgba(124,77,255,0.3)] transition-all"
          >
            <Plus className="w-4 h-4" /> Add Memory Rule
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-6 overflow-y-auto space-y-6">
        {/* Add Memory Modal Box */}
        {isAdding && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleAddMemory}
            className="p-5 rounded-2xl bg-[#0a111a] border border-[#7C4DFF]/40 space-y-4 shadow-2xl"
          >
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#7C4DFF]" /> Record Agent Memory
            </h3>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-white/40 mb-1 text-[11px]">Agent Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none"
                >
                  <option value="ceo" className="bg-[#0c121d]">CEO</option>
                  <option value="pm" className="bg-[#0c121d]">PM</option>
                  <option value="architect" className="bg-[#0c121d]">Architect</option>
                  <option value="frontend" className="bg-[#0c121d]">Frontend</option>
                  <option value="backend" className="bg-[#0c121d]">Backend</option>
                  <option value="qa" className="bg-[#0c121d]">QA</option>
                  <option value="security" className="bg-[#0c121d]">Security</option>
                  <option value="devops" className="bg-[#0c121d]">DevOps</option>
                </select>
              </div>

              <div>
                <label className="block text-white/40 mb-1 text-[11px]">Memory Type</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none"
                >
                  <option value="coding_style">Coding Style</option>
                  <option value="preference">User Preference</option>
                  <option value="mistake">Known Bug / Mistake</option>
                  <option value="fix">Fix / Optimization Pattern</option>
                </select>
              </div>

              <div>
                <label className="block text-white/40 mb-1 text-[11px]">Memory Key</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. css_framework_preference"
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-white/40 mb-1 text-[11px]">Memory Value (JSON or string)</label>
              <textarea
                rows={2}
                required
                placeholder='e.g. "Always use TailwindCSS v4 with glassmorphism styling"'
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none font-mono"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 text-xs font-bold border-none cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#7C4DFF] hover:bg-[#6b3deb] text-white font-bold text-xs flex items-center gap-2 border-none cursor-pointer shadow-[0_0_15px_rgba(124,77,255,0.3)]"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Memory
              </button>
            </div>
          </motion.form>
        )}

        {/* Memory Items List */}
        {loading ? (
          <div className="flex items-center justify-center p-12 text-white/30 text-xs gap-2">
            <Loader2 className="w-5 h-5 animate-spin" /> Loading Supabase memory store...
          </div>
        ) : filteredMemories.length === 0 ? (
          <div className="p-12 text-center border border-dashed border-white/10 rounded-3xl bg-white/[0.01]">
            <Brain className="w-10 h-10 text-white/20 mx-auto mb-3" />
            <h4 className="text-sm font-bold text-white/80">No agent memories recorded yet</h4>
            <p className="text-xs text-white/40 max-w-sm mx-auto mt-1">
              As AI agents complete generation tasks, they automatically save coding styles, fixes, and preferences to Supabase.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {filteredMemories.map((item, idx) => (
              <div
                key={item.id || idx}
                className="p-5 rounded-2xl bg-white/[0.02] border border-white/10 hover:border-white/20 transition-all space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#7C4DFF]/15 text-[#a78bfa] border border-[#7C4DFF]/30 font-mono text-[10px] font-bold uppercase">
                      @{item.agent_role || "system"}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white/5 text-white/50 text-[10px] font-medium capitalize">
                      {item.memory_type || "preference"}
                    </span>
                  </div>
                  {item.created_at && (
                    <span className="text-[10px] text-white/30 font-mono">
                      {new Date(item.created_at).toLocaleDateString()}
                    </span>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-bold text-white font-mono">{item.key}</h4>
                  <pre className="mt-2 p-3 rounded-xl bg-black/60 border border-white/5 text-[11px] font-mono text-emerald-300 overflow-x-auto">
                    {typeof item.value === "object" ? JSON.stringify(item.value, null, 2) : String(item.value)}
                  </pre>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
