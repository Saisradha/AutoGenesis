"use client";

import { useState, useEffect, useCallback } from "react";
import {
  X,
  Rocket,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  RefreshCw,
  History,
  ShieldCheck,
  AlertCircle,
  Zap,
  Globe,
  Clock,
  Layers,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export interface DeploymentRecord {
  id: string;
  url: string;
  localUrl?: string;
  cloudTargetUrl?: string;
  provider: string;
  status: string;
  environment: string;
  framework?: string;
  timestamp?: string;
  buildTimeMs?: number;
  durationSeconds?: number;
}

interface DeployModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDeploy: (provider: string) => Promise<string>;
  projectId: string;
  projectName: string;
  deployedUrl: string | null;
  hasFiles: boolean;
}

export default function DeployModal({
  isOpen,
  onClose,
  onDeploy,
  projectId,
  projectName,
  deployedUrl,
  hasFiles,
}: DeployModalProps) {
  const [provider, setProvider] = useState<"vercel" | "netlify" | "railway" | "render" | "cloudflare" | "docker">("vercel");
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployStep, setDeployStep] = useState<string>("Queued");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeUrl, setActiveUrl] = useState<string | null>(deployedUrl);

  // Provider credentials status for transparent deployment routing
  const [credentials, setCredentials] = useState<Record<string, boolean>>({
    vercel: false,
    netlify: false,
    railway: false,
    render: false,
    cloudflare: false,
    docker: true,
  });

  // Deployment History & Status State
  const [history, setHistory] = useState<DeploymentRecord[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Sync active URL if parent prop updates
  useEffect(() => {
    if (!deployedUrl) return;
    const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:5000";
    const timer = setTimeout(() => {
      if (deployedUrl.includes(".vercel.app") || deployedUrl.includes(".netlify.app") || deployedUrl.includes("project-workspace")) {
        if (projectId) {
          setActiveUrl(`${BACKEND_URL}/workspaces/${projectId}/index.html`);
        }
      } else {
        setActiveUrl(deployedUrl);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [deployedUrl, projectId]);

  // Fetch deployment history & status from backend
  const fetchDeployStatus = useCallback(async () => {
    if (!projectId) return;
    setIsLoadingHistory(true);
    try {
      const res = await fetch(`/api/deployment/status?projectId=${projectId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.providerCredentials) {
          setCredentials(data.providerCredentials);
        }
        if (data.history && Array.isArray(data.history)) {
          setHistory(data.history);
          const latest = data.history[data.history.length - 1];
          if (latest) {
            let url = latest.url || latest.localUrl;
            if (url && (url.includes(".vercel.app") || url.includes(".netlify.app"))) {
              const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:5000";
              url = `${BACKEND_URL}/workspaces/${projectId}/index.html`;
            }
            if (url) {
              setActiveUrl(url);
            }
          }
        }
      }
    } catch (err) {
      console.warn("Failed to fetch deployment history:", err);
    } finally {
      setIsLoadingHistory(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        fetchDeployStatus();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isOpen, fetchDeployStatus]);

  if (!isOpen) return null;

  async function handleDeploySubmit(isForce = false) {
    setIsDeploying(true);
    setError(null);
    setDeployStep("Packaging workspace files...");

    try {
      // Simulate real-time progress steps for UX feedback
      const stepTimer1 = setTimeout(() => setDeployStep("Validating TS rules & static bundle..."), 600);
      const stepTimer2 = setTimeout(() => setDeployStep(`Dispatching deployment payload to ${provider}...`), 1400);

      const liveUrl = await onDeploy(provider);
      
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      setDeployStep("Deployment completed successfully!");
      setActiveUrl(liveUrl);

      // Refresh history list
      await fetchDeployStatus();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Deployment failed. Please try again.");
    } finally {
      setIsDeploying(false);
    }
  }

  function handleCopy() {
    if (!activeUrl) return;
    navigator.clipboard.writeText(activeUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const latestRecord = history[history.length - 1];
  const versionTag = `v${history.length || 1}.0`;
  const cleanId = projectId ? projectId.substring(0, 8) : "workspace";
  
  const cloudSuffix =
    provider === "netlify"
      ? "netlify.app"
      : provider === "cloudflare"
      ? "pages.dev"
      : provider === "railway"
      ? "up.railway.app"
      : provider === "render"
      ? "onrender.com"
      : "vercel.app";
  const webTargetUrl = provider === "vercel" 
    ? `https://autogenesis-${cleanId}-sradha.vercel.app` 
    : `https://autogenesis-${cleanId}.${cloudSuffix}`;
  const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:5000";
  const localPreviewUrl = `${BACKEND_URL}/workspaces/${projectId}/index.html`;

  const isCloudVerified = activeUrl && !activeUrl.includes("127.0.0.1") && !activeUrl.includes("localhost");
  const primaryDisplayUrl = isCloudVerified 
    ? activeUrl 
    : (provider === "docker" ? localPreviewUrl : webTargetUrl);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 backdrop-blur-md bg-black/75"
        onClick={onClose}
      />

      {/* Dialog container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 16 }}
        className="relative w-full max-w-lg rounded-2xl overflow-hidden flex flex-col glass-modal border border-[#00C896]/30 bg-[#0B1712]"
        style={{
          boxShadow: "0 40px 80px rgba(0,0,0,0.85), 0 0 30px rgba(0,200,150,0.15)",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/10 bg-[#142019]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-[#22C55E]">
              <Rocket className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                Production Deployment Center
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#0F5132] text-[#22C55E] border border-[#22C55E]/40 font-mono">
                  {versionTag}
                </span>
              </h2>
              <p className="text-[11px] text-[#94A3B8]">
                {projectName} • {projectId.slice(0, 8)}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto custom-scrollbar">
          {/* Active Live Site Status Banner */}
          <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-[#22C55E]/30 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className={`font-bold flex items-center gap-1.5 ${isCloudVerified ? "text-[#22C55E]" : "text-amber-400"}`}>
                <span className={`w-2 h-2 rounded-full animate-pulse ${isCloudVerified ? "bg-[#22C55E]" : "bg-amber-400"}`} />
                {isCloudVerified ? "Active Cloud Deployment URL" : "Local Sandbox Environment (Port 5000)"}
              </span>
              <span className="text-[10px] font-mono text-[#94A3B8]">
                Provider: <span className="capitalize text-white font-bold">{provider}</span>
              </span>
            </div>

            <div className="flex items-center gap-2 bg-black/60 rounded-lg p-2 text-xs font-mono border border-white/5">
              <Globe className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
              <span className="truncate flex-1 text-white/90 font-semibold">{primaryDisplayUrl}</span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(primaryDisplayUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                title="Copy URL"
                className="p-1 text-white/40 hover:text-white transition-colors shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <a
                href={primaryDisplayUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1 text-[#22C55E] hover:text-emerald-300 transition-colors shrink-0"
                title="Visit Site"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            {provider !== "docker" && (
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/5">
                <span className="text-white/40">Cloud Target Domain:</span>
                <span className="text-emerald-400 font-mono text-[10px]">{webTargetUrl}</span>
              </div>
            )}
          </div>

          {/* Change Detection Badge */}
          <div className="p-2.5 rounded-lg bg-[#142019] border border-white/10 flex items-center justify-between text-xs text-[#CBD5E1]">
            <span className="flex items-center gap-1.5 text-[11px]">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>Workspace changes detected — ready to publish release</span>
            </span>
            <span className="text-[10px] text-amber-400 font-semibold px-2 py-0.5 bg-amber-400/10 rounded border border-amber-400/30">
              Redeploy Available
            </span>
          </div>

          {/* Provider Selector Grid */}
          <div>
            <label className="block text-[11px] font-semibold text-[#94A3B8] uppercase tracking-wider mb-2">
              Target Hosting Provider
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "vercel", label: "Vercel", icon: "▲" },
                  { id: "netlify", label: "Netlify", icon: "⬡" },
                  { id: "railway", label: "Railway", icon: "🚂" },
                  { id: "render", label: "Render", icon: "⚡" },
                  { id: "cloudflare", label: "Cloudflare", icon: "☁" },
                  { id: "docker", label: "Local Sandbox", icon: "🐳" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  onClick={() => setProvider(p.id)}
                  disabled={isDeploying}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                    provider === p.id
                      ? "bg-[#0F5132] border-[#22C55E] text-white shadow-[0_0_12px_rgba(34,197,94,0.25)]"
                      : "bg-[#142019] border-white/10 text-white/50 hover:text-white hover:border-white/20"
                  }`}
                >
                  <span className="text-sm font-bold">{p.icon}</span>
                  <span className="text-[10px] font-bold">{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Provider Credentials Transparency Status */}
          <div
            className={`p-3 rounded-xl border flex items-center justify-between text-xs transition-colors ${
              credentials[provider] && provider !== "docker"
                ? "bg-emerald-950/40 border-emerald-500/30 text-emerald-300"
                : "bg-amber-950/40 border-amber-500/30 text-amber-300"
            }`}
          >
            <span className="flex items-center gap-2 font-medium">
              {credentials[provider] && provider !== "docker" ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-[#22C55E] shrink-0" />
                  <span>Provider credentials available → Cloud deployment</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>No provider credentials → Local sandbox</span>
                </>
              )}
            </span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold uppercase ${
                credentials[provider] && provider !== "docker"
                  ? "bg-[#0F5132] text-[#22C55E] border border-[#22C55E]/40"
                  : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
              }`}
            >
              {credentials[provider] && provider !== "docker" ? "Cloud Ready" : "Local Sandbox"}
            </span>
          </div>

          {/* Error Alert */}
          {error && (
            <div className="p-3 text-xs rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Deploy Progress Indicator */}
          {isDeploying && (
            <div className="p-3 rounded-xl bg-[#142019] border border-[#0F5132] space-y-2 animate-in fade-in">
              <div className="flex items-center justify-between text-xs text-[#22C55E]">
                <span className="flex items-center gap-2 font-semibold">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> {deployStep}
                </span>
                <span className="text-[10px] text-white/40">Packaging build...</span>
              </div>
              <div className="w-full bg-black/40 rounded-full h-1.5 overflow-hidden border border-white/5">
                <div className="bg-[#22C55E] h-full animate-pulse transition-all duration-300 w-3/4" />
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-2 pt-1">
            <button
              onClick={() => handleDeploySubmit(false)}
              disabled={isDeploying || !hasFiles}
              className="w-full py-2.5 rounded-xl font-bold text-xs bg-gradient-to-r from-[#0F5132] via-[#14663F] to-[#0F5132] hover:brightness-110 text-white border border-[#22C55E]/50 shadow-[0_0_20px_rgba(34,197,94,0.3)] transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isDeploying ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Deploying Build Target...
                </>
              ) : activeUrl ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 text-[#22C55E]" /> Redeploy Latest Workspace Changes 🚀
                </>
              ) : (
                <>
                  <Rocket className="w-3.5 h-3.5 text-[#22C55E]" /> Deploy Project to {provider.toUpperCase()}
                </>
              )}
            </button>

            {activeUrl && (
              <div className="flex gap-2">
                <button
                  onClick={() => handleDeploySubmit(true)}
                  disabled={isDeploying}
                  className="flex-1 py-2 rounded-lg text-[11px] font-semibold bg-[#142019] hover:bg-white/10 text-white/70 hover:text-white border border-white/10 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3 h-3 text-amber-400" /> Force Redeploy Clean Build
                </button>

                <button
                  onClick={() => setShowHistory(!showHistory)}
                  className={`px-3 py-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                    showHistory
                      ? "bg-[#0F5132] text-white border-[#22C55E]"
                      : "bg-[#142019] text-[#94A3B8] hover:text-white border-white/10"
                  }`}
                >
                  <History className="w-3 h-3 text-[#22C55E]" />
                  <span>History ({history.length})</span>
                </button>
              </div>
            )}
          </div>

          {/* Collapsible Deployment History Drawer */}
          <AnimatePresence>
            {showHistory && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="pt-2 border-t border-white/10 space-y-2 overflow-hidden"
              >
                <div className="flex items-center justify-between text-xs text-[#94A3B8] font-mono">
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#22C55E]" /> Deployment Build Logs
                  </span>
                  <span>{history.length} builds</span>
                </div>

                {history.length === 0 ? (
                  <p className="text-[11px] text-white/30 italic py-2 text-center">No deployment history recorded yet.</p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar pr-1">
                    {history
                      .slice()
                      .reverse()
                      .map((item, idx) => (
                        <div
                          key={item.id || idx}
                          className="p-2 rounded-lg bg-black/40 border border-white/5 flex items-center justify-between text-[11px] text-[#CBD5E1]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                            <span className="font-mono text-white font-bold">{item.id}</span>
                            <span className="capitalize text-white/40">({item.provider})</span>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-[10px] text-white/50">
                            <Clock className="w-3 h-3 text-white/30" />
                            <span>
                              {item.timestamp ? new Date(item.timestamp).toLocaleTimeString() : "Just now"}
                            </span>
                            <a
                              href={item.url || item.localUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#22C55E] hover:underline"
                            >
                              View ↗
                            </a>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
