"use client";

import { motion } from "framer-motion";
import { Key, Shield, Info, HelpCircle, User, Code } from "lucide-react";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail: string | null;
}

export default function SettingsModal({ isOpen, onClose, userEmail }: SettingsModalProps) {
  if (!isOpen) return null;

  const shortcuts = [
    { keys: "⌘ + P / Ctrl + P", action: "Open Command Palette" },
    { keys: "⌘ + B / Ctrl + B", action: "Toggle File Explorer Sidebar" },
    { keys: "⌘ + J / Ctrl + J", action: "Toggle bottom dock Terminal panel" },
    { keys: "⌥ + Enter / Alt + Enter", action: "Send prompt trigger to AI agent" },
    { keys: "Ctrl + S / ⌘ + S", action: "Save open workspace file changes" },
  ];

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

      {/* Modal Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.97 }}
        className="relative w-full max-w-md rounded-2xl overflow-hidden border border-white/10 glass-modal p-6 space-y-5 shadow-2xl"
        style={{
          boxShadow: "0 25px 50px -12px rgba(0,0,0,0.7)",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/5 pb-3">
          <div className="flex items-center gap-2 text-white">
            <Key className="w-4.5 h-4.5 text-[#00C896]" />
            <h2 className="text-sm font-bold tracking-wide">Developer Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-white/5 text-white/40 hover:text-white transition-colors bg-transparent border-none cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Content Tabs mock */}
        <div className="space-y-4 text-xs text-white/60">
          {/* Section 1: Account Profile Info */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-white font-semibold">
              <User className="w-3.5 h-3.5 text-purple-400" />
              <span>Session Account</span>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.04] flex items-center justify-between">
              <div>
                <p className="text-[10px] text-white/30 font-medium">Logged in as</p>
                <p className="text-white font-semibold mt-0.5">{userEmail || "anonymous"}</p>
              </div>
              <span className="text-[9px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold uppercase tracking-wider">
                Active
              </span>
            </div>
          </div>

          {/* Section 2: Shortcuts */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-white font-semibold">
              <Code className="w-3.5 h-3.5 text-blue-400" />
              <span>Keyboard Shortcuts</span>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {shortcuts.map((sc, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2 rounded-lg bg-white/[0.01] border border-white/[0.03]"
                >
                  <span>{sc.action}</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-[#252526] border border-[#3c3c3c] text-[9px] font-mono text-white/70">
                    {sc.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: Integrations / API */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-white font-semibold">
              <Shield className="w-3.5 h-3.5 text-[#00C896]" />
              <span>Integrations</span>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.04] space-y-1">
              <div className="flex items-center justify-between text-white/40">
                <span>OpenRouter API Client</span>
                <span className="text-white/60 font-semibold font-mono">sk-or-v1-...4d55</span>
              </div>
              <p className="text-[10px] text-white/25 leading-normal">
                Credentials verified server-side. AutoGenesis utilizes custom routing configuration.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-3 border-t border-white/5">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#0F5132] hover:bg-[#14663F] text-white font-semibold text-xs transition-colors cursor-pointer shadow-[0_0_12px_rgba(34,197,94,0.25)]"
          >
            Close Settings
          </button>
        </div>
      </motion.div>
    </div>
  );
}
