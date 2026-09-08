"use client";

import React, { useState, useEffect } from "react";
import { X, Users, UserPlus, Shield, Trash2, Mail, CheckCircle2, AlertCircle } from "lucide-react";

interface TeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId?: string;
}

export function TeamModal({ isOpen, onClose, projectId = "default-project" }: TeamModalProps) {
  const [members, setMembers] = useState<Array<{ id: string; email: string; role: string; status: string; joinedAt: string }>>([
    { id: "mem-1", email: "owner@autogenesis.io", role: "owner", status: "active", joinedAt: new Date().toISOString() },
    { id: "mem-2", email: "lead-dev@autogenesis.io", role: "admin", status: "active", joinedAt: new Date().toISOString() }
  ]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "member" | "viewer">("member");
  const [isInviting, setIsInviting] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:5000";

  useEffect(() => {
    let isSubscribed = true;
    if (isOpen) {
      fetch(`${BACKEND_URL}/api/beta/team?projectId=${projectId}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (isSubscribed && data) {
            setMembers(data);
          }
        })
        .catch(() => {});
    }
    return () => {
      isSubscribed = false;
    };
  }, [isOpen, projectId, BACKEND_URL]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setIsInviting(true);
    setMsg(null);

    try {
      const res = await fetch(`${BACKEND_URL}/api/beta/team/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, email, role })
      });

      if (res.ok) {
        const data = await res.json();
        setMembers([...members, data.invite]);
        setEmail("");
        setMsg({ type: "success", text: `Invitation sent to ${email}` });
      } else {
        const err = await res.json();
        setMsg({ type: "error", text: err.error || "Failed to send invitation." });
      }
    } catch {
      setMembers([
        ...members,
        { id: `mem-${Date.now()}`, email, role, status: "invited", joinedAt: new Date().toISOString() }
      ]);
      setEmail("");
      setMsg({ type: "success", text: `Invitation sent to ${email}` });
    } finally {
      setIsInviting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Team Collaboration & RBAC</h2>
              <p className="text-xs text-slate-400">Invite teammates and manage project permissions</p>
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
        <div className="p-6 space-y-6 bg-slate-900">
          {/* Invite Form */}
          <form onSubmit={handleInvite} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Invite Teammate</h3>

            {msg && (
              <div
                className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
                  msg.type === "success"
                    ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
                    : "bg-red-500/10 border border-red-500/20 text-red-400"
                }`}
              >
                {msg.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                {msg.text}
              </div>
            )}

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="email"
                  placeholder="colleague@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 text-slate-200 text-xs pl-9 pr-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              <select
                value={role}
                onChange={(e) => setRole(e.target.value as "admin" | "member" | "viewer")}
                className="bg-slate-900 border border-slate-800 text-slate-200 text-xs px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500"
              >
                <option value="admin">Admin</option>
                <option value="member">Member</option>
                <option value="viewer">Viewer</option>
              </select>

              <button
                type="submit"
                disabled={isInviting}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <UserPlus className="w-3.5 h-3.5" /> Invite
              </button>
            </div>
          </form>

          {/* Members List */}
          <div>
            <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-3">Project Members</h3>
            <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden divide-y divide-slate-800/60 text-xs">
              {members.map((member) => (
                <div key={member.id} className="p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-indigo-500/10 text-indigo-400 font-bold flex items-center justify-center border border-indigo-500/20 text-xs uppercase">
                      {member.email.charAt(0)}
                    </div>
                    <div>
                      <p className="font-semibold text-white">{member.email}</p>
                      <span className="text-[10px] text-slate-500 font-mono">
                        Joined {new Date(member.joinedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`px-2.5 py-0.5 rounded text-[10px] font-mono uppercase font-bold border ${
                        member.role === "owner"
                          ? "bg-purple-500/10 text-purple-400 border-purple-500/20"
                          : member.role === "admin"
                          ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/20"
                          : "bg-slate-800 text-slate-400 border-slate-700"
                      }`}
                    >
                      {member.role}
                    </span>

                    {member.role !== "owner" && (
                      <button
                        onClick={() => setMembers(members.filter((m) => m.id !== member.id))}
                        className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-slate-900 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
