"use client";

import React, { useState, useEffect, useCallback } from "react";
import { X, CreditCard, Zap, Check, ArrowRight, ShieldCheck, Download } from "lucide-react";
import { getClientBackendUrl } from "@/utils/backendFetch";

interface BillingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function BillingModal({ isOpen, onClose }: BillingModalProps) {
  const [account, setAccount] = useState<any>(() => ({
    subscriptionTier: "pro",
    monthlyCredits: 2000,
    remainingCredits: 1450,
    renewsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
  }));
  const [invoices, setInvoices] = useState<any[]>([]);
  const [isUpgrading, setIsUpgrading] = useState(false);

  const BACKEND_URL = getClientBackendUrl();

  const fetchBillingInfo = useCallback(async () => {
    try {
      const [accRes, invRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/billing/credits?userId=default-user`).catch(() => null),
        fetch(`${BACKEND_URL}/api/billing/invoices?userId=default-user`).catch(() => null)
      ]);
      if (accRes && accRes.ok) setAccount(await accRes.json());
      if (invRes && invRes.ok) setInvoices(await invRes.json());
    } catch {}
  }, [BACKEND_URL]);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        fetchBillingInfo();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isOpen, fetchBillingInfo]);

  const handleSelectPlan = async (plan: string) => {
    setIsUpgrading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/billing/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: "default-user", plan })
      });
      if (res.ok) {
        const data = await res.json();
        setAccount(data.account);
        fetchBillingInfo();
      }
    } catch {
      setAccount({ ...account, subscriptionTier: plan });
    } finally {
      setIsUpgrading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Billing & Subscription Management</h2>
              <p className="text-xs text-slate-400">Manage AI credits, subscription tiers, and billing invoices</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 bg-slate-900">
          {/* Current Credit Banner */}
          <div className="p-5 rounded-xl bg-gradient-to-r from-slate-950 via-indigo-950/40 to-slate-950 border border-indigo-500/20 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                <Zap className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider">Current Active Plan</span>
                <h3 className="text-xl font-bold text-white capitalize">{account.subscriptionTier} Plan</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Remaining Credits: <strong className="text-indigo-300 font-mono">{account.remainingCredits}</strong> / {account.monthlyCredits}
                </p>
              </div>
            </div>

            <div className="text-right">
              <span className="text-xs text-slate-400 block">Renews on</span>
              <span className="text-xs font-mono text-slate-200">
                {account.renewsAt ? new Date(account.renewsAt).toLocaleDateString() : "Active"}
              </span>
            </div>
          </div>

          {/* Pricing Tiers Grid */}
          <div>
            <h3 className="text-sm font-bold text-slate-200 mb-3">Available Plans</h3>
            <div className="grid grid-cols-3 gap-4">
              {[
                {
                  id: "free",
                  name: "Free Developer",
                  price: "$0",
                  period: "/month",
                  credits: "500 Credits/mo",
                  features: ["Standard AI Task Generation", "Local Git Synchronization", "1 Concurrent Deployment"]
                },
                {
                  id: "pro",
                  name: "Pro Engineer",
                  price: "$29",
                  period: "/month",
                  credits: "2,000 Credits/mo",
                  popular: true,
                  features: ["Advanced Multi-tool AI Orchestration", "Unlimited Git Branch Diffs", "Vercel & Docker Cloud Deployments", "Priority Socket Connection"]
                },
                {
                  id: "enterprise",
                  name: "Enterprise Team",
                  price: "$99",
                  period: "/month",
                  credits: "10,000 Credits/mo",
                  features: ["Unlimited AI Credits", "Custom Domain SSL & HTTPS", "RBAC Team Collaboration", "Audit Logging & Observability", "Dedicated Support"]
                }
              ].map((tier) => (
                <div
                  key={tier.id}
                  className={`p-5 rounded-xl border flex flex-col justify-between relative transition-all ${
                    account.subscriptionTier === tier.id
                      ? "bg-indigo-600/10 border-indigo-500 ring-1 ring-indigo-500"
                      : "bg-slate-950 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  {tier.popular && (
                    <span className="absolute -top-2.5 right-4 bg-indigo-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                      Most Popular
                    </span>
                  )}

                  <div>
                    <h4 className="text-base font-bold text-white">{tier.name}</h4>
                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-2xl font-bold text-white font-mono">{tier.price}</span>
                      <span className="text-xs text-slate-400">{tier.period}</span>
                    </div>
                    <span className="text-xs font-mono text-indigo-400 font-semibold block mt-1">{tier.credits}</span>

                    <ul className="mt-4 space-y-2 text-xs text-slate-300">
                      {tier.features.map((feat, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    onClick={() => handleSelectPlan(tier.id)}
                    disabled={account.subscriptionTier === tier.id || isUpgrading}
                    className={`mt-6 w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                      account.subscriptionTier === tier.id
                        ? "bg-slate-800 text-slate-400 cursor-default border border-slate-700"
                        : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20"
                    }`}
                  >
                    {account.subscriptionTier === tier.id ? "Current Plan" : "Switch to Plan"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Invoice History */}
          <div>
            <h3 className="text-sm font-bold text-slate-200 mb-3">Invoice & Payment History</h3>
            <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden">
              <div className="grid grid-cols-4 px-4 py-2 bg-slate-900 text-xs font-mono text-slate-400 border-b border-slate-800">
                <span>INVOICE ID</span>
                <span>DESCRIPTION</span>
                <span>AMOUNT</span>
                <span className="text-right">STATUS</span>
              </div>
              <div className="divide-y divide-slate-800/60 text-xs text-slate-300">
                {invoices.length === 0 ? (
                  <div className="p-4 text-center text-slate-500">No previous invoice history.</div>
                ) : (
                  invoices.map((inv) => (
                    <div key={inv.id} className="grid grid-cols-4 px-4 py-3 items-center">
                      <span className="font-mono text-indigo-400">{inv.id}</span>
                      <span>{inv.description}</span>
                      <span className="font-mono">${(inv.amountCents / 100).toFixed(2)}</span>
                      <div className="flex justify-end">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-mono capitalize">
                          {inv.status}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
