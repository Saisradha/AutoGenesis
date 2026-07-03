"use client";

import { useState } from "react";
import { X, Rocket, Copy, Check, ExternalLink, Loader2 } from "lucide-react";
import { motion } from "framer-motion";

interface DeployModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDeploy: (provider: string) => Promise<string>;
  deployedUrl: string | null;
}

export default function DeployModal({
  isOpen,
  onClose,
  onDeploy,
  deployedUrl,
}: DeployModalProps) {
  const [provider, setProvider] = useState<"vercel" | "netlify" | "cloudflare">("vercel");
  const [isDeploying, setIsDeploying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  async function handleDeploySubmit() {
    setIsDeploying(true);
    setError(null);
    try {
      await onDeploy(provider);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Deployment failed. Please try again.");
    } finally {
      setIsDeploying(false);
    }
  }

  function handleCopy() {
    if (!deployedUrl) return;
    navigator.clipboard.writeText(deployedUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 backdrop-blur-sm bg-black/70"
        onClick={onClose}
      />

      {/* Dialog container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 16 }}
        className="relative w-full max-w-md rounded-2xl overflow-hidden flex flex-col aurora-border bg-[#06180f]"
        style={{
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "0 40px 80px rgba(0,0,0,0.7)",
        }}
      >
        <div className="flex items-center justify-between p-5 border-b border-white/5 bg-white/[0.02]">
          <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
            <Rocket className="w-4 h-4 text-[#00C896]" /> Deploy Project
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/40 hover:text-white transition-colors"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {deployedUrl ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/15 text-center space-y-2">
                <p className="text-xs text-emerald-400 font-medium">
                  🎉 Deployment successful! Your project is live.
                </p>
                <div className="flex items-center gap-2 justify-center bg-black/40 rounded-lg p-2 text-xs text-white/80">
                  <span className="truncate flex-1 text-left">{deployedUrl}</span>
                  <button
                    onClick={handleCopy}
                    className="p-1 text-white/40 hover:text-white transition-colors shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              <a
                href={deployedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-aurora-primary w-full py-2.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 text-center"
              >
                Visit Live Site <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <span className="block text-xs font-semibold text-white/40 uppercase tracking-widest mb-2">
                  Select Provider
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(["vercel", "netlify", "cloudflare"] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => setProvider(p)}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 ${
                        provider === p
                          ? "bg-[#00C896]/10 border-[#00C896]/20 text-[#00C896]"
                          : "bg-white/[0.02] border-white/5 text-white/40 hover:text-white/60"
                      }`}
                    >
                      <span className="text-xs font-bold capitalize">{p}</span>
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="p-3 text-xs rounded-xl bg-red-500/5 border border-red-500/15 text-red-400">
                  {error}
                </div>
              )}

              <button
                onClick={handleDeploySubmit}
                disabled={isDeploying}
                className="btn-aurora-primary w-full py-2.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {isDeploying ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Deploying...
                  </>
                ) : (
                  <>
                    <Rocket className="w-3.5 h-3.5" /> Start Deployment
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
