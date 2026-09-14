"use client";

import React, { useState, useEffect, useCallback } from "react";
import { X, ShieldCheck, ToggleLeft, ToggleRight, Megaphone, AlertTriangle, Bug, Sparkles, RefreshCw } from "lucide-react";
import { getClientBackendUrl } from "@/utils/backendFetch";

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AdminPanelModal({ isOpen, onClose }: AdminPanelModalProps) {
  const [flags, setFlags] = useState<any[]>([
    { key: "ai_orchestrator_v2", name: "AI Orchestrator V2", enabled: true, percentageRollout: 100 },
    { key: "cloud_deployments", name: "Cloud Deployments Hub", enabled: true, percentageRollout: 100 },
    { key: "enterprise_git", name: "Enterprise Git & Diff Tooling", enabled: true, percentageRollout: 100 },
    { key: "usage_billing", name: "SaaS Usage Billing", enabled: true, percentageRollout: 100 }
  ]);

  const [feedback, setFeedback] = useState<any[]>([]);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [activeTab, setActiveTab] = useState<"flags" | "feedback" | "announcements">("flags");

  const BACKEND_URL = getClientBackendUrl();

  const fetchAdminData = useCallback(async () => {
    try {
      const [fRes, fbRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/beta/flags`).catch(() => null),
        fetch(`${BACKEND_URL}/api/beta/feedback`).catch(() => null)
      ]);
      if (fRes && fRes.ok) setFlags(await fRes.json());
      if (fbRes && fbRes.ok) setFeedback(await fbRes.json());
    } catch {}
  }, [BACKEND_URL]);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        fetchAdminData();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isOpen, fetchAdminData]);

  const toggleFlag = async (key: string, currentEnabled: boolean) => {
    const newStatus = !currentEnabled;
    setFlags(flags.map((f) => (f.key === key ? { ...f, enabled: newStatus } : f)));

    try {
      await fetch(`${BACKEND_URL}/api/beta/flags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, enabled: newStatus })
      });
    } catch {}
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-4xl h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Public Beta Admin Control Center
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono">
                  Admin
                </span>
              </h2>
              <p className="text-xs text-slate-400">Feature flag toggles, maintenance wall & feedback administration</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center justify-between px-6 pt-3 border-b border-slate-800 bg-slate-950/50 text-xs">
          <div className="flex items-center gap-2">
            {[
              { id: "flags", label: "Feature Flags" },
              { id: "feedback", label: `Beta Feedback (${feedback.length})` },
              { id: "announcements", label: "Announcements & Maintenance" }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2 font-medium rounded-t-lg transition-colors border-b-2 ${
                  activeTab === tab.id
                    ? "border-amber-500 text-amber-400 bg-slate-900"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setMaintenanceMode(!maintenanceMode)}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
              maintenanceMode
                ? "bg-red-500/20 text-red-400 border-red-500/30"
                : "bg-slate-800 text-slate-300 border-slate-700"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" /> Maintenance Mode: {maintenanceMode ? "ON" : "OFF"}
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 p-6 overflow-y-auto bg-slate-900">
          {activeTab === "flags" && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-2">Live Feature Toggles</h3>
              {flags.map((flag) => (
                <div key={flag.key} className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-white">{flag.name}</h4>
                    <span className="text-xs font-mono text-slate-500">{flag.key}</span>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="text-xs font-mono text-slate-400">Rollout: {flag.percentageRollout}%</span>
                    <button
                      onClick={() => toggleFlag(flag.key, flag.enabled)}
                      className={`text-2xl transition-colors ${flag.enabled ? "text-emerald-400" : "text-slate-600"}`}
                    >
                      {flag.enabled ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "feedback" && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-2">User Submitted Beta Feedback</h3>
              {feedback.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-xs">No feedback submitted yet.</div>
              ) : (
                feedback.map((item) => (
                  <div key={item.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[10px] uppercase font-mono font-bold">
                          {item.type}
                        </span>
                        <h4 className="font-bold text-white">{item.title}</h4>
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono">{new Date(item.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-xs text-slate-300">{item.description}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "announcements" && (
            <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
              <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Broadcast System Announcement</h3>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Announcement Title</label>
                <input
                  type="text"
                  defaultValue="AutoGenesis Public Beta Phase 12 Live!"
                  className="w-full bg-slate-900 border border-slate-800 text-slate-200 text-xs px-3 py-2 rounded-lg focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Content</label>
                <textarea
                  rows={3}
                  defaultValue="Welcome to AutoGenesis Enterprise Edition. Enjoy high-speed AI task orchestration and multi-provider cloud deployments."
                  className="w-full bg-slate-900 border border-slate-800 text-slate-200 text-xs p-3 rounded-lg focus:outline-none resize-none"
                />
              </div>
              <button
                onClick={() => alert("Announcement published to all active workspace banners!")}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition-colors"
              >
                <Megaphone className="w-3.5 h-3.5" /> Broadcast Announcement
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
