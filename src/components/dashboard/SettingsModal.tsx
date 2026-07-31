"use client";

import { motion, AnimatePresence } from "framer-motion";
import {
  Key,
  Shield,
  User,
  Code,
  GitBranch as Github,
  Globe,
  Loader2,
  Check,
  Save,
  Lock,
  Sparkles,
  Zap,
} from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail: string | null;
}

export default function SettingsModal({ isOpen, onClose, userEmail }: SettingsModalProps) {
  const supabase = useMemo(() => createClient(), []);

  const [activeTab, setActiveTab] = useState<"profile" | "integrations" | "preferences" | "shortcuts">("profile");
  
  // Profile state
  const [fullName, setFullName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  // Integrations state
  const [githubToken, setGithubToken] = useState("");
  const [vercelToken, setVercelToken] = useState("");
  const [vercelTeamId, setVercelTeamId] = useState("");
  const [savingIntegrations, setSavingIntegrations] = useState(false);
  const [integrationMessage, setIntegrationMessage] = useState<string | null>(null);
  const [connectedGithubUser, setConnectedGithubUser] = useState<string | null>(null);

  // Preferences state
  const [aiModel, setAiModel] = useState("google/gemini-2.0-flash-exp:free");
  const [defaultFramework, setDefaultFramework] = useState("Next.js");
  const [autoDeploy, setAutoDeploy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    // Load credentials & profile from Supabase
    async function loadUserData() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      if (user.user_metadata) {
        setFullName(user.user_metadata.full_name || user.user_metadata.name || "");
        setAvatarUrl(user.user_metadata.avatar_url || "");
      }

      const { data } = await supabase
        .from("user_credentials")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (data) {
        if (data.github_token) setGithubToken(data.github_token);
        if (data.github_user?.login) setConnectedGithubUser(data.github_user.login);
        if (data.vercel_token) setVercelToken(data.vercel_token);
        if (data.vercel_team_id) setVercelTeamId(data.vercel_team_id);
        if (data.preferences) {
          if (data.preferences.aiModel) setAiModel(data.preferences.aiModel);
          if (data.preferences.defaultFramework) setDefaultFramework(data.preferences.defaultFramework);
          if (data.preferences.autoDeploy !== undefined) setAutoDeploy(data.preferences.autoDeploy);
        }
      }
    }

    loadUserData();
  }, [isOpen, supabase]);

  if (!isOpen) return null;

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    setProfileMessage(null);
    try {
      const { error: userError } = await supabase.auth.updateUser({
        data: { full_name: fullName, avatar_url: avatarUrl },
      });
      if (userError) throw userError;

      if (newPassword) {
        const { error: passError } = await supabase.auth.updateUser({ password: newPassword });
        if (passError) throw passError;
        setNewPassword("");
      }

      setProfileMessage("Profile updated successfully!");
    } catch (err: any) {
      setProfileMessage(`Error: ${err.message}`);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveIntegrations = async () => {
    setSavingIntegrations(true);
    setIntegrationMessage(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not logged in");

      const { error } = await supabase.from("user_credentials").upsert({
        user_id: user.id,
        github_token: githubToken || null,
        vercel_token: vercelToken || null,
        vercel_team_id: vercelTeamId || null,
        preferences: { aiModel, defaultFramework, autoDeploy },
        updated_at: new Date().toISOString(),
      });

      if (error) throw error;
      setIntegrationMessage("Integrations and keys saved securely!");
    } catch (err: any) {
      setIntegrationMessage(`Error: ${err.message}`);
    } finally {
      setSavingIntegrations(false);
    }
  };

  const shortcuts = [
    { keys: "⌘ + P / Ctrl + P", action: "Open Command Palette" },
    { keys: "⌘ + B / Ctrl + B", action: "Toggle File Explorer Sidebar" },
    { keys: "⌘ + J / Ctrl + J", action: "Toggle live terminal & bottom dock" },
    { keys: "⌥ + Enter / Alt + Enter", action: "Execute AI agent prompt" },
    { keys: "Ctrl + S / ⌘ + S", action: "Save open file changes" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal Container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="relative w-full max-w-2xl rounded-3xl overflow-hidden border border-white/15 bg-[#080d14]/90 backdrop-blur-2xl shadow-2xl flex flex-col max-h-[85vh]"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-2 text-white">
            <Key className="w-5 h-5 text-[#00C896]" />
            <h2 className="text-base font-bold tracking-wide">Account &amp; SaaS Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/50 hover:text-white flex items-center justify-center transition-colors bg-transparent border-none cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-white/10 px-6 bg-white/[0.01]">
          {[
            { id: "profile", label: "User Profile", icon: User },
            { id: "integrations", label: "GitHub & Vercel", icon: Shield },
            { id: "preferences", label: "AI & Defaults", icon: Sparkles },
            { id: "shortcuts", label: "Shortcuts", icon: Code },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 py-3 px-4 font-semibold text-xs transition-all border-b-2 bg-transparent cursor-pointer ${
                  active
                    ? "border-[#00C896] text-[#00C896]"
                    : "border-transparent text-white/40 hover:text-white/80"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs text-white/70">
          {/* ── PROFILE TAB ── */}
          {activeTab === "profile" && (
            <div className="space-y-5">
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/[0.03] border border-white/5">
                <div className="w-14 h-14 rounded-2xl overflow-hidden bg-gradient-to-br from-[#00C896] to-[#7C4DFF] p-0.5 flex items-center justify-center">
                  {avatarUrl ? (
                    // eslint-disable-next-next-line @next/next/no-img-element
                    <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover rounded-[14px]" />
                  ) : (
                    <div className="w-full h-full rounded-[14px] bg-[#0c121d] flex items-center justify-center font-bold text-lg text-white">
                      {(fullName || userEmail || "U")[0].toUpperCase()}
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{fullName || "AutoGenesis User"}</h3>
                  <p className="text-[#00C896] font-mono text-[11px] mt-0.5">{userEmail || "Not logged in"}</p>
                </div>
              </div>

              {profileMessage && (
                <div className={`p-3 rounded-xl text-xs font-medium border ${profileMessage.startsWith("Error") ? "bg-red-500/10 text-red-300 border-red-500/20" : "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"}`}>
                  {profileMessage}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-white/40 mb-1.5 font-medium">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-white text-xs outline-none focus:border-[#00C896]"
                  />
                </div>

                <div>
                  <label className="block text-white/40 mb-1.5 font-medium">Avatar Image URL</label>
                  <input
                    type="url"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="https://github.com/your-username.png"
                    className="w-full px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-white text-xs outline-none focus:border-[#00C896]"
                  />
                </div>

                <div>
                  <label className="block text-white/40 mb-1.5 font-medium">Change Password</label>
                  <div className="relative">
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password to update"
                      className="w-full px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-white text-xs outline-none focus:border-[#00C896]"
                    />
                    <Lock className="w-4 h-4 text-white/30 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <button
                  onClick={handleSaveProfile}
                  disabled={savingProfile}
                  className="px-5 py-2.5 rounded-xl bg-[#00C896] hover:bg-[#00e0a8] text-black font-bold text-xs transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50 border-none shadow-[0_0_20px_rgba(0,200,150,0.3)]"
                >
                  {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Save Profile
                </button>
              </div>
            </div>
          )}

          {/* ── INTEGRATIONS TAB ── */}
          {activeTab === "integrations" && (
            <div className="space-y-5">
              <p className="text-white/50 text-xs">
                Connect your personal GitHub and Vercel accounts so AutoGenesis operates directly inside your repositories and cloud deployments.
              </p>

              {integrationMessage && (
                <div className={`p-3 rounded-xl text-xs font-medium border ${integrationMessage.startsWith("Error") ? "bg-red-500/10 text-red-300 border-red-500/20" : "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"}`}>
                  {integrationMessage}
                </div>
              )}

              {/* GitHub OAuth / Token Section */}
              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white font-bold">
                    <Github className="w-4 h-4 text-purple-400" />
                    <span>GitHub Account Integration</span>
                  </div>
                  {connectedGithubUser ? (
                    <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20 font-mono text-[10px] font-bold">
                      Connected: @{connectedGithubUser}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-yellow-500/10 text-yellow-300 border border-yellow-500/20 text-[10px] font-bold">
                      Token Optional
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-white/40 mb-1 font-medium">GitHub Personal Access Token (PAT)</label>
                  <input
                    type="password"
                    value={githubToken}
                    onChange={(e) => setGithubToken(e.target.value)}
                    placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxx"
                    className="w-full px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-white font-mono text-xs outline-none focus:border-[#00C896]"
                  />
                  <p className="text-[10px] text-white/30 mt-1">
                    Scopes required: <code className="text-[#00C896]">repo</code>, <code className="text-[#00C896]">workflow</code>, <code className="text-[#00C896]">user</code>.
                  </p>
                </div>
              </div>

              {/* Vercel Integration */}
              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-3">
                <div className="flex items-center gap-2 text-white font-bold">
                  <Globe className="w-4 h-4 text-blue-400" />
                  <span>Vercel Cloud Deployment Integration</span>
                </div>

                <div>
                  <label className="block text-white/40 mb-1 font-medium">Vercel API Token</label>
                  <input
                    type="password"
                    value={vercelToken}
                    onChange={(e) => setVercelToken(e.target.value)}
                    placeholder="ver_xxxxxxxxxxxxxxxxxxxxxx"
                    className="w-full px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-white font-mono text-xs outline-none focus:border-[#00C896]"
                  />
                </div>

                <div>
                  <label className="block text-white/40 mb-1 font-medium">Vercel Team ID (Optional)</label>
                  <input
                    type="text"
                    value={vercelTeamId}
                    onChange={(e) => setVercelTeamId(e.target.value)}
                    placeholder="team_xxxxxxxxxxxxxxxxxxxxxx"
                    className="w-full px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-white font-mono text-xs outline-none focus:border-[#00C896]"
                  />
                </div>
              </div>

              <button
                onClick={handleSaveIntegrations}
                disabled={savingIntegrations}
                className="px-5 py-2.5 rounded-xl bg-[#00C896] hover:bg-[#00e0a8] text-black font-bold text-xs transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50 border-none shadow-[0_0_20px_rgba(0,200,150,0.3)]"
              >
                {savingIntegrations ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Credentials &amp; Keys
              </button>
            </div>
          )}

          {/* ── PREFERENCES TAB ── */}
          {activeTab === "preferences" && (
            <div className="space-y-5">
              <div className="space-y-4">
                <div>
                  <label className="block text-white/40 mb-1.5 font-medium">Primary AI Model</label>
                  <select
                    value={aiModel}
                    onChange={(e) => setAiModel(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#0c121d] border border-white/10 text-white text-xs outline-none focus:border-[#00C896]"
                  >
                    <option value="google/gemini-2.0-flash-exp:free">Gemini 2.0 Flash (Recommended)</option>
                    <option value="meta-llama/llama-3.3-70b-instruct:free">Llama 3.3 70B Instruct</option>
                    <option value="deepseek/deepseek-r1:free">DeepSeek R1 Free</option>
                    <option value="qwen/qwen-2.5-coder-32b-instruct:free">Qwen 2.5 Coder 32B</option>
                  </select>
                </div>

                <div>
                  <label className="block text-white/40 mb-1.5 font-medium">Default Web Framework</label>
                  <select
                    value={defaultFramework}
                    onChange={(e) => setDefaultFramework(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#0c121d] border border-white/10 text-white text-xs outline-none focus:border-[#00C896]"
                  >
                    <option value="Next.js">Next.js 15 (React 19 + TypeScript)</option>
                    <option value="Vite-React">Vite + React 19 (TypeScript)</option>
                    <option value="Node-Express">Node.js Express API</option>
                    <option value="HTML-Vanilla">Vanilla HTML/JS/CSS</option>
                  </select>
                </div>

                <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.02] border border-white/10">
                  <div>
                    <p className="text-white font-bold">Auto-deploy on generation complete</p>
                    <p className="text-white/40 text-[11px] mt-0.5">Automatically trigger Vercel deployment when AI finishes task</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoDeploy}
                    onChange={(e) => setAutoDeploy(e.target.checked)}
                    className="w-4 h-4 accent-[#00C896] cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ── SHORTCUTS TAB ── */}
          {activeTab === "shortcuts" && (
            <div className="space-y-3">
              {shortcuts.map((sc, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5"
                >
                  <span className="text-white/80 font-medium">{sc.action}</span>
                  <kbd className="px-2 py-1 rounded bg-[#161f2e] border border-white/10 text-[10px] font-mono text-[#00C896]">
                    {sc.keys}
                  </kbd>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end p-4 border-t border-white/10 bg-white/[0.02]">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs transition-colors cursor-pointer border-none"
          >
            Close Settings
          </button>
        </div>
      </motion.div>
    </div>
  );
}
