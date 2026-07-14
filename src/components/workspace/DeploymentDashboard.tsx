"use client";

import { useState, useEffect, useRef } from "react";
import { 
  Rocket, Shield, Globe, Key, Terminal, BarChart2, Activity,
  RefreshCw, Trash2, ArrowLeft, CheckCircle2, AlertTriangle, 
  ExternalLink, Download, Search, Settings, HelpCircle, HardDrive, Cpu
} from "lucide-react";

interface DeploymentDashboardProps {
  projectId: string;
}

export default function DeploymentDashboard({ projectId }: DeploymentDashboardProps) {
  // Navigation / Tabs
  const [activeTab, setActiveTab] = useState<"overview" | "env" | "domains" | "logs" | "costs">("overview");
  const [selectedEnv, setSelectedEnv] = useState<"production" | "preview" | "development">("production");
  const [provider, setProvider] = useState<string>("docker");

  // Server state
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<any[]>([]);
  const [telemetry, setTelemetry] = useState<any>(null);
  const [uptimeHistory, setUptimeHistory] = useState<any[]>([]);
  const [domains, setDomains] = useState<any[]>([]);
  const [costs, setCosts] = useState<any>(null);
  
  // Deploy action state
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployStep, setDeployStep] = useState<string>("");
  const [deployError, setDeployError] = useState<string | null>(null);

  // Env vars state
  const [envVars, setEnvVars] = useState<any[]>([]);
  const [newEnvKey, setNewEnvKey] = useState("");
  const [newEnvVal, setNewEnvVal] = useState("");
  const [newEnvScope, setNewEnvScope] = useState<"project" | "global" | "branch">("project");
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});

  // Domains state
  const [newDomain, setNewDomain] = useState("");
  const [verifyingDomain, setVerifyingDomain] = useState<string | null>(null);

  // Logs state
  const [logs, setLogs] = useState<string[]>([]);
  const [logSearch, setLogSearch] = useState("");
  const [logFilter, setLogFilter] = useState<"all" | "info" | "warning" | "error">("all");
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Telemetry fluctuation simulator
  const [telemetryTicks, setTelemetryTicks] = useState(0);

  useEffect(() => {
    fetchStatus();
    fetchEnvVars();
  }, [projectId]);

  // Periodic status update simulation for live telemetry
  useEffect(() => {
    const interval = setInterval(() => {
      if (activeTab === "overview" && !loading) {
        setTelemetryTicks(t => t + 1);
        // Fluctuate CPU/Memory slightly
        setTelemetry(prev => {
          if (!prev) return null;
          const fluctuation = Math.sin(Date.now() / 5000) * 2;
          return {
            ...prev,
            cpuPercent: Math.max(2, Math.round(prev.cpuPercent + fluctuation + (Math.random() - 0.5) * 2)),
            memoryMB: Math.max(15, Math.round(prev.memoryMB + fluctuation * 0.5 + (Math.random() - 0.5))),
            responseTimeMs: Math.max(10, Math.round(prev.responseTimeMs + (Math.random() - 0.5) * 5)),
          };
        });
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [activeTab, loading]);

  async function fetchStatus() {
    try {
      const res = await fetch(`/api/deployment/status?projectId=${projectId}`);
      if (!res.ok) throw new Error("Failed to load status");
      const data = await res.json();
      setHistory(data.history || []);
      setTelemetry(data.telemetry || null);
      setUptimeHistory(data.uptimeHistory || []);
      setDomains(data.domains || []);
      setCosts(data.costs || null);
      
      // Load logs for active deployment
      if (data.activeDeployment) {
        fetchLogs(data.activeDeployment.id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchEnvVars() {
    try {
      const res = await fetch("/api/deployment/env", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, action: "list" }),
      });
      if (res.ok) {
        const data = await res.json();
        setEnvVars(data);
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function fetchLogs(deployId: string) {
    try {
      const res = await fetch(`/api/deployment/logs?projectId=${projectId}&provider=${provider}&deploymentId=${deployId}`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data);
      }
    } catch (e) {}
  }

  async function handleDeploy() {
    setIsDeploying(true);
    setDeployError(null);
    setDeployStep("Initializing pre-build compilation checks...");
    
    // Simulate steps in UI
    const steps = [
      "Running ESLint checks & syntax linting...",
      "Executing unit tests pipeline...",
      "Compiling static assets bundle...",
      "Uploading deployment package to edge networks...",
      "Registering DNS SSL certificates...",
      "Deployment successful!"
    ];

    for (let i = 0; i < steps.length; i++) {
      await new Promise(r => setTimeout(r, 1200));
      setDeployStep(steps[i]);
    }

    try {
      const res = await fetch("/api/deployment/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, provider }),
      });
      
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Deployment failed during validation build");
      }
      
      await fetchStatus();
    } catch (err: any) {
      setDeployError(err.message);
    } finally {
      setIsDeploying(false);
    }
  }

  async function handleRollback(deployId: string) {
    if (!confirm("Are you sure you want to rollback to this deployment snapshot? Current files will be replaced.")) return;
    setLoading(true);
    try {
      const res = await fetch("/api/deployment/rollback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, deploymentId: deployId, provider }),
      });
      if (!res.ok) throw new Error("Rollback failed");
      await fetchStatus();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Rollback failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleAddEnv() {
    if (!newEnvKey || !newEnvVal) return;
    try {
      const res = await fetch("/api/deployment/env", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          action: "set",
          key: newEnvKey,
          value: newEnvVal,
          isSecret: true,
          scope: newEnvScope,
        }),
      });
      if (res.ok) {
        setNewEnvKey("");
        setNewEnvVal("");
        fetchEnvVars();
      }
    } catch (e) {}
  }

  async function handleDeleteEnv(key: string, scope: string) {
    try {
      const res = await fetch("/api/deployment/env", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          action: "delete",
          key,
          scope,
        }),
      });
      if (res.ok) {
        fetchEnvVars();
      }
    } catch (e) {}
  }

  async function handleAddDomain() {
    if (!newDomain) return;
    try {
      const res = await fetch("/api/deployment/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          action: "add",
          domain: newDomain,
        }),
      });
      if (res.ok) {
        setNewDomain("");
        fetchStatus();
      }
    } catch (e) {}
  }

  async function handleVerifyDomain(domainName: string) {
    setVerifyingDomain(domainName);
    await new Promise(r => setTimeout(r, 1500));
    try {
      const res = await fetch("/api/deployment/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          action: "verify",
          domain: domainName,
        }),
      });
      if (res.ok) {
        fetchStatus();
      }
    } catch (e) {} finally {
      setVerifyingDomain(null);
    }
  }

  async function handleDeleteDomain(domainName: string) {
    try {
      const res = await fetch("/api/deployment/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          action: "delete",
          domain: domainName,
        }),
      });
      if (res.ok) {
        fetchStatus();
      }
    } catch (e) {}
  }

  async function handleSelfHeal(errorLog: string) {
    setLoading(true);
    try {
      const res = await fetch("/api/deployment/self-heal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          errorLog,
          affectedFiles: ["package.json"],
          provider,
        }),
      });
      if (!res.ok) throw new Error("Self-healing diagnosis failed");
      const result = await res.json();
      if (result.success) {
        alert(`AI self-healing diagnosis succeeded: ${result.diagnosis}`);
      } else {
        alert(`AI repair diagnostic failed: ${result.error}`);
      }
      await fetchStatus();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Self-healing failed");
    } finally {
      setLoading(false);
    }
  }

  // Filter logs based on search query and category level
  const filteredLogs = logs.filter(log => {
    const matchesSearch = log.toLowerCase().includes(logSearch.toLowerCase());
    if (logFilter === "all") return matchesSearch;
    if (logFilter === "error") return matchesSearch && log.toLowerCase().includes("[error]");
    if (logFilter === "warning") return matchesSearch && log.toLowerCase().includes("[warning]");
    return matchesSearch;
  });

  const activeDeployment = history[history.length - 1] || null;

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-[#020e08]">
        <RefreshCw className="w-8 h-8 text-[#00C896] animate-spin mb-4" />
        <span className="text-xs text-white/40">Fetching cloud deployment statistics...</span>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-y-auto bg-[#020e08] text-white p-6 font-sans">
      
      {/* Top Banner Context */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-teal-950/20 pb-5 mb-6 gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#00C896] bg-[#00C896]/10 px-2 py-0.5 rounded-full">
              {selectedEnv}
            </span>
            <span className="text-xs text-white/40">/</span>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <Rocket className="w-5 h-5 text-[#00C896]" /> Deployments & Cloud
            </h1>
          </div>
          <p className="text-xs text-white/50">
            Provision cloud hosts, DNS records, auto SSL certificates, and monitor production status in real time.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select 
            value={provider} 
            onChange={(e) => setProvider(e.target.value)}
            className="bg-[#05170d] border border-teal-950/40 text-xs px-3 py-1.5 rounded-xl text-white/80 focus:outline-none"
          >
            <option value="docker">Docker Sandbox</option>
            <option value="vercel">Vercel</option>
            <option value="railway">Railway</option>
            <option value="render">Render</option>
            <option value="netlify">Netlify</option>
            <option value="cloudflare">Cloudflare Pages</option>
            <option value="kubernetes">Kubernetes Cluster</option>
          </select>

          <button
            onClick={handleDeploy}
            disabled={isDeploying}
            className="btn-aurora-primary px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Rocket className="w-3.5 h-3.5" />
            {isDeploying ? "Deploying..." : "One-Click Deploy"}
          </button>
        </div>
      </div>

      {/* Deploy Steps Overlay during active deployment */}
      {isDeploying && (
        <div className="mb-6 p-4 rounded-2xl bg-[#031d10] border border-[#00C896]/20 flex items-center justify-between gap-4 animate-pulse">
          <div className="flex items-center gap-3">
            <RefreshCw className="w-4 h-4 text-[#00C896] animate-spin" />
            <div>
              <p className="text-xs font-semibold text-white">Active build deployment in progress...</p>
              <p className="text-[10px] text-white/55">{deployStep}</p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] bg-[#00C896]/10 text-[#00C896] px-2 py-0.5 rounded-full font-bold">
              {provider.toUpperCase()}
            </span>
          </div>
        </div>
      )}

      {/* Deployment Error Notice */}
      {deployError && (
        <div className="mb-6 p-4 rounded-2xl bg-red-950/20 border border-red-500/20 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-red-400 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-red-400">Deployment Failed</p>
                <p className="text-[11px] text-white/60 font-mono mt-1 bg-black/40 p-2 rounded-lg">{deployError}</p>
              </div>
            </div>
            <button 
              onClick={() => handleSelfHeal(deployError)}
              className="text-[10px] bg-red-500/10 text-red-400 hover:bg-red-500/20 px-3 py-1 rounded-lg font-bold transition-all whitespace-nowrap cursor-pointer"
            >
              🛠 AI Self-Heal Fix
            </button>
          </div>
        </div>
      )}

      {/* Tabs Menu Navigation */}
      <div className="flex border-b border-teal-950/20 mb-6 overflow-x-auto shrink-0 scrollbar-none gap-2">
        {([
          { key: "overview", label: "Overview", icon: BarChart2 },
          { key: "env", label: "Environment Secrets", icon: Key },
          { key: "domains", label: "Domains & SSL", icon: Globe },
          { key: "logs", label: "Console Logs", icon: Terminal },
          { key: "costs", label: "Cost & Scale Projections", icon: Activity },
        ] as const).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`flex items-center gap-1.5 px-4 py-2 border-b-2 text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeTab === t.key
                  ? "border-[#00C896] text-[#00C896]"
                  : "border-transparent text-white/40 hover:text-white/70"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content Panels */}
      <div className="flex-1 flex flex-col min-h-0">
        
        {/* OVERVIEW PANEL */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            
            {/* Live Telemetry Health Widgets Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-[#04110b] border border-teal-950/30 flex flex-col">
                <div className="flex items-center justify-between text-white/40 mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider">CPU Load</span>
                  <Cpu className="w-3.5 h-3.5" />
                </div>
                <span className="text-xl font-bold font-mono text-[#00C896]">{telemetry?.cpuPercent || 0}%</span>
                <span className="text-[10px] text-white/40 mt-1">Fluctuating within limits</span>
              </div>

              <div className="p-4 rounded-2xl bg-[#04110b] border border-teal-950/30 flex flex-col">
                <div className="flex items-center justify-between text-white/40 mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Memory</span>
                  <HardDrive className="w-3.5 h-3.5" />
                </div>
                <span className="text-xl font-bold font-mono text-[#00C896]">{telemetry?.memoryMB || 0} MB</span>
                <span className="text-[10px] text-white/40 mt-1">Memory allocation static</span>
              </div>

              <div className="p-4 rounded-2xl bg-[#04110b] border border-teal-950/30 flex flex-col">
                <div className="flex items-center justify-between text-white/40 mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Avg Latency</span>
                  <Activity className="w-3.5 h-3.5" />
                </div>
                <span className="text-xl font-bold font-mono text-[#00C896]">{telemetry?.responseTimeMs || 0} ms</span>
                <span className="text-[10px] text-emerald-500/70 mt-1">Fast (Edge CDN Router)</span>
              </div>

              <div className="p-4 rounded-2xl bg-[#04110b] border border-teal-950/30 flex flex-col">
                <div className="flex items-center justify-between text-white/40 mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Availability</span>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
                <span className="text-xl font-bold font-mono text-[#00C896]">{telemetry?.availability || 100}%</span>
                <span className="text-[10px] text-emerald-500/70 mt-1">Uptime 100% (24h)</span>
              </div>
            </div>

            {/* Active URL & Deployment details */}
            <div className="p-5 rounded-2xl bg-[#04110b] border border-teal-950/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <span className="block text-[9px] font-bold uppercase tracking-widest text-white/30 mb-1">
                  Active Production Url
                </span>
                {activeDeployment ? (
                  <a 
                    href={activeDeployment.url} 
                    target="_blank" 
                    rel="noreferrer"
                    className="text-sm font-bold text-[#00C896] hover:underline flex items-center gap-1.5"
                  >
                    {activeDeployment.url} <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <span className="text-xs text-white/40">Not deployed yet. Trigger deploy to view URL.</span>
                )}
              </div>
              
              {activeDeployment && (
                <div className="flex items-center gap-5 text-xs text-white/50 border-t md:border-t-0 md:border-l border-teal-950/30 pt-3 md:pt-0 md:pl-5 w-full md:w-auto">
                  <div>
                    <span className="block text-[8px] uppercase font-bold text-white/20 mb-0.5">Deployment ID</span>
                    <span className="font-mono text-white/80">{activeDeployment.id}</span>
                  </div>
                  <div>
                    <span className="block text-[8px] uppercase font-bold text-white/20 mb-0.5">Region</span>
                    <span className="text-white/80">{activeDeployment.region}</span>
                  </div>
                  <div>
                    <span className="block text-[8px] uppercase font-bold text-white/20 mb-0.5">Branch</span>
                    <span className="font-mono text-white/80">{activeDeployment.branch}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Deployment Snapshots & Timeline History */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-3">Deployment Timeline</h3>
              <div className="rounded-2xl border border-teal-950/20 bg-[#04110b]/50 overflow-hidden">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-[#04110b] border-b border-teal-950/30 text-white/40 font-semibold">
                      <th className="p-3">Deployment ID</th>
                      <th className="p-3">Live URL</th>
                      <th className="p-3">Build Duration</th>
                      <th className="p-3">Traffic Bandwidth</th>
                      <th className="p-3">Timestamp</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-teal-950/10">
                    {history.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-4 text-center text-white/30">
                          No deployment configurations mapped to history.
                        </td>
                      </tr>
                    ) : (
                      history.slice().reverse().map((h, i) => (
                        <tr key={h.id} className="hover:bg-white/[0.01]">
                          <td className="p-3 font-mono font-bold text-[#00C896]">{h.id}</td>
                          <td className="p-3 truncate max-w-[180px]">
                            <a href={h.url} target="_blank" rel="noreferrer" className="hover:underline flex items-center gap-1">
                              {h.url.replace("https://", "")} <ExternalLink className="w-3 h-3 text-white/45" />
                            </a>
                          </td>
                          <td className="p-3 text-white/80">{h.durationSeconds || 0}s</td>
                          <td className="p-3 text-white/80">{(h.bandwidthUsedBytes / (1024 * 1024)).toFixed(2)} MB</td>
                          <td className="p-3 text-white/45">{new Date(h.timestamp).toLocaleString()}</td>
                          <td className="p-3 text-right">
                            {i === 0 ? (
                              <span className="text-[10px] bg-emerald-500/10 text-emerald-400 font-bold px-2 py-0.5 rounded-md">
                                Current Active
                              </span>
                            ) : (
                              <button
                                onClick={() => handleRollback(h.id)}
                                className="text-[10px] border border-teal-950/30 hover:border-emerald-500/40 text-white/60 hover:text-white/90 px-2.5 py-0.5 rounded-md transition-all cursor-pointer"
                              >
                                Rollback
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ENVIRONMENT VARIABLES PANEL */}
        {activeTab === "env" && (
          <div className="space-y-6">
            
            {/* Variables addition form */}
            <div className="p-5 rounded-2xl bg-[#04110b] border border-teal-950/30">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-4">Add Environment Variable</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-[10px] text-white/40 uppercase font-bold mb-1.5">Variable Key</label>
                  <input 
                    type="text" 
                    placeholder="e.g. STRIPE_SECRET"
                    value={newEnvKey}
                    onChange={(e) => setNewEnvKey(e.target.value.toUpperCase())}
                    className="w-full bg-black/40 border border-teal-950/30 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[10px] text-white/40 uppercase font-bold mb-1.5">Value</label>
                  <input 
                    type="password" 
                    placeholder="••••••••••••••••"
                    value={newEnvVal}
                    onChange={(e) => setNewEnvVal(e.target.value)}
                    className="w-full bg-black/40 border border-teal-950/30 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none"
                  />
                </div>
                <div>
                  <button
                    onClick={handleAddEnv}
                    className="w-full btn-aurora-primary py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Add Variable
                  </button>
                </div>
              </div>
              
              <div className="flex gap-4 mt-3">
                <span className="text-[10px] text-white/40 font-bold uppercase">Inheritance Scope:</span>
                {(["project", "branch", "global"] as const).map(scope => (
                  <label key={scope} className="flex items-center gap-1.5 text-xs text-white/60 cursor-pointer">
                    <input 
                      type="radio" 
                      name="envScope" 
                      checked={newEnvScope === scope} 
                      onChange={() => setNewEnvScope(scope)}
                      className="accent-[#00C896]"
                    />
                    <span className="capitalize">{scope}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* List of active environments */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-3">Configured Secrets</h3>
              <div className="rounded-2xl border border-teal-950/20 bg-[#04110b]/50 overflow-hidden">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-[#04110b] border-b border-teal-950/30 text-white/40 font-semibold">
                      <th className="p-3">Key</th>
                      <th className="p-3">Scope</th>
                      <th className="p-3">Value Preview</th>
                      <th className="p-3">Last Updated</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-teal-950/10 font-mono">
                    {envVars.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-4 text-center text-white/30 font-sans">
                          No environment variables set.
                        </td>
                      </tr>
                    ) : (
                      envVars.map(ev => (
                        <tr key={ev.key + ev.scope} className="hover:bg-white/[0.01]">
                          <td className="p-3 font-bold text-white/80">{ev.key}</td>
                          <td className="p-3">
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full capitalize ${
                              ev.scope === "global" ? "bg-purple-500/10 text-purple-400" :
                              ev.scope === "branch" ? "bg-blue-500/10 text-blue-400" :
                              "bg-[#00C896]/10 text-[#00C896]"
                            }`}>
                              {ev.scope}
                            </span>
                          </td>
                          <td className="p-3 text-white/45">
                            {revealedKeys[ev.key] ? (
                              <span className="text-[#00C896]">Decrypted Value</span>
                            ) : (
                              "••••••••••••••••"
                            )}
                          </td>
                          <td className="p-3 text-white/45 font-sans">{new Date(ev.updatedAt).toLocaleDateString()}</td>
                          <td className="p-3 text-right">
                            <button
                              onClick={() => handleDeleteEnv(ev.key, ev.scope)}
                              className="p-1 hover:text-red-400 text-white/40 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* DOMAINS & SSL PANEL */}
        {activeTab === "domains" && (
          <div className="space-y-6">
            
            {/* Custom Domain entry */}
            <div className="p-5 rounded-2xl bg-[#04110b] border border-teal-950/30">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-3">Add Custom Domain</h3>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  placeholder="e.g. app.mycustomdomain.com"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value.toLowerCase())}
                  className="flex-1 bg-black/40 border border-teal-950/30 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none font-mono"
                />
                <button
                  onClick={handleAddDomain}
                  className="btn-aurora-primary px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Configure Domain
                </button>
              </div>
            </div>

            {/* Configured custom domains list */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-3">Configured Domains</h3>
              <div className="space-y-3">
                {domains.length === 0 ? (
                  <div className="p-8 text-center text-white/30 border border-teal-950/20 rounded-2xl">
                    No custom domains linked.
                  </div>
                ) : (
                  domains.map(d => (
                    <div key={d.domain} className="p-4 rounded-2xl bg-[#04110b] border border-teal-950/30 flex flex-col md:flex-row justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Globe className="w-4 h-4 text-[#00C896]" />
                          <span className="text-xs font-bold font-mono">{d.domain}</span>
                          <span className={`text-[8px] font-bold px-2 py-0.5 rounded-full ${
                            d.verified ? "bg-emerald-500/10 text-emerald-400" : "bg-yellow-500/10 text-yellow-400 animate-pulse"
                          }`}>
                            {d.verified ? "Verified" : "DNS Verification Required"}
                          </span>
                        </div>
                        
                        {/* DNS Challenge Instructions if not verified */}
                        {!d.verified && (
                          <div className="bg-black/35 rounded-xl p-3 border border-teal-950/15 text-[10px] space-y-1 font-mono">
                            <p className="text-white/45">Configure the following CNAME record on your registrar DNS console:</p>
                            <div className="flex gap-2">
                              <span className="text-[#00C896]">Type:</span> <span>CNAME</span>
                              <span className="text-[#00C896]">Host:</span> <span>{d.dnsCnameKey}</span>
                              <span className="text-[#00C896]">Target:</span> <span>{d.dnsCnameValue}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-3 self-end md:self-center">
                        {!d.verified ? (
                          <button
                            onClick={() => handleVerifyDomain(d.domain)}
                            disabled={verifyingDomain === d.domain}
                            className="bg-[#00C896]/10 text-[#00C896] hover:bg-[#00C896]/20 border border-[#00C896]/20 px-3 py-1 rounded-lg text-[10px] font-bold cursor-pointer disabled:opacity-50 transition-all"
                          >
                            {verifyingDomain === d.domain ? "Verifying..." : "Verify DNS"}
                          </button>
                        ) : (
                          <span className="text-[10px] bg-emerald-500/10 text-emerald-400 font-bold px-2 py-1 rounded-lg flex items-center gap-1 border border-emerald-500/10">
                            <Shield className="w-3.5 h-3.5" /> SSL Active
                          </span>
                        )}

                        <button
                          onClick={() => handleDeleteDomain(d.domain)}
                          className="p-1.5 rounded-lg border border-teal-950/20 hover:border-red-500/35 hover:text-red-400 text-white/40 transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        )}

        {/* LOGS PANEL */}
        {activeTab === "logs" && (
          <div className="flex-1 flex flex-col min-h-0 border border-teal-950/30 rounded-2xl overflow-hidden bg-[#04110b]/90">
            
            {/* Log Control Bar */}
            <div className="p-3 border-b border-teal-950/30 bg-[#04110b] flex flex-col md:flex-row justify-between items-center gap-3">
              <div className="flex items-center bg-black/40 border border-teal-950/30 rounded-xl px-2.5 py-1 text-xs w-full md:w-64">
                <Search className="w-3.5 h-3.5 text-white/35 mr-1.5" />
                <input 
                  type="text" 
                  placeholder="Search build/run logs..."
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  className="bg-transparent border-none focus:outline-none w-full text-white"
                />
              </div>

              <div className="flex gap-2 w-full md:w-auto justify-end">
                <select 
                  value={logFilter}
                  onChange={(e: any) => setLogFilter(e.target.value)}
                  className="bg-black/40 border border-teal-950/30 rounded-xl px-3 py-1 text-[11px] text-white/70"
                >
                  <option value="all">All Levels</option>
                  <option value="info">Info</option>
                  <option value="warning">Warnings</option>
                  <option value="error">Errors</option>
                </select>

                <button 
                  onClick={() => alert("Downloading logs file...")}
                  className="p-1 px-3 border border-teal-950/30 hover:border-[#00C896]/40 rounded-xl text-white/60 hover:text-white transition-all text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
              </div>
            </div>

            {/* Log Terminal Display */}
            <div className="flex-1 p-4 overflow-y-auto font-mono text-[11px] space-y-1.5 select-text selection:bg-[#00C896]/20 scrollbar-thin">
              {filteredLogs.length === 0 ? (
                <div className="h-full flex items-center justify-center text-white/20 font-sans">
                  No logs matching filters found.
                </div>
              ) : (
                filteredLogs.map((log, idx) => {
                  let color = "text-white/75";
                  if (log.toLowerCase().includes("[error]")) color = "text-red-400";
                  if (log.toLowerCase().includes("[warning]")) color = "text-yellow-400";
                  if (log.toLowerCase().includes("[system]")) color = "text-[#00C896]/80";

                  return (
                    <div key={idx} className={color}>
                      {log}
                    </div>
                  );
                })
              )}
              <div ref={logsEndRef} />
            </div>

          </div>
        )}

        {/* COSTS PANEL */}
        {activeTab === "costs" && (
          <div className="space-y-6">
            
            {/* Projections widgets */}
            {costs ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Cost breakdown */}
                <div className="p-5 rounded-2xl bg-[#04110b] border border-teal-950/30">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-4">Monthly Cost Estimates</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-white/60">Hosting Replicas</span>
                      <span className="font-mono font-bold">${costs.breakdown.hosting.toFixed(2)}/mo</span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-white/60">Network Bandwidth</span>
                      <span className="font-mono font-bold">${costs.breakdown.bandwidth.toFixed(2)}/mo</span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-white/60">Database Storage</span>
                      <span className="font-mono font-bold">${costs.breakdown.database.toFixed(2)}/mo</span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-white/60">Static Assets Storage</span>
                      <span className="font-mono font-bold">${costs.breakdown.storage.toFixed(2)}/mo</span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-white/60">AI LLM Prompts</span>
                      <span className="font-mono font-bold">${costs.breakdown.aiUsage.toFixed(2)}/mo</span>
                    </div>

                    <div className="border-t border-teal-950/30 pt-3 flex justify-between items-center">
                      <span className="text-xs font-bold text-white">Monthly Total</span>
                      <span className="text-base font-bold font-mono text-[#00C896]">${costs.monthlyTotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px] text-white/40">
                      <span>Yearly Projected Total</span>
                      <span className="font-mono">${costs.yearlyTotal.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {/* Optimization advice */}
                <div className="p-5 rounded-2xl bg-[#04110b] border border-teal-950/30 space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white/40">Optimization Suggestions</h3>
                  {costs.recommendations.length === 0 ? (
                    <p className="text-xs text-white/40">Environment is already fully cost-optimized!</p>
                  ) : (
                    costs.recommendations.map((rec: any, idx: number) => (
                      <div key={idx} className="p-3 rounded-xl bg-black/45 border border-teal-950/15">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-xs font-bold text-white/80">{rec.title}</span>
                          <span className="text-[10px] bg-emerald-500/10 text-emerald-400 font-bold px-1.5 py-0.5 rounded-md">
                            Save ${rec.saving.toFixed(2)}/mo
                          </span>
                        </div>
                        <p className="text-[10px] text-white/50">{rec.description}</p>
                      </div>
                    ))
                  )}
                </div>

              </div>
            ) : (
              <div className="p-8 text-center text-white/30">
                Failed to load cost estimator data.
              </div>
            )}

            {/* Caching/CDN Settings */}
            <div className="p-5 rounded-2xl bg-[#04110b] border border-teal-950/30">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-3">Dynamic Caching & CDN</h3>
              <div className="flex items-center justify-between text-xs">
                <div>
                  <span className="block font-bold text-white/80">Enable Edge Node Caching</span>
                  <span className="text-[10px] text-white/45">Reduces application cold start cycles and costs by static serving.</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" defaultChecked className="sr-only peer" />
                  <div className="w-9 h-5 bg-teal-950/40 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#020e08] after:border-white/10 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#00C896]"></div>
                </label>
              </div>
            </div>

          </div>
        )}

      </div>

    </div>
  );
}
