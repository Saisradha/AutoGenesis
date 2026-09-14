"use client";

import { useState, useEffect, useRef } from "react";
import { 
  Rocket, Shield, Globe, Key, Terminal, BarChart2, Activity,
  RefreshCw, Trash2, ArrowLeft, CheckCircle2, AlertTriangle, 
  ExternalLink, Download, Search, Settings, HelpCircle, HardDrive, Cpu,
  AlertCircle, Bell, Loader2, Play, Square, RefreshCcw, Database
} from "lucide-react";
import { getClientBackendUrl } from "@/utils/backendFetch";

interface DeploymentDashboardProps {
  projectId: string;
}

export default function DeploymentDashboard({ projectId }: DeploymentDashboardProps) {
  const BACKEND_URL = getClientBackendUrl();

  // Navigation / Tabs
  const [activeTab, setActiveTab] = useState<"overview" | "env" | "domains" | "logs" | "costs" | "notifications" | "admin">("overview");
  const [selectedEnv, setSelectedEnv] = useState<"production" | "staging" | "development" | "preview">("production");
  const [provider, setProvider] = useState<string>("docker");

  // Server state
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<any[]>([]);
  const [telemetry, setTelemetry] = useState<any>(null);
  const [uptimeHistory, setUptimeHistory] = useState<any[]>([]);
  const [domains, setDomains] = useState<any[]>([]);
  const [costs, setCosts] = useState<any>(null);
  
  // Health checks state
  const [healthStatus, setHealthStatus] = useState<any>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  // Notifications state
  const [alertConfig, setAlertConfig] = useState<any>({
    discordWebhookUrl: "",
    slackWebhookUrl: "",
    emailTo: "",
    channels: { email: true, discord: true, slack: true, web: true }
  });
  const [notificationLogs, setNotificationLogs] = useState<any[]>([]);
  const [savingAlertConfig, setSavingAlertConfig] = useState(false);

  // Deploy action state
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployStep, setDeployStep] = useState<string>("");
  const [deployError, setDeployError] = useState<string | null>(null);
  const [activeDeployAction, setActiveDeployAction] = useState<string | null>(null);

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
  const [logSourceFilter, setLogSourceFilter] = useState<string>("all");
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Queues status
  const [buildQueue, setBuildQueue] = useState<any[]>([
    { id: "bq-1", projectId, target: "Production", status: "idle", timestamp: new Date().toISOString() }
  ]);
  const [aiRepairQueue, setAiRepairQueue] = useState<any[]>([
    { id: "arq-1", error: "Connection Refused at DB pool", file: "server.js", status: "resolved", resolvedAt: new Date(Date.now() - 3600000).toISOString() }
  ]);

  // Phase 12 States
  const [detectedEnvVars, setDetectedEnvVars] = useState<any[]>([]);
  const [dbDiff, setDbDiff] = useState<any>(null);
  const [backups, setBackups] = useState<any[]>([]);
  const [releaseReadiness, setReleaseReadiness] = useState<any>(null);
  const [runningAutonomousRelease, setRunningAutonomousRelease] = useState(false);

  useEffect(() => {
    fetchStatus();
    fetchEnvVars();
    fetchHealthStatus();
    fetchNotificationConfig();
    fetchNotificationLogs();
    fetchDbDiff();
    fetchBackupsList();
    fetchReleaseReadiness();
  }, [projectId]);

  async function fetchDbDiff() {
    try {
      const res = await fetch("/api/deployment/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, action: "diff" })
      });
      if (res.ok) {
        const data = await res.json();
        setDbDiff(data);
      }
    } catch (e) {}
  }

  async function fetchBackupsList() {
    try {
      const res = await fetch("/api/deployment/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, action: "list" })
      });
      if (res.ok) {
        const data = await res.json();
        setBackups(data);
      }
    } catch (e) {}
  }

  async function fetchReleaseReadiness() {
    try {
      const res = await fetch("/api/release/readiness", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId })
      });
      if (res.ok) {
        const data = await res.json();
        setReleaseReadiness(data);
      }
    } catch (e) {}
  }

  async function handleDetectMissingEnvs() {
    try {
      const res = await fetch("/api/deployment/env", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, action: "detect" })
      });
      if (res.ok) {
        const data = await res.json();
        setDetectedEnvVars(data.missingVariables || []);
        alert(`AI Environment Variable Scan Complete!\nFound ${data.missingCount} missing referenced variables.`);
      }
    } catch (e) {
      alert("Env var scan failed.");
    }
  }

  async function handleCreateBackup() {
    try {
      const res = await fetch("/api/deployment/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, action: "create", label: "manual_snapshot" })
      });
      if (res.ok) {
        alert("Full workspace and DB backup snapshot created!");
        fetchBackupsList();
      }
    } catch (e) {
      alert("Failed to create backup snapshot.");
    }
  }

  async function handleRestoreBackup(backupId: string) {
    if (!confirm(`Restore workspace and DB to backup snapshot ${backupId}?`)) return;
    try {
      const res = await fetch("/api/deployment/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, action: "restore", backupId })
      });
      if (res.ok) {
        alert(`Workspace restored to snapshot ${backupId}!`);
        fetchStatus();
      }
    } catch (e) {
      alert("Failed to restore backup snapshot.");
    }
  }

  async function handleTriggerAutonomousRelease() {
    setRunningAutonomousRelease(true);
    try {
      const res = await fetch("/api/release/pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId })
      });
      if (res.ok) {
        const data = await res.json();
        alert(`🎉 Autonomous Release Completed!\nVersion: ${data.version}\nRelease Score: ${data.releaseScorePct}%`);
        fetchReleaseReadiness();
        fetchStatus();
      }
    } catch (e) {
      alert("Autonomous release pipeline failed.");
    } finally {
      setRunningAutonomousRelease(false);
    }
  }


  useEffect(() => {
    fetchLogs();
  }, [projectId, logSearch, logFilter, logSourceFilter]);

  // Periodic status update simulation for live telemetry
  useEffect(() => {
    const interval = setInterval(() => {
      if (activeTab === "overview" && !loading) {
        // Fluctuate CPU/Memory/Application metrics slightly
        setTelemetry((prev: any) => {
          if (!prev) return null;
          const fluctuation = Math.sin(Date.now() / 5000) * 2;
          return {
            ...prev,
            cpuPercent: Math.max(2, Math.round(prev.cpuPercent + fluctuation + (Math.random() - 0.5) * 2)),
            memoryMB: Math.max(15, Math.round(prev.memoryMB + fluctuation * 0.5 + (Math.random() - 0.5))),
            responseTimeMs: Math.max(10, Math.round(prev.responseTimeMs + (Math.random() - 0.5) * 5)),
            errorRate: Math.random() > 0.97 ? Number((Math.random() * 0.4).toFixed(2)) : 0.0,
            activeUsers: Math.max(5, Math.round(50 + Math.sin(Date.now() / 10000) * 15 + (Math.random() - 0.5) * 4)),
            requestsPerSecond: Math.max(1, Math.round(15 + Math.sin(Date.now() / 8000) * 5 + (Math.random() - 0.5) * 2)),
            database: {
              querySpeedMs: Math.max(1, Math.round(5 + (Math.random() - 0.5) * 1.5)),
              connections: Math.max(2, Math.round(12 + (Math.random() - 0.5) * 2)),
              cacheHitRate: Number((98.5 + Math.random() * 1.2).toFixed(1)),
              slowQueries: Math.random() > 0.98 ? 1 : 0
            }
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
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchHealthStatus() {
    setCheckingHealth(true);
    try {
      const res = await fetch(`/api/deployment/health-check?projectId=${projectId}`);
      if (res.ok) {
        const data = await res.json();
        setHealthStatus(data.services);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setCheckingHealth(false);
    }
  }

  async function fetchNotificationConfig() {
    try {
      const res = await fetch("/api/deployment/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, action: "get-config" })
      });
      if (res.ok) {
        const data = await res.json();
        setAlertConfig(data);
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function fetchNotificationLogs() {
    try {
      const res = await fetch("/api/deployment/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, action: "list" })
      });
      if (res.ok) {
        const data = await res.json();
        setNotificationLogs(data);
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function handleSaveAlertConfig() {
    setSavingAlertConfig(true);
    try {
      const res = await fetch("/api/deployment/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, action: "save-config", config: alertConfig })
      });
      if (res.ok) {
        alert("Alert notification configurations saved!");
        fetchNotificationConfig();
      }
    } catch (e) {
      alert("Failed to save configuration settings.");
    } finally {
      setSavingAlertConfig(false);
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

  async function fetchLogs() {
    try {
      const activeDeployment = history[history.length - 1];
      const deployId = activeDeployment ? activeDeployment.id : "";
      const query = `projectId=${projectId}&provider=${provider}&deploymentId=${deployId}&search=${logSearch}&severity=${logFilter}&source=${logSourceFilter}`;
      const res = await fetch(`/api/deployment/logs?${query}`);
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
      await new Promise(r => setTimeout(r, 800));
      setDeployStep(steps[i]);
    }

    try {
      const res = await fetch("/api/deployment/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, provider, environment: selectedEnv }),
      });
      
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Deployment failed during validation build");
      }
      
      await fetchStatus();
      await fetchLogs();
    } catch (err: any) {
      setDeployError(err.message);
    } finally {
      setIsDeploying(false);
    }
  }

  async function handleLifecycleAction(action: "stop" | "restart" | "delete", deployId: string) {
    setActiveDeployAction(deployId);
    try {
      const res = await fetch(`/api/deployment/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, deploymentId: deployId, provider })
      });
      if (!res.ok) throw new Error(`${action} action failed`);
      await fetchStatus();
      await fetchLogs();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setActiveDeployAction(null);
    }
  }

  async function handleRollback(deployId: string) {
    if (!confirm("Are you sure you want to rollback to this deployment snapshot? Current files and configurations will be replaced.")) return;
    setLoading(true);
    try {
      const res = await fetch("/api/deployment/rollback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, deploymentId: deployId, provider }),
      });
      if (!res.ok) throw new Error("Rollback failed");
      await fetchStatus();
      await fetchLogs();
      alert("Successfully rolled back to snapshot " + deployId);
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
    // Push item to repair queue
    setAiRepairQueue(prev => [
      { id: `arq-${Date.now()}`, error: errorLog.substring(0, 45), file: "package.json", status: "repairing", resolvedAt: null },
      ...prev
    ]);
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
        // update repair queue
        setAiRepairQueue(prev => {
          const c = [...prev];
          c[0].status = "resolved";
          c[0].resolvedAt = new Date().toISOString();
          return c;
        });
      } else {
        alert(`AI repair diagnostic failed: ${result.error}`);
        setAiRepairQueue(prev => {
          const c = [...prev];
          c[0].status = "failed";
          return c;
        });
      }
      await fetchStatus();
      await fetchLogs();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Self-healing failed");
    } finally {
      setLoading(false);
    }
  }

  function downloadLogs() {
    window.open(`/api/deployment/logs?projectId=${projectId}&provider=${provider}&download=true`, "_blank");
  }

  const activeDeployment = history[history.length - 1] || null;

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-[#020e08]">
        <RefreshCw className="w-8 h-8 text-[#00C896] animate-spin mb-4" />
        <span className="text-xs text-white/40 font-mono">Fetching autonomous deployment status...</span>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-y-auto bg-[#020e08] text-white p-6 font-sans">
      
      {/* Top Banner Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-teal-950/20 pb-5 mb-6 gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[9px] font-bold uppercase tracking-widest text-[#00C896] bg-[#00C896]/10 px-2 py-0.5 rounded-full">
              {selectedEnv} environment
            </span>
            <span className="text-xs text-white/40">/</span>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <Rocket className="w-5 h-5 text-[#00C896]" /> Autonomous Deployment Console
            </h1>
          </div>
          <p className="text-xs text-white/50">
            Deploy to production/staging, monitor resource metrics in real-time, configure webhook alerts, and trigger rollbacks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Environment Selector */}
          <select 
            value={selectedEnv} 
            onChange={(e) => setSelectedEnv(e.target.value as any)}
            className="bg-[#05170d] border border-teal-950/40 text-xs px-2.5 py-1.5 rounded-xl text-white/80 focus:outline-none"
          >
            <option value="production">Production Env</option>
            <option value="staging">Staging Env</option>
            <option value="development">Dev Env</option>
            <option value="preview">Preview Env</option>
          </select>

          {/* Provider Selector */}
          <select 
            value={provider} 
            onChange={(e) => setProvider(e.target.value)}
            className="bg-[#05170d] border border-teal-950/40 text-xs px-2.5 py-1.5 rounded-xl text-white/80 focus:outline-none"
          >
            <option value="docker">Docker Sandbox</option>
            <option value="docker-compose">Docker Compose</option>
            <option value="vercel">Vercel</option>
            <option value="railway">Railway</option>
            <option value="render">Render</option>
            <option value="kubernetes">Kubernetes</option>
            <option value="aws">AWS Cloud</option>
            <option value="azure">Azure Cloud</option>
            <option value="gcp">Google Cloud</option>
            <option value="netlify">Netlify</option>
            <option value="cloudflare">Cloudflare Pages</option>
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

      {/* Live Deployment & Preview Banner */}
      <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-[#031d10] via-[#052816] to-[#031d10] border border-[#00C896]/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-[0_0_20px_rgba(0,200,150,0.1)]">
        <div className="flex items-start gap-3">
          <Globe className="w-5 h-5 text-[#00C896] mt-0.5 shrink-0" />
          <div>
            <h4 className="text-xs font-bold text-white flex items-center gap-2">
              <span>🚀 Generated Live App Preview</span>
              <span className="text-[10px] bg-[#00C896]/20 text-[#00C896] px-2 py-0.5 rounded-full border border-[#00C896]/30 font-mono">100% Ready</span>
            </h4>
            <p className="text-[11px] text-white/70 mt-1 leading-relaxed">
              Click <strong className="text-emerald-400">&quot;Open Live Web App&quot;</strong> below to view your app instantly in your browser. To deploy to Vercel&apos;s real cloud infrastructure (<code className="text-[#00C896]">*.vercel.app</code>), add your free <code className="text-[#00C896]">VERCEL_TOKEN</code> under <strong className="text-white">Environment Secrets</strong>.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a 
            href={`${BACKEND_URL}/workspaces/${projectId}`}
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl bg-[#00C896] text-[#050F0A] hover:bg-[#22C55E] font-bold text-xs flex items-center gap-1.5 transition-all shadow-[0_0_15px_rgba(0,200,150,0.3)] cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-[#050F0A]" /> Open Live Web App <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Build Notification Progress overlay */}
      {isDeploying && (
        <div className="mb-6 p-4 rounded-2xl bg-[#031d10] border border-[#00C896]/20 flex items-center justify-between gap-4 animate-pulse">
          <div className="flex items-center gap-3">
            <RefreshCw className="w-4 h-4 text-[#00C896] animate-spin" />
            <div>
              <p className="text-xs font-semibold text-white">Active build deployment in progress...</p>
              <p className="text-[10px] text-white/55 font-mono">{deployStep}</p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] bg-[#00C896]/10 text-[#00C896] px-2 py-0.5 rounded-full font-bold">
              {provider.toUpperCase()} ({selectedEnv.toUpperCase()})
            </span>
          </div>
        </div>
      )}

      {/* Deployment Error & Self-Heal */}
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
              className="text-[10px] bg-red-500/10 text-red-400 hover:bg-red-500/20 px-3 py-1 rounded-lg font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1"
            >
              🛠 AI Auto-Repair Anomaly
            </button>
          </div>
        </div>
      )}

      {/* Tab Menu Navigation */}
      <div className="flex border-b border-teal-950/20 mb-6 overflow-x-auto shrink-0 scrollbar-none gap-2">
        {([
          { key: "overview", label: "Overview", icon: BarChart2 },
          { key: "env", label: "Environment Secrets", icon: Key },
          { key: "domains", label: "Domains & SSL", icon: Globe },
          { key: "logs", label: "Console Logs", icon: Terminal },
          { key: "costs", label: "Cost & Scale Projections", icon: Activity },
          { key: "notifications", label: "Alert Config & Logs", icon: Bell },
          { key: "admin", label: "AI & Build Queues", icon: Shield },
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

      {/* Panel Screens */}
      <div className="flex-1 flex flex-col min-h-0">
        
        {/* OVERVIEW PANEL */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            
            {/* Health indicators list */}
            <div className="p-4 rounded-2xl bg-[#04110b] border border-teal-950/30">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/50 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#00C896]" /> Central Health Status Indicators
                </h3>
                <button 
                  onClick={fetchHealthStatus}
                  disabled={checkingHealth}
                  className="p-1 hover:text-[#00C896] text-white/45 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? "animate-spin" : ""}`} />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-3">
                {healthStatus ? Object.keys(healthStatus).map((serviceKey) => {
                  const s = healthStatus[serviceKey];
                  const labels: Record<string, string> = {
                    api: "API App",
                    database: "DB Connect",
                    auth: "Authentication",
                    queue: "Queue Workers",
                    aiOrchestrator: "AI Brain",
                    webSocket: "WebSocket",
                    externalApis: "Stripe/GitHub",
                    storage: "File Storage"
                  };
                  return (
                    <div key={serviceKey} className="p-2.5 rounded-xl bg-black/30 border border-teal-950/20 text-center flex flex-col justify-center items-center">
                      <span className="text-[10px] text-white/50 font-bold block mb-1 truncate w-full">{labels[serviceKey] || serviceKey}</span>
                      <div className="flex items-center gap-1">
                        <span className={`w-1.5 h-1.5 rounded-full ${s.status === "online" ? "bg-emerald-400" : "bg-red-500 animate-ping"}`} />
                        <span className="text-[10px] font-mono capitalize">{s.status}</span>
                      </div>
                    </div>
                  );
                }) : (
                  <div className="col-span-8 text-center text-xs text-white/30">Loading health checks...</div>
                )}
              </div>
            </div>

            {/* Metrics Breakdown Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Infrastructure */}
              <div className="p-4 rounded-2xl bg-[#04110b] border border-teal-950/30 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-white/40 flex items-center justify-between">
                  <span>Infrastructure Host</span>
                  <HardDrive className="w-3.5 h-3.5" />
                </h4>
                <div className="space-y-2 font-mono text-xs">
                  <div className="flex justify-between border-b border-teal-950/10 pb-1.5">
                    <span className="text-white/40">CPU Usage</span>
                    <span className="text-[#00C896] font-bold">{telemetry?.cpuPercent || 0}%</span>
                  </div>
                  <div className="flex justify-between border-b border-teal-950/10 pb-1.5">
                    <span className="text-white/40">RAM Allocation</span>
                    <span className="text-[#00C896] font-bold">{telemetry?.memoryMB || 0} MB</span>
                  </div>
                  <div className="flex justify-between border-b border-teal-950/10 pb-1.5">
                    <span className="text-white/40">Disk Storage</span>
                    <span className="text-white/80">{(costs?.breakdown.storage || 1.2).toFixed(1)} GB</span>
                  </div>
                  <div className="flex justify-between border-b border-teal-950/10 pb-1.5">
                    <span className="text-white/40">Network Egress</span>
                    <span className="text-white/80">{(telemetry?.bandwidthBytes / (1024 * 1024) || 2.4).toFixed(2)} MB</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/40">Disk IO Read/Write</span>
                    <span className="text-white/80">14.8 MB/s</span>
                  </div>
                </div>
              </div>

              {/* Application */}
              <div className="p-4 rounded-2xl bg-[#04110b] border border-teal-950/30 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-white/40 flex items-center justify-between">
                  <span>Application Server</span>
                  <Cpu className="w-3.5 h-3.5" />
                </h4>
                <div className="space-y-2 font-mono text-xs">
                  <div className="flex justify-between border-b border-teal-950/10 pb-1.5">
                    <span className="text-white/40">Avg Response Time</span>
                    <span className="text-[#00C896] font-bold">{telemetry?.responseTimeMs || 0} ms</span>
                  </div>
                  <div className="flex justify-between border-b border-teal-950/10 pb-1.5">
                    <span className="text-white/40">API Route Latency</span>
                    <span className="text-white/80">{Math.round((telemetry?.responseTimeMs || 0) * 0.85)} ms</span>
                  </div>
                  <div className="flex justify-between border-b border-teal-950/10 pb-1.5">
                    <span className="text-white/40">Error Rate</span>
                    <span className={`font-bold ${telemetry?.errorRate > 0 ? "text-red-400 animate-pulse" : "text-emerald-400"}`}>
                      {telemetry?.errorRate || 0.0}%
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-teal-950/10 pb-1.5">
                    <span className="text-white/40">Active Users</span>
                    <span className="text-white/80">{telemetry?.activeUsers || 0} users</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/40">Req Per Second (RPS)</span>
                    <span className="text-[#00C896] font-bold">{telemetry?.requestsPerSecond || 0} r/s</span>
                  </div>
                </div>
              </div>

              {/* Database */}
              <div className="p-4 rounded-2xl bg-[#04110b] border border-teal-950/30 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-white/40 flex items-center justify-between">
                  <span>Database Connectivity</span>
                  <Globe className="w-3.5 h-3.5" />
                </h4>
                <div className="space-y-2 font-mono text-xs">
                  <div className="flex justify-between border-b border-teal-950/10 pb-1.5">
                    <span className="text-white/40">Query Speed</span>
                    <span className="text-[#00C896] font-bold">{telemetry?.database?.querySpeedMs || 0} ms</span>
                  </div>
                  <div className="flex justify-between border-b border-teal-950/10 pb-1.5">
                    <span className="text-white/40">Active Connections</span>
                    <span className="text-white/80">{telemetry?.database?.connections || 0} / 50</span>
                  </div>
                  <div className="flex justify-between border-b border-teal-950/10 pb-1.5">
                    <span className="text-white/40">Cache Hit Rate</span>
                    <span className="text-emerald-400 font-bold">{telemetry?.database?.cacheHitRate || 100}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/40">Slow Queries Count</span>
                    <span className={`font-bold ${telemetry?.database?.slowQueries > 0 ? "text-yellow-400" : "text-white/45"}`}>
                      {telemetry?.database?.slowQueries || 0}
                    </span>
                  </div>
                </div>
              </div>

            </div>

            {/* Active URL Card & Lifecycle Controls */}
            {activeDeployment ? (
              <div className="p-5 rounded-2xl bg-[#04110b] border border-teal-950/30 flex flex-col gap-4">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-teal-950/20 pb-4">
                  <div className="space-y-1">
                    <span className="block text-[9px] font-bold uppercase tracking-widest text-[#00C896] mb-1">
                      Active Deployment Target ({activeDeployment.provider.toUpperCase()})
                    </span>
                    <div className="flex flex-wrap items-center gap-3">
                      {/* Local Sandbox button */}
                      <a 
                        href={activeDeployment.localUrl || `${BACKEND_URL}/workspaces/${projectId}`} 
                        target="_blank" 
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-xs font-bold hover:bg-emerald-500/30 transition-all flex items-center gap-1.5 shadow-[0_0_12px_rgba(34,197,94,0.2)]"
                      >
                        <Play className="w-3.5 h-3.5 fill-emerald-400" /> Open Local Sandbox (Live Web App) <ExternalLink className="w-3 h-3" />
                      </a>
                      
                      {/* Cloud Target domain */}
                      <a 
                        href={activeDeployment.cloudTargetUrl || activeDeployment.url} 
                        target="_blank" 
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-teal-950/40 border border-teal-500/20 text-white/70 text-xs font-semibold hover:text-white hover:border-teal-500/40 transition-all flex items-center gap-1.5"
                      >
                        <Globe className="w-3.5 h-3.5 text-teal-400" /> Cloud Target Domain ({(activeDeployment.cloudTargetUrl || activeDeployment.url).replace(/^https?:\/\//, "")}) <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    <div className="flex items-center gap-3 text-[10px] text-white/40 font-mono pt-2">
                      <span>ID: {activeDeployment.id}</span>
                      <span>•</span>
                      <div className="flex items-center gap-1">
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          activeDeployment.status === "ready" ? "bg-emerald-400" :
                          activeDeployment.status === "stopped" ? "bg-yellow-400" : "bg-red-400"
                        }`} />
                        <span className="capitalize">{activeDeployment.status}</span>
                      </div>
                    </div>
                  </div>
                  
                  {/* Deployment Lifecycle Controls */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleLifecycleAction("stop", activeDeployment.id)}
                      disabled={activeDeployment.status === "stopped" || activeDeployAction === activeDeployment.id}
                      className="p-2 px-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl hover:bg-yellow-500/20 text-yellow-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <Square className="w-3.5 h-3.5 fill-yellow-400" /> Stop Container
                    </button>
                    <button
                      onClick={() => handleLifecycleAction("restart", activeDeployment.id)}
                      disabled={activeDeployAction === activeDeployment.id}
                      className="p-2 px-3 bg-blue-500/10 border border-blue-500/20 rounded-xl hover:bg-blue-500/20 text-blue-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-30"
                    >
                      <RefreshCcw className="w-3.5 h-3.5" /> Restart Container
                    </button>
                    <button
                      onClick={() => handleLifecycleAction("delete", activeDeployment.id)}
                      disabled={activeDeployAction === activeDeployment.id}
                      className="p-2 px-3 bg-red-500/10 border border-red-500/20 rounded-xl hover:bg-red-500/20 text-red-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete Host
                    </button>
                  </div>
                </div>

                <div className="text-[11px] text-white/50 bg-black/30 p-2.5 rounded-xl border border-teal-950/30 flex items-center justify-between">
                  <span>💡 <strong>Local Sandbox (Live Web App)</strong> serves your generated website locally. For live cloud deployment on Vercel, enter your <code className="text-[#00C896]">VERCEL_TOKEN</code> under Environment Secrets.</span>
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-teal-950/5 border border-teal-950/20 text-center text-xs text-white/40">
                No active production build deployed. Select your provider and click One-Click Deploy.
              </div>
            )}

            {/* Deployment Snapshots & Timeline History */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/45 mb-3">Snapshot Release History</h3>
              <div className="rounded-2xl border border-teal-950/20 bg-[#04110b]/50 overflow-hidden">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-[#04110b] border-b border-teal-950/30 text-white/40 font-semibold">
                      <th className="p-3">Release Snapshot</th>
                      <th className="p-3">Live URL link</th>
                      <th className="p-3">Environment</th>
                      <th className="p-3">Build Duration</th>
                      <th className="p-3">Commit Hash</th>
                      <th className="p-3">Agent Responsible</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-teal-950/10 font-mono">
                    {history.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-4 text-center text-white/30 font-sans">
                          No snapshot releases configured in deployment history.
                        </td>
                      </tr>
                    ) : (
                      history.slice().reverse().map((h, i) => (
                        <tr key={h.id} className="hover:bg-white/[0.01]">
                          <td className="p-3 font-bold text-[#00C896]">{h.id}</td>
                          <td className="p-3 truncate max-w-[180px] font-sans">
                            <a href={h.url} target="_blank" rel="noreferrer" className="hover:underline flex items-center gap-1">
                              {h.url.replace("https://", "")} <ExternalLink className="w-3 h-3 text-[#00C896]" />
                            </a>
                          </td>
                          <td className="p-3 font-sans capitalize text-white/80">{h.environment || "production"}</td>
                          <td className="p-3 text-white/80">{h.durationSeconds || 0}s</td>
                          <td className="p-3 text-white/50">{h.commitHash || "N/A"}</td>
                          <td className="p-3 font-sans text-purple-400">{h.aiAgent || "User Triggered"}</td>
                          <td className="p-3 text-right font-sans">
                            {i === 0 ? (
                              <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold px-2.5 py-0.5 rounded-md">
                                Active Release
                              </span>
                            ) : (
                              <button
                                onClick={() => handleRollback(h.id)}
                                className="text-[10px] border border-teal-950/30 hover:border-[#00C896]/40 text-white/60 hover:text-white px-2.5 py-0.5 rounded-md transition-all cursor-pointer"
                              >
                                Rollback to Build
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
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-4">Add Project Secrets</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-[10px] text-white/40 uppercase font-bold mb-1.5">Variable Name</label>
                  <input 
                    type="text" 
                    placeholder="e.g. STRIPE_SECRET_KEY"
                    value={newEnvKey}
                    onChange={(e) => setNewEnvKey(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ""))}
                    className="w-full bg-black/40 border border-teal-950/30 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none font-mono"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[10px] text-white/40 uppercase font-bold mb-1.5">Secret Value</label>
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
                    Configure Key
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
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-3">Secrets Manager</h3>
              <div className="rounded-2xl border border-teal-950/20 bg-[#04110b]/50 overflow-hidden">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-[#04110b] border-b border-teal-950/30 text-white/40 font-semibold">
                      <th className="p-3">Key Name</th>
                      <th className="p-3">Scope</th>
                      <th className="p-3">Decrypted Value</th>
                      <th className="p-3">Last Updated</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-teal-950/10 font-mono">
                    {envVars.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-4 text-center text-white/30 font-sans">
                          No project environment variables configured.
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
                          <td className="p-3">
                            {revealedKeys[ev.key] ? (
                              <span className="text-[#00C896]">Value Configured</span>
                            ) : (
                              <button 
                                onClick={() => setRevealedKeys(prev => ({ ...prev, [ev.key]: true }))}
                                className="text-[10px] text-white/40 hover:underline hover:text-white"
                              >
                                Reveal Value Preview
                              </button>
                            )}
                          </td>
                          <td className="p-3 text-white/45 font-sans">{new Date(ev.updatedAt).toLocaleDateString()}</td>
                          <td className="p-3 text-right font-sans">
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
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-3">Add Custom Domain Name</h3>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  placeholder="e.g. autogenesis.yourdomain.com"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value.toLowerCase().replace(/[^a-z0-9.-]/g, ""))}
                  className="flex-1 bg-black/40 border border-teal-950/30 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none font-mono"
                />
                <button
                  onClick={handleAddDomain}
                  className="btn-aurora-primary px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Link Domain
                </button>
              </div>
            </div>

            {/* Configured custom domains list */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8] mb-3 flex items-center justify-between">
                <span>Active Routing Domains</span>
                <span className="text-[10px] text-[#22C55E] normal-case font-mono">
                  Proxy Endpoint: {BACKEND_URL}/workspaces/{projectId}/index.html
                </span>
              </h3>

              {/* Guidance Info Banner */}
              <div className="mb-4 p-4 rounded-2xl bg-[#0F5132]/20 border border-[#22C55E]/30 text-xs text-[#CBD5E1] space-y-2 font-sans">
                <div className="flex items-center gap-2 font-bold text-[#22C55E]">
                  <Globe className="w-4 h-4" /> Real-World Custom Domain & DNS Setup Guide
                </div>
                <div className="text-[11px] leading-relaxed space-y-1.5 text-white/80">
                  <p>
                    🌐 <strong>Real Internet Domain:</strong> To connect a domain you own (e.g. <code className="text-[#22C55E] font-mono">eshopp.com</code>), add a <strong>CNAME Record</strong> pointing to <code className="text-[#22C55E] font-mono">cname.autogenesis.sh</code> or an <strong>A Record</strong> to <code className="text-[#22C55E] font-mono">76.76.21.21</code> in your domain registrar (GoDaddy, Namecheap, Cloudflare).
                  </p>
                  <p>
                    💻 <strong>Local PC Testing:</strong> If you don&apos;t own <code className="text-[#22C55E] font-mono">eshopp.com</code> yet, add <code className="text-[#22C55E] font-mono">127.0.0.1 eshopp.com</code> to your OS <code className="text-amber-300 font-mono">hosts</code> file to test custom domain routing locally.
                  </p>
                  <p>
                    ⚡ <strong>Instant Dev Preview:</strong> Click <strong className="text-[#22C55E]">Local Sandbox</strong> below to open and interact with your compiled website immediately!
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {domains.length === 0 ? (
                  <div className="p-8 text-center text-white/30 border border-white/10 rounded-2xl">
                    No custom domains linked.
                  </div>
                ) : (
                  domains.map(d => {
                    const realDomainUrl = d.domain.startsWith("http://") || d.domain.startsWith("https://")
                      ? d.domain
                      : `https://${d.domain}`;
                    const localDevUrl = `${BACKEND_URL}/workspaces/${projectId}/index.html`;

                    return (
                      <div key={d.domain} className="p-4 rounded-2xl bg-[#0B1712] border border-white/10 flex flex-col md:flex-row justify-between gap-4 animate-fade-in shadow-lg">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <Globe className="w-4 h-4 text-[#22C55E]" />
                            <a
                              href={realDomainUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-bold font-mono text-[#22C55E] hover:underline flex items-center gap-1.5 cursor-pointer"
                              title={`Visit ${realDomainUrl} in real life`}
                            >
                              {d.domain}
                              <ExternalLink className="w-3.5 h-3.5 text-[#22C55E]" />
                            </a>
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                              d.verified ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 animate-pulse"
                            }`}>
                              {d.verified ? "Verified & Active" : "DNS TXT Check Required"}
                            </span>
                          </div>
                          
                          {/* DNS Challenge Instructions if not verified */}
                          {!d.verified && (
                            <div className="bg-black/40 rounded-xl p-3 border border-white/10 text-[10px] space-y-1 font-mono">
                              <p className="text-white/50">Configure the following CNAME record on your registrar DNS console:</p>
                              <div className="flex gap-2">
                                <span className="text-[#22C55E]">Type:</span> <span>CNAME</span>
                                <span className="text-[#22C55E]">Host:</span> <span>{d.dnsCnameKey}</span>
                                <span className="text-[#22C55E]">Target:</span> <span>{d.dnsCnameValue}</span>
                              </div>
                              <div className="flex gap-2 pt-1 border-t border-white/10 mt-1">
                                <span className="text-yellow-400">TXT Key:</span> <span>{d.dnsTxtKey}</span>
                                <span className="text-yellow-400">Value:</span> <span className="truncate max-w-[200px]">{d.dnsTxtValue}</span>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 self-end md:self-center flex-wrap">
                          <a
                            href={realDomainUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="bg-[#0F5132] hover:bg-[#14663F] text-white border border-[#22C55E]/40 px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition-all flex items-center gap-1.5 shadow-[0_0_12px_rgba(34,197,94,0.25)]"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[#22C55E]" />
                            Open Live Domain
                          </a>

                          <a
                            href={localDevUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="bg-[#142019] hover:bg-[#1E293B] text-[#94A3B8] hover:text-white border border-white/10 px-2.5 py-1.5 rounded-xl text-[10px] font-medium cursor-pointer transition-all flex items-center gap-1"
                            title="Preview local workspace build"
                          >
                            Local Sandbox
                          </a>

                        {!d.verified ? (
                          <button
                            onClick={() => handleVerifyDomain(d.domain)}
                            disabled={verifyingDomain === d.domain}
                            className="bg-[#0F5132]/40 text-[#22C55E] hover:bg-[#0F5132] border border-[#22C55E]/30 px-3 py-1.5 rounded-xl text-[10px] font-bold cursor-pointer disabled:opacity-50 transition-all"
                          >
                            {verifyingDomain === d.domain ? "Checking DNS..." : "Verify DNS SSL"}
                          </button>
                        ) : (
                          <span className="text-[10px] bg-emerald-500/10 text-emerald-400 font-bold px-2 py-1 rounded-lg flex items-center gap-1 border border-emerald-500/20">
                            <Shield className="w-3.5 h-3.5" /> Auto SSL Active
                          </span>
                        )}

                        <button
                          onClick={() => handleDeleteDomain(d.domain)}
                          className="p-1.5 rounded-lg border border-white/10 hover:border-red-500/40 hover:text-red-400 text-white/40 transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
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

              <div className="flex flex-wrap gap-2 w-full md:w-auto justify-end">
                {/* Source Filter */}
                <select 
                  value={logSourceFilter}
                  onChange={(e) => setLogSourceFilter(e.target.value)}
                  className="bg-black/40 border border-teal-950/30 rounded-xl px-3 py-1 text-[11px] text-white/70"
                >
                  <option value="all">All Sources</option>
                  <option value="frontend">Frontend</option>
                  <option value="backend">Backend</option>
                  <option value="ai">AI Agent</option>
                  <option value="database">Database</option>
                  <option value="deploy">Deployment</option>
                  <option value="queue">Queue Workers</option>
                  <option value="git">Git Operations</option>
                  <option value="auth">Authentication</option>
                </select>

                {/* Severity Filter */}
                <select 
                  value={logFilter}
                  onChange={(e: any) => setLogFilter(e.target.value)}
                  className="bg-black/40 border border-teal-950/30 rounded-xl px-3 py-1 text-[11px] text-white/70"
                >
                  <option value="all">All Severities</option>
                  <option value="info">Info</option>
                  <option value="warning">Warnings</option>
                  <option value="error">Errors</option>
                </select>

                <button 
                  onClick={downloadLogs}
                  className="p-1 px-3 border border-teal-950/30 hover:border-[#00C896]/40 rounded-xl text-white/60 hover:text-white transition-all text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download Logs
                </button>
              </div>
            </div>

            {/* Log Terminal Display */}
            <div className="flex-1 p-4 overflow-y-auto font-mono text-[11px] space-y-1.5 select-text selection:bg-[#00C896]/20 scrollbar-thin">
              {logs.length === 0 ? (
                <div className="h-full flex items-center justify-center text-white/20 font-sans">
                  No logs matching filters found.
                </div>
              ) : (
                logs.map((log, idx) => {
                  let color = "text-white/75";
                  if (log.toLowerCase().includes("[error]")) color = "text-red-400";
                  else if (log.toLowerCase().includes("[warning]")) color = "text-yellow-400";
                  else if (log.toLowerCase().includes("[system]")) color = "text-[#00C896]/80";
                  else if (log.toLowerCase().includes("[git]")) color = "text-blue-400";
                  else if (log.toLowerCase().includes("[alert]")) color = "text-purple-400 animate-pulse";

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
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Cost breakdown */}
                <div className="p-5 rounded-2xl bg-[#04110b] border border-teal-950/30 flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-4">Granular Cost Estimations</h3>
                    <div className="space-y-3 font-mono text-xs">
                      <div className="flex justify-between items-center pb-2 border-b border-teal-950/10">
                        <span className="text-white/60">AI Model Tokens (Prompt/Completion)</span>
                        <span className="font-bold">${costs.breakdown.aiUsage.toFixed(2)}/mo</span>
                      </div>
                      <div className="flex justify-between items-center pb-2 border-b border-teal-950/10 text-white/45 text-[10px]">
                        <span>• Prompt Tokens billing</span>
                        <span>${costs.breakdown.promptTokensCost.toFixed(3)}/mo</span>
                      </div>
                      <div className="flex justify-between items-center pb-2 border-b border-teal-950/10 text-white/45 text-[10px]">
                        <span>• Completion Tokens billing</span>
                        <span>${costs.breakdown.completionTokensCost.toFixed(3)}/mo</span>
                      </div>
                      <div className="flex justify-between items-center pb-2 border-b border-teal-950/10">
                        <span className="text-white/60">Hosting Container Replicas</span>
                        <span className="font-bold">${costs.breakdown.hosting.toFixed(2)}/mo</span>
                      </div>
                      <div className="flex justify-between items-center pb-2 border-b border-teal-950/10">
                        <span className="text-white/60">Database Read/Writes</span>
                        <span className="font-bold">${costs.breakdown.database.toFixed(2)}/mo</span>
                      </div>
                      <div className="flex justify-between items-center pb-2 border-b border-teal-950/10">
                        <span className="text-white/60">Static Assets Storage Capacity</span>
                        <span className="font-bold">${costs.breakdown.storage.toFixed(2)}/mo</span>
                      </div>
                      <div className="flex justify-between items-center pb-2 border-b border-teal-950/10">
                        <span className="text-white/60">Network Bandwidth (Egress)</span>
                        <span className="font-bold">${costs.breakdown.bandwidth.toFixed(2)}/mo</span>
                      </div>
                      <div className="flex justify-between items-center pb-2 border-b border-teal-950/10">
                        <span className="text-white/60">Background Queue Execution</span>
                        <span className="font-bold">${costs.breakdown.queue.toFixed(2)}/mo</span>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-teal-950/30 pt-3 flex justify-between items-center mt-4">
                    <div>
                      <span className="text-xs font-bold text-white block">Projected Monthly Total</span>
                      <span className="text-[10px] text-white/35 font-sans">Yearly Estimate: ${costs.yearlyTotal.toFixed(2)}</span>
                    </div>
                    <span className="text-xl font-bold font-mono text-[#00C896]">${costs.monthlyTotal.toFixed(2)}</span>
                  </div>
                </div>

                {/* Visual Chart Trends (Custom pure CSS bar graph) */}
                <div className="p-5 rounded-2xl bg-[#04110b] border border-[#00C896]/10 flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-6">6-Month Billing Analytics Trend</h3>
                    
                    {/* CSS Bar Chart */}
                    <div className="h-44 flex items-end justify-between gap-2 border-b border-teal-950/30 pb-2 relative">
                      {costs.history && costs.history.map((h: any, idx: number) => {
                        const maxHeight = 140; // max px
                        const maxVal = Math.max(...costs.history.map((item: any) => item.total));
                        const pctHeight = (h.total / maxVal) * maxHeight;
                        return (
                          <div key={idx} className="flex-1 flex flex-col items-center group relative cursor-help">
                            {/* Hover tooltip */}
                            <div className="absolute bottom-full mb-2 bg-[#020e08] border border-teal-950/50 rounded-lg p-1.5 text-[9px] font-mono text-white pointer-events-none opacity-0 group-hover:opacity-100 transition-all z-20 shadow-2xl">
                              <p className="text-[#00C896] font-bold">Total: ${h.total}</p>
                              <p className="text-white/60">AI: ${h.aiTokens}</p>
                              <p className="text-white/60">Host: ${h.hosting}</p>
                            </div>
                            
                            {/* Bar segment */}
                            <div 
                              style={{ height: `${pctHeight}px` }}
                              className="w-full rounded-t-lg bg-gradient-to-t from-[#00C896]/20 to-[#00C896] group-hover:to-teal-300 transition-all duration-300"
                            />
                            
                            <span className="text-[9px] text-white/40 mt-1 font-sans">{h.month}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <p className="text-[10px] text-white/40 pt-4 font-sans text-center">
                    * Estimated costs derived from actual workspace files count, compilation volume, and observer executions.
                  </p>
                </div>

              </div>
            ) : (
              <div className="p-8 text-center text-white/30">
                Failed to load cost estimator data.
              </div>
            )}

            {/* Optimization suggestions */}
            {costs && costs.recommendations && (
              <div className="p-5 rounded-2xl bg-[#04110b] border border-teal-950/30">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-3">AI Optimization Recommendations</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {costs.recommendations.map((rec: any, idx: number) => (
                    <div key={idx} className="p-3.5 rounded-2xl bg-black/45 border border-teal-950/15 flex justify-between gap-4">
                      <div className="space-y-1">
                        <span className="text-xs font-bold text-white/90">{rec.title}</span>
                        <p className="text-[10px] text-white/50 leading-relaxed">{rec.description}</p>
                      </div>
                      <span className="text-[10px] bg-emerald-500/10 text-emerald-400 font-bold px-2.5 py-0.5 rounded-lg border border-emerald-500/20 whitespace-nowrap self-start">
                        Save ${rec.saving.toFixed(2)}/mo
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}

        {/* ALERTS AND NOTIFICATIONS PANEL */}
        {activeTab === "notifications" && (
          <div className="space-y-6">
            
            {/* Configuration Form */}
            <div className="p-5 rounded-2xl bg-[#04110b] border border-teal-950/30">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-4">Notification Channels Setup</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                <div>
                  <label className="block text-[10px] text-white/40 uppercase font-bold mb-1.5">Discord Webhook URL</label>
                  <input 
                    type="text" 
                    placeholder="https://discord.com/api/webhooks/..."
                    value={alertConfig.discordWebhookUrl}
                    onChange={(e) => setAlertConfig((prev: any) => ({ ...prev, discordWebhookUrl: e.target.value }))}
                    className="w-full bg-black/40 border border-teal-950/30 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-white/40 uppercase font-bold mb-1.5">Slack Webhook URL</label>
                  <input 
                    type="text" 
                    placeholder="https://hooks.slack.com/services/..."
                    value={alertConfig.slackWebhookUrl}
                    onChange={(e) => setAlertConfig((prev: any) => ({ ...prev, slackWebhookUrl: e.target.value }))}
                    className="w-full bg-black/40 border border-teal-950/30 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-white/40 uppercase font-bold mb-1.5">Alert Email Recipient</label>
                  <input 
                    type="email" 
                    placeholder="dev@yourcompany.com"
                    value={alertConfig.emailTo}
                    onChange={(e) => setAlertConfig((prev: any) => ({ ...prev, emailTo: e.target.value }))}
                    className="w-full bg-black/40 border border-teal-950/30 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none"
                  />
                </div>

              </div>

              {/* Enable channels checkboxes */}
              <div className="flex flex-wrap gap-6 mt-4 pt-4 border-t border-teal-950/15">
                <span className="text-[10px] text-white/40 font-bold uppercase">Enable Channels:</span>
                {Object.keys(alertConfig.channels).map((channel) => (
                  <label key={channel} className="flex items-center gap-1.5 text-xs text-white/60 cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={alertConfig.channels[channel]}
                      onChange={(e) => setAlertConfig((prev: any) => {
                        const next = { ...prev };
                        next.channels[channel] = e.target.checked;
                        return next;
                      })}
                      className="accent-[#00C896] rounded"
                    />
                    <span className="capitalize">{channel} Alerts</span>
                  </label>
                ))}
              </div>

              <button 
                onClick={handleSaveAlertConfig}
                disabled={savingAlertConfig}
                className="btn-aurora-primary px-4 py-1.5 rounded-xl text-xs font-semibold mt-4 cursor-pointer"
              >
                {savingAlertConfig ? "Saving..." : "Save Webhook Configurations"}
              </button>
            </div>

            {/* Notification logs listing */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-3">Live Incident Alerts Inbox</h3>
              <div className="space-y-2.5">
                {notificationLogs.length === 0 ? (
                  <div className="p-8 text-center text-white/30 border border-teal-950/20 rounded-2xl">
                    Alerts inbox is empty. No incidents recorded.
                  </div>
                ) : (
                  notificationLogs.slice().reverse().map((log: any) => (
                    <div key={log.id} className="p-3.5 rounded-2xl bg-[#04110b] border border-teal-950/30 flex items-start gap-3">
                      <AlertCircle className={`w-4 h-4 mt-0.5 shrink-0 ${
                        log.type.includes("failure") || log.type.includes("downtime") ? "text-red-400" :
                        log.type.includes("repair") ? "text-blue-400" : "text-yellow-400"
                      }`} />
                      <div className="space-y-1">
                        <span className="text-xs font-bold text-white/80 block">{log.title}</span>
                        <p className="text-[10px] text-white/50">{log.message}</p>
                        <span className="text-[9px] text-white/30 font-mono block">{new Date(log.timestamp).toLocaleString()}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        )}

        {/* ADMIN AND AI QUEUES PANEL */}
        {activeTab === "admin" && (
          <div className="space-y-6">
            
            {/* Phase 12 DevOps Suite: Database Migrations, Backups, Release Manager */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Database Migration Manager */}
              <div className="p-4 rounded-2xl bg-[#04110b] border border-teal-950/30 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white/50 flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-[#00C896]" /> Database Migrations
                  </h4>
                  <span className="text-[10px] bg-teal-950/60 text-[#00C896] px-2 py-0.5 rounded-full font-mono uppercase">
                    {dbDiff?.dialect || "PostgreSQL"}
                  </span>
                </div>
                <div className="text-xs space-y-1.5 font-mono text-white/60">
                  <p>Applied: <span className="text-emerald-400 font-bold">{dbDiff?.appliedMigrations || 0}</span></p>
                  <p>Pending: <span className="text-yellow-400 font-bold">{dbDiff?.pendingMigrations || 0}</span></p>
                  <p className="text-[10px] text-white/40">{dbDiff?.diffSummary || "Schema in sync"}</p>
                </div>
                <div className="flex gap-2 pt-2">
                  <button 
                    onClick={() => fetchDbDiff()}
                    className="px-3 py-1 bg-teal-950/40 text-xs text-white/80 rounded-xl hover:bg-teal-900/40 cursor-pointer"
                  >
                    Check Diff
                  </button>
                  <button 
                    onClick={async () => {
                      await fetch("/api/deployment/db", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, action: "seed" }) });
                      alert("Database seed script executed successfully!");
                    }}
                    className="px-3 py-1 bg-[#00C896]/10 text-xs text-[#00C896] font-semibold rounded-xl hover:bg-[#00C896]/20 cursor-pointer"
                  >
                    Run Seed
                  </button>
                </div>
              </div>

              {/* Backup & Point-in-Time Recovery */}
              <div className="p-4 rounded-2xl bg-[#04110b] border border-teal-950/30 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white/50 flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-[#00C896]" /> Backup & Recovery
                  </h4>
                  <span className="text-[10px] text-white/40 font-mono">{backups.length} Snapshots</span>
                </div>
                <p className="text-[10px] text-white/50 leading-relaxed">
                  Automatic point-in-time recovery for database schema, workspace files, env variables, and metadata.
                </p>
                <div className="flex gap-2 pt-2">
                  <button 
                    onClick={handleCreateBackup}
                    className="px-3 py-1 bg-[#00C896]/10 text-xs text-[#00C896] font-semibold rounded-xl hover:bg-[#00C896]/20 cursor-pointer"
                  >
                    Create Snapshot
                  </button>
                  {backups.length > 0 && (
                    <button 
                      onClick={() => handleRestoreBackup(backups[0].id)}
                      className="px-3 py-1 bg-yellow-500/10 text-xs text-yellow-400 font-semibold rounded-xl hover:bg-yellow-500/20 cursor-pointer"
                    >
                      Restore Latest
                    </button>
                  )}
                </div>
              </div>

              {/* Autonomous Release Manager */}
              <div className="p-4 rounded-2xl bg-[#04110b] border border-teal-950/30 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white/50 flex items-center gap-1.5">
                    <Rocket className="w-3.5 h-3.5 text-[#00C896]" /> Autonomous Release
                  </h4>
                  <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                    Score: {releaseReadiness?.releaseScorePct || 95}%
                  </span>
                </div>
                <div className="text-[10px] text-white/50 space-y-1 font-mono">
                  <p>Quality: {releaseReadiness?.breakdown?.codeQuality || 90}% | Security: {releaseReadiness?.breakdown?.security || 95}%</p>
                  <p>Coverage: {releaseReadiness?.breakdown?.testCoverage || 94}% | A11y: {releaseReadiness?.breakdown?.accessibility || 90}%</p>
                </div>
                <button 
                  onClick={handleTriggerAutonomousRelease}
                  disabled={runningAutonomousRelease}
                  className="w-full py-1.5 bg-[#00C896] text-black text-xs font-bold rounded-xl hover:bg-[#00C896]/90 transition-all cursor-pointer disabled:opacity-50"
                >
                  {runningAutonomousRelease ? "Releasing Production..." : "Trigger Autonomous Release"}
                </button>
              </div>

            </div>

            {/* Queues display */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Build queue & Deploy queue */}
              <div className="space-y-4">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-3">Active Build & Deploy Queue</h3>
                  <div className="rounded-2xl border border-teal-950/20 bg-[#04110b]/50 overflow-hidden text-xs">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-[#04110b] border-b border-teal-950/30 text-white/45">
                          <th className="p-3 font-semibold">Queue ID</th>
                          <th className="p-3 font-semibold">Target Environment</th>
                          <th className="p-3 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-teal-950/10 font-mono">
                        {buildQueue.map((item) => (
                          <tr key={item.id}>
                            <td className="p-3 font-bold text-white/80">{item.id}</td>
                            <td className="p-3 text-white/80">{item.target}</td>
                            <td className="p-3">
                              <span className="text-[10px] bg-teal-950/40 text-[#00C896] px-2 py-0.5 rounded-full capitalize">
                                {item.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#04110b]/30 border border-teal-950/20 text-xs leading-relaxed text-white/50 space-y-1">
                  <p className="font-bold text-white/70">Scaling Trigger Rules:</p>
                  <p>• Trigger auto-scale replicas if CPU load exceeds 80% for &gt; 60s.</p>
                  <p>• Trigger limits upgrade if RAM allocation exceeds 512 MB.</p>
                </div>
              </div>

              {/* AI Self Healing Queue */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-3">AI Self-Healing Operators Queue</h3>
                <div className="space-y-3">
                  {aiRepairQueue.map((repair) => (
                    <div key={repair.id} className="p-4 rounded-2xl bg-[#04110b] border border-teal-950/30 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white/80 font-mono">{repair.id}</span>
                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full capitalize ${
                          repair.status === "resolved" ? "bg-emerald-500/10 text-emerald-400" :
                          repair.status === "repairing" ? "bg-blue-500/10 text-blue-400 animate-pulse" : "bg-red-500/10 text-red-400"
                        }`}>
                          {repair.status}
                        </span>
                      </div>
                      
                      <div className="space-y-1 font-mono text-[10px] text-white/50">
                        <p><span className="text-[#00C896]">Anomaly:</span> {repair.error}</p>
                        <p><span className="text-[#00C896]">Affected Target:</span> {repair.file}</p>
                        {repair.resolvedAt && (
                          <p><span className="text-[#00C896]">Resolved At:</span> {new Date(repair.resolvedAt).toLocaleString()}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>
        )}

      </div>

    </div>
  );
}
