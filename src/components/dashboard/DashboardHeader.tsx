"use client";

import { Cpu, Star, Archive, Layers, Settings, LogOut } from "lucide-react";
import { motion } from "framer-motion";

interface DashboardHeaderProps {
  userEmail: string | null;
  displayName: string | null;
  projectsCount: number;
  starredCount: number;
  archivedCount: number;
  onSettingsOpen: () => void;
  onLogout: () => void;
}

export default function DashboardHeader({
  userEmail,
  displayName,
  projectsCount,
  starredCount,
  archivedCount,
  onSettingsOpen,
  onLogout,
}: DashboardHeaderProps) {
  const greetingName = displayName || userEmail?.split("@")[0] || "Developer";

  const stats = [
    {
      label: "Active Projects",
      value: projectsCount,
      icon: Cpu,
      color: "text-[#00C896]",
      glow: "rgba(0, 200, 150, 0.15)",
    },
    {
      label: "Pinned / Starred",
      value: starredCount,
      icon: Star,
      color: "text-amber-400",
      glow: "rgba(251, 191, 36, 0.15)",
    },
    {
      label: "Archived Workspaces",
      value: archivedCount,
      icon: Archive,
      color: "text-purple-400",
      glow: "rgba(167, 139, 250, 0.15)",
    },
    {
      label: "Global Templates",
      value: 3,
      icon: Layers,
      color: "text-blue-400",
      glow: "rgba(96, 165, 250, 0.15)",
    },
  ];

  return (
    <div className="w-full flex flex-col gap-6 md:flex-row md:items-center md:justify-between py-6 border-b border-white/10">
      {/* User Greeting Info */}
      <div className="space-y-1">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#00C896] to-[#7C3AED] p-[2px] shadow-[0_0_15px_rgba(0,200,150,0.25)]">
            <div className="w-full h-full rounded-full bg-[#111827] flex items-center justify-center text-white text-sm font-bold">
              {greetingName.slice(0, 2).toUpperCase()}
            </div>
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white flex items-center gap-1.5">
              Welcome back,{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#00C896] via-cyan-400 to-[#7C3AED]">
                {greetingName}
              </span>
            </h1>
            <p className="text-xs text-[#94A3B8]">{userEmail}</p>
          </div>
        </div>
      </div>

      {/* Stats Panel */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 max-w-2xl w-full">
        {stats.map((s, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            className="p-3 rounded-xl bg-[#1E293B]/60 border border-white/10 flex items-center gap-3 hover:border-[#00C896]/30 hover:bg-[#1E293B] transition-all duration-300 relative group overflow-hidden"
            style={{
              boxShadow: `0 4px 20px rgba(0,0,0,0.25)`,
            }}
          >
            <div
              className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
              style={{
                background: `radial-gradient(circle 60px at 80% 20%, ${s.glow}, transparent 100%)`,
              }}
            />
            <div className="p-2 rounded-lg bg-[#111827] border border-white/10">
              <s.icon className={`w-4 h-4 ${s.color}`} />
            </div>
            <div>
              <div className="text-base font-bold text-white tracking-tight">
                {s.value}
              </div>
              <div className="text-[10px] text-[#94A3B8] font-medium tracking-wide uppercase">
                {s.label}
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
