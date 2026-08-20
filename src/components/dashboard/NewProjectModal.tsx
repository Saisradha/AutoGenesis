"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Sparkles, Loader2, Tags, HelpCircle } from "lucide-react";

interface NewProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string, framework: string, prompt: string, tags: string[]) => void;
  isCreating: boolean;
  initialValues?: {
    name: string;
    framework: string;
    prompt: string;
    tags: string[];
  };
}

export default function NewProjectModal({
  isOpen,
  onClose,
  onCreate,
  isCreating,
  initialValues,
}: NewProjectModalProps) {
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [framework, setFramework] = useState("auto");
  const [tagsInput, setTagsInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Sync initial values (e.g. from homepage prompt redirect or template select)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (initialValues) {
        setName(initialValues.name || "");
        setPrompt(initialValues.prompt || "");
        setFramework(initialValues.framework || "auto");
        setTagsInput(initialValues.tags ? initialValues.tags.join(", ") : "");
      } else {
        setName("");
        setPrompt("");
        setFramework("auto");
        setTagsInput("");
      }
      setError(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [initialValues, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter a workspace name.");
      return;
    }

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim().toLowerCase().replace(/#/g, ""))
      .filter(Boolean);

    onCreate(trimmedName, framework, prompt.trim(), tags);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
      />

      {/* Modal Content */}
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        className="relative w-full max-w-lg rounded-2xl overflow-hidden border border-white/10 glass-modal flex flex-col p-6 space-y-5 shadow-2xl"
        style={{
          boxShadow: "0 25px 50px -12px rgba(0,0,0,0.7)",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/5 pb-3.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#00C896] to-cyan-500 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-black" />
            </div>
            <h2 className="text-white text-base font-bold tracking-tight">
              Create New AI Workspace
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-white/5 text-white/40 hover:text-white transition-colors bg-transparent border-none cursor-pointer text-sm"
          >
            ✕
          </button>
        </div>

        {/* Form body */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Project Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="modal-proj-name"
              className="block text-[10px] font-bold text-white/50 uppercase tracking-widest"
            >
              Workspace Name
            </label>
            <input
              id="modal-proj-name"
              type="text"
              placeholder="e.g. ecommerce-dashboard"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              disabled={isCreating}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-white focus:outline-none focus:border-[#00c896]/50 focus:bg-white/[0.05] transition-all"
            />
            {error && <p className="text-[10px] text-red-400 font-semibold">{error}</p>}
          </div>

          {/* Framework tabs */}
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-white/50 uppercase tracking-widest">
              Framework Type
            </label>
            <div className="flex gap-2 p-1 rounded-xl bg-white/[0.02] border border-white/[0.05]">
              {[
                { value: "auto", label: "🤖 Auto-detect" },
                { value: "React", label: "⚛️ React" },
                { value: "Next.js", label: "▲ Next.js" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFramework(opt.value)}
                  disabled={isCreating}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                    framework === opt.value
                      ? "bg-[#00c896]/15 border-[#00c896]/30 text-[#00c896]"
                      : "bg-transparent border-transparent text-white/40 hover:text-white/70"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Prompt input */}
          <div className="space-y-1.5">
            <label
              htmlFor="modal-proj-prompt"
              className="block text-[10px] font-bold text-white/50 uppercase tracking-widest"
            >
              System Prompt Instructions
            </label>
            <textarea
              id="modal-proj-prompt"
              placeholder="Describe your custom product in detail. Define views, layout styles, and third party systems to hook..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={isCreating}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-white focus:outline-none focus:border-[#00c896]/50 focus:bg-white/[0.05] h-24 resize-none transition-all"
            />
          </div>

          {/* Tags entry */}
          <div className="space-y-1.5">
            <label
              htmlFor="modal-proj-tags"
              className="block text-[10px] font-bold text-white/50 uppercase tracking-widest flex items-center gap-1.5"
            >
              <Tags className="w-3.5 h-3.5" />
              <span>Project Tags</span>
            </label>
            <input
              id="modal-proj-tags"
              type="text"
              placeholder="comma separated, e.g. web, landing, charts"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              disabled={isCreating}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-white focus:outline-none focus:border-[#00c896]/50 focus:bg-white/[0.05] transition-all"
            />
          </div>

          {/* Action Row */}
          <div className="flex justify-end gap-3 pt-3.5 border-t border-white/5">
            <button
              type="button"
              onClick={onClose}
              disabled={isCreating}
              className="px-4 py-2 rounded-xl text-xs text-white/40 hover:text-white hover:bg-white/5 transition-all bg-transparent border-none cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="px-5 py-2 rounded-xl bg-[#0F5132] hover:bg-[#14663F] text-white font-bold text-xs transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1.5 shadow-[0_4px_15px_rgba(34,197,94,0.3)]"
            >
              {isCreating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Configuring...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Build Workspace</span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
