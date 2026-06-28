"use client";

import { useCallback, useEffect, useRef, useState, Suspense } from "react";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Search, Bell, User, Plus, Download,
  Folder, MoreVertical, Clock, LogOut,
  Sparkles, Code2, Globe, X, Loader2, AlertCircle, Trash2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { listProjects, createProject, deleteProject } from "@/lib/projects";
import { timeAgo } from "@/lib/timeAgo";
import type { Project } from "@/types/project";

const FRAMEWORKS = ["Next.js", "React", "Node.js", "Python"];

export default function Dashboard() {
  return (
    <Suspense fallback={null}>
      <DashboardContent />
    </Suspense>
  );
}

function DashboardContent() {
  const supabase = createClient();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [selectedFramework, setSelectedFramework] = useState("Next.js");
  const [initialPrompt, setInitialPrompt] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await listProjects(supabase);
      setProjects(data);
    } catch {
      setLoadError("Couldn't load your projects. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        router.replace("/login");
        return;
      }
      setUserId(data.user.id);
      setUserEmail(data.user.email ?? null);
    });
    loadProjects();
  }, [supabase, router, loadProjects]);

  // A prompt typed on the marketing homepage before signing in is handed
  // off via ?prompt=; pre-fill and open the New Project modal with it.
  useEffect(() => {
    const handoffPrompt = searchParams.get("prompt");
    if (handoffPrompt) {
      setInitialPrompt(handoffPrompt);
      setIsNewProjectModalOpen(true);
      router.replace("/dashboard");
    }
  }, [searchParams, router]);

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  function openNewProjectModal() {
    setProjectName("");
    setSelectedFramework("Next.js");
    setInitialPrompt("");
    setNameError(null);
    setIsNewProjectModalOpen(true);
  }

  async function handleCreateProject() {
    const trimmed = projectName.trim();
    if (!trimmed) {
      setNameError("Give your project a name to continue.");
      return;
    }
    setCreating(true);
    try {
      let uid = userId;
      if (!uid) {
        const { data } = await supabase.auth.getUser();
        if (!data.user) {
          router.replace("/login");
          return;
        }
        uid = data.user.id;
      }
      const project = await createProject(supabase, uid, {
        name: trimmed,
        framework: selectedFramework,
        prompt: initialPrompt,
      });
      setIsNewProjectModalOpen(false);
      router.push(`/workspace/${project.id}`);
    } catch {
      showToast("Couldn't create the project. Please try again.");
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteProject(id: string) {
    setOpenMenuId(null);
    setDeletingId(id);
    try {
      await deleteProject(supabase, id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      showToast("Project deleted.");
    } catch {
      showToast("Couldn't delete the project. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  // Escape-to-close for the New Project modal.
  useEffect(() => {
    if (!isNewProjectModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsNewProjectModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isNewProjectModalOpen]);

  const nameInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isNewProjectModalOpen) nameInputRef.current?.focus();
  }, [isNewProjectModalOpen]);

  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="min-h-screen text-white flex flex-col" style={{ background: "#020e08" }}>
      {/* Ambient aurora */}
      <div className="fixed inset-0 pointer-events-none" style={{
        zIndex: 0,
        background: "radial-gradient(ellipse 60% 40% at 30% 20%, rgba(0,200,150,0.04) 0%, transparent 60%)",
      }} />

      {/* Top Navbar */}
      <nav className="h-16 sticky top-0 z-40 flex items-center justify-between px-6" style={{
        background: "rgba(2,12,6,0.9)",
        backdropFilter: "blur(24px)",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
      }}>
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ background: "linear-gradient(135deg,#00C896,#7C4DFF)" }}>
              <Sparkles className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-base tracking-tight">AutoGenesis</span>
          </Link>
          <div className="hidden md:flex relative group">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 transition-colors" style={{ color: "rgba(255,255,255,0.3)" }} />
            <input
              type="text"
              placeholder="Search projects..."
              aria-label="Search projects"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="rounded-lg py-1.5 pl-9 pr-4 w-64 text-sm focus:outline-none transition-all"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.8)" }}
              onFocus={(e) => { e.currentTarget.style.borderColor = "rgba(0,200,150,0.25)"; }}
              onBlur={(e) => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
            />
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button
            aria-label="Notifications"
            title="No new notifications"
            className="p-2 relative transition-colors"
            style={{ color: "rgba(255,255,255,0.4)" }}
          >
            <Bell className="w-5 h-5" />
          </button>
          <div className="relative">
            <button
              onClick={() => setAccountMenuOpen((v) => !v)}
              aria-label="Account menu"
              aria-expanded={accountMenuOpen}
              className="w-8 h-8 rounded-full flex items-center justify-center border border-white/20 cursor-pointer"
              style={{ background: "linear-gradient(135deg, rgba(0,200,150,0.3), rgba(124,77,255,0.3))" }}
            >
              <User className="w-4 h-4 text-white" />
            </button>
            <AnimatePresence>
              {accountMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="absolute right-0 mt-2 w-56 rounded-xl overflow-hidden z-50"
                  style={{ background: "#06180f", border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 20px 60px rgba(0,0,0,0.6)" }}
                >
                  {userEmail && (
                    <div className="px-4 py-3 text-xs truncate" style={{ color: "rgba(255,255,255,0.5)", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                      {userEmail}
                    </div>
                  )}
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-3 text-sm text-left hover:bg-white/5 transition-colors text-red-400"
                  >
                    <LogOut className="h-4 w-4" /> Log out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-8 relative z-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">Welcome back.</h1>
            <p style={{ color: "rgba(255,255,255,0.4)" }}>Continue where you left off or start something new.</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => showToast("GitHub import is coming soon.")}
              className="px-4 py-2.5 rounded-xl font-medium transition-all flex items-center gap-2 hover:-translate-y-0.5"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.7)" }}>
              <Download className="w-4 h-4" /> Import Project
            </button>
            <button onClick={openNewProjectModal}
              className="btn-aurora-primary relative overflow-hidden px-4 py-2.5 rounded-xl font-semibold flex items-center gap-2">
              <span className="relative z-10 flex items-center gap-2"><Plus className="w-4 h-4" /> New Project</span>
            </button>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-12">
          <button onClick={openNewProjectModal}
            className="aurora-glass-hover group cursor-pointer p-6 rounded-2xl flex items-center gap-5 text-left">
            <div className="w-14 h-14 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110"
              style={{ background: "rgba(0,200,150,0.08)", border: "1px solid rgba(0,200,150,0.12)" }}>
              <Code2 className="w-7 h-7" style={{ color: "#00C896" }} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white mb-1 group-hover:text-[#00C896] transition-colors">Start a new project</h3>
              <p className="text-sm" style={{ color: "rgba(255,255,255,0.4)" }}>Generate a starter app from a prompt</p>
            </div>
          </button>
          <button onClick={() => showToast("GitHub import is coming soon.")}
            className="aurora-glass-hover group cursor-pointer p-6 rounded-2xl flex items-center gap-5 text-left">
            <div className="w-14 h-14 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110"
              style={{ background: "rgba(0,140,80,0.08)", border: "1px solid rgba(124,77,255,0.12)" }}>
              <Globe className="w-7 h-7" style={{ color: "#7C4DFF" }} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white mb-1 group-hover:text-[#7C4DFF] transition-colors">Clone Repository</h3>
              <p className="text-sm" style={{ color: "rgba(255,255,255,0.4)" }}>Import an existing project from GitHub</p>
            </div>
          </button>
        </div>

        {/* Recent Projects */}
        <div>
          <div className="flex items-center gap-2 mb-6" style={{ color: "rgba(255,255,255,0.6)" }}>
            <Clock className="w-4 h-4" />
            <h2 className="text-lg font-semibold tracking-tight">Recent Projects</h2>
          </div>

          {loading && (
            <div className="flex items-center justify-center py-16" style={{ color: "rgba(255,255,255,0.4)" }}>
              <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading your projects...
            </div>
          )}

          {!loading && loadError && (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-center" style={{ color: "rgba(255,255,255,0.5)" }}>
              <AlertCircle className="w-6 h-6 text-red-400" />
              <p>{loadError}</p>
              <button onClick={loadProjects} className="btn-aurora-secondary px-4 py-2 rounded-lg text-sm">Retry</button>
            </div>
          )}

          {!loading && !loadError && projects.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-center rounded-2xl" style={{ border: "1px dashed rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.4)" }}>
              <Folder className="w-8 h-8" />
              <p>No projects yet. Start your first one above.</p>
            </div>
          )}

          {!loading && !loadError && projects.length > 0 && filteredProjects.length === 0 && (
            <div className="py-16 text-center" style={{ color: "rgba(255,255,255,0.4)" }}>
              No projects match &ldquo;{query}&rdquo;.
            </div>
          )}

          {!loading && !loadError && filteredProjects.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredProjects.map((project) => (
                <div key={project.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => router.push(`/workspace/${project.id}`)}
                  onKeyDown={(e) => { if (e.key === "Enter") router.push(`/workspace/${project.id}`); }}
                  className="relative group p-5 rounded-xl cursor-pointer transition-all flex flex-col justify-between h-40 hover:-translate-y-1"
                  style={{ background: "rgba(2,14,8,0.6)", border: "1px solid rgba(255,255,255,0.06)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "rgba(0,200,150,0.15)"; (e.currentTarget as HTMLElement).style.boxShadow = "0 16px 48px rgba(0,0,0,0.3)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.06)"; (e.currentTarget as HTMLElement).style.boxShadow = "none"; }}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg flex items-center justify-center"
                        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
                        <Folder className="w-5 h-5 transition-colors duration-200" style={{ color: "rgba(255,255,255,0.4)" }} />
                      </div>
                      <div>
                        <h3 className="font-semibold text-white tracking-tight group-hover:text-[#00C896] transition-colors">{project.name}</h3>
                        <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>{project.framework}</p>
                      </div>
                    </div>
                    <button
                      aria-label={`More actions for ${project.name}`}
                      onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === project.id ? null : project.id); }}
                      className="p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                      style={{ color: "rgba(255,255,255,0.4)" }}
                    >
                      {deletingId === project.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <MoreVertical className="w-4 h-4" />}
                    </button>
                    <AnimatePresence>
                      {openMenuId === project.id && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-3 top-12 w-40 rounded-lg overflow-hidden z-20"
                          style={{ background: "#0b2418", border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 12px 32px rgba(0,0,0,0.6)" }}
                        >
                          <button
                            onClick={() => handleDeleteProject(project.id)}
                            className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-left hover:bg-white/5 transition-colors text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete project
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  <div className="flex items-center justify-between text-xs font-medium" style={{ color: "rgba(255,255,255,0.3)" }}>
                    <span>{timeAgo(project.updated_at)}</span>
                    {project.status === "generating" && (
                      <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full"
                        style={{ color: "#00C896", background: "rgba(0,200,150,0.08)", border: "1px solid rgba(0,200,150,0.15)" }}>
                        <div className="w-1.5 h-1.5 rounded-full bg-[#00C896] animate-pulse" /> Active
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            role="status"
            className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl text-sm"
            style={{ background: "#0b2418", border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 20px 60px rgba(0,0,0,0.6)" }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* New Project Modal */}
      <AnimatePresence>
        {isNewProjectModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="new-project-title">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 backdrop-blur-sm" style={{ background: "rgba(0,0,0,0.7)" }}
              onClick={() => setIsNewProjectModalOpen(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.96, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 16 }}
              className="relative w-full max-w-2xl rounded-2xl overflow-hidden flex flex-col aurora-border"
              style={{ background: "#06180f", border: "1px solid rgba(255,255,255,0.08)", boxShadow: "0 40px 80px rgba(0,0,0,0.7)" }}
            >
              <div className="flex items-center justify-between p-6" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)" }}>
                <h2 id="new-project-title" className="text-xl font-bold text-white tracking-tight">Create New Project</h2>
                <button onClick={() => setIsNewProjectModalOpen(false)} aria-label="Close dialog" className="p-1.5 rounded-lg transition-colors" style={{ color: "rgba(255,255,255,0.4)" }}>
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 space-y-6">
                <div>
                  <label htmlFor="project-name" className="block text-sm font-medium mb-2" style={{ color: "rgba(255,255,255,0.6)" }}>Project Name</label>
                  <input
                    id="project-name"
                    ref={nameInputRef}
                    type="text"
                    placeholder="e.g. my-awesome-app"
                    value={projectName}
                    onChange={(e) => { setProjectName(e.target.value); setNameError(null); }}
                    className="w-full rounded-xl px-4 py-3 text-white text-sm focus:outline-none transition-all"
                    style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${nameError ? "rgba(239,68,68,0.5)" : "rgba(255,255,255,0.08)"}` }}
                    onFocus={(e) => { e.currentTarget.style.borderColor = "rgba(0,200,150,0.3)"; }}
                    onBlur={(e) => { e.currentTarget.style.borderColor = nameError ? "rgba(239,68,68,0.5)" : "rgba(255,255,255,0.08)"; }}
                  />
                  {nameError && <p className="text-xs text-red-400 mt-2">{nameError}</p>}
                </div>
                <div>
                  <span className="block text-sm font-medium mb-2" style={{ color: "rgba(255,255,255,0.6)" }}>Framework</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {FRAMEWORKS.map((fw) => (
                      <button key={fw} type="button" onClick={() => setSelectedFramework(fw)}
                        aria-pressed={selectedFramework === fw}
                        className="p-3 rounded-xl cursor-pointer text-center transition-all"
                        style={{
                          background: selectedFramework === fw ? "rgba(0,200,150,0.08)" : "rgba(255,255,255,0.03)",
                          border: `1px solid ${selectedFramework === fw ? "rgba(0,200,150,0.25)" : "rgba(255,255,255,0.06)"}`,
                          color: selectedFramework === fw ? "#00C896" : "rgba(255,255,255,0.5)",
                        }}
                      >
                        <span className="text-sm font-medium">{fw}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label htmlFor="project-prompt" className="block text-sm font-medium mb-2" style={{ color: "rgba(255,255,255,0.6)" }}>Initial Prompt (Optional)</label>
                  <textarea
                    id="project-prompt"
                    placeholder="Describe what you want to build..."
                    value={initialPrompt}
                    onChange={(e) => setInitialPrompt(e.target.value)}
                    className="w-full rounded-xl px-4 py-3 text-white text-sm focus:outline-none h-32 resize-none transition-all"
                    style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                    onFocus={(e) => { e.currentTarget.style.borderColor = "rgba(0,200,150,0.3)"; }}
                    onBlur={(e) => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
                  />
                </div>
              </div>
              <div className="p-6 flex justify-end gap-3" style={{ background: "rgba(255,255,255,0.02)", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                <button onClick={() => setIsNewProjectModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl font-medium transition-colors" style={{ color: "rgba(255,255,255,0.5)" }}>
                  Cancel
                </button>
                <button onClick={handleCreateProject} disabled={creating}
                  className="btn-aurora-primary relative overflow-hidden px-5 py-2.5 rounded-xl font-semibold flex items-center gap-2 disabled:opacity-60">
                  <span className="relative z-10 flex items-center gap-2">
                    {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    {creating ? "Creating..." : "Create & Open Workspace"}
                  </span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
