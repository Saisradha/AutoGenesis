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
  Star, Archive, Copy, Edit2, Upload, FileArchive, CheckCircle2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  listProjects,
  createProject,
  deleteProject,
  starProject,
  archiveProject,
  duplicateProject,
  renameProject,
} from "@/lib/projects";
import { batchUpsertFiles } from "@/lib/files";
import { timeAgo } from "@/lib/timeAgo";
import type { Project } from "@/types/project";
import JSZip from "jszip";

const FRAMEWORKS = ["Next.js", "React", "Node.js", "Python"];

export default function Dashboard() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#020e08] flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-[#00C896]" /></div>}>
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
  const [activeFilter, setActiveFilter] = useState<"all" | "starred" | "archived">("all");

  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [selectedFramework, setSelectedFramework] = useState("Next.js");
  const [initialPrompt, setInitialPrompt] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Edit / Rename Project
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [editName, setEditName] = useState("");
  const [renaming, setRenaming] = useState(false);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // File upload state for importing ZIP
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);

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

  // Prompt handoff from homepage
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

  async function handleStarProject(id: string, starred: boolean) {
    setOpenMenuId(null);
    try {
      await starProject(supabase, id, starred);
      setProjects((prev) =>
        prev.map((p) => (p.id === id ? { ...p, is_starred: starred } : p))
      );
      showToast(starred ? "Project starred." : "Project unstarred.");
    } catch {
      showToast("Couldn't star project. Please try again.");
    }
  }

  async function handleArchiveProject(id: string, archived: boolean) {
    setOpenMenuId(null);
    try {
      await archiveProject(supabase, id, archived);
      setProjects((prev) =>
        prev.map((p) => (p.id === id ? { ...p, is_archived: archived } : p))
      );
      showToast(archived ? "Project archived." : "Project unarchived.");
    } catch {
      showToast("Couldn't archive project.");
    }
  }

  async function handleDuplicateProject(id: string) {
    setOpenMenuId(null);
    try {
      let uid = userId;
      if (!uid) {
        const { data } = await supabase.auth.getUser();
        uid = data?.user?.id ?? null;
      }
      if (!uid) return;
      const copy = await duplicateProject(supabase, uid, id);
      setProjects((prev) => [copy, ...prev]);
      showToast("Project duplicated.");
    } catch {
      showToast("Couldn't duplicate project.");
    }
  }

  async function handleRenameSubmit() {
    if (!editingProject) return;
    const trimmed = editName.trim();
    if (!trimmed) return;

    setRenaming(true);
    try {
      await renameProject(supabase, editingProject.id, trimmed);
      setProjects((prev) =>
        prev.map((p) => (p.id === editingProject.id ? { ...p, name: trimmed } : p))
      );
      setEditingProject(null);
      showToast("Project renamed.");
    } catch {
      showToast("Couldn't rename project.");
    } finally {
      setRenaming(false);
    }
  }

  // Import project files from a local ZIP
  async function handleZipImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setImporting(true);
    showToast("Importing project ZIP...");
    try {
      let uid = userId;
      if (!uid) {
        const { data } = await supabase.auth.getUser();
        uid = data?.user?.id ?? null;
      }
      if (!uid) return;

      // Extract ZIP files
      const zip = await JSZip.loadAsync(file);
      const filePromises: Array<Promise<{ path: string; content: string }>> = [];

      zip.forEach((relativePath, zipEntry) => {
        if (!zipEntry.dir) {
          filePromises.push(
            zipEntry.async("string").then((content) => ({
              path: relativePath,
              content,
            }))
          );
        }
      });

      const extractedFiles = await Promise.all(filePromises);
      if (extractedFiles.length === 0) {
        throw new Error("No files found in the ZIP.");
      }

      // Create new project placeholder
      const baseName = file.name.replace(/\.[^/.]+$/, "");
      const newProj = await createProject(supabase, uid, {
        name: baseName,
        framework: "React",
        prompt: `Imported from ZIP: ${file.name}`,
      });

      // Save files to Supabase files table
      await batchUpsertFiles(supabase, newProj.id, extractedFiles);

      setProjects((prev) => [newProj, ...prev]);
      showToast("ZIP project imported successfully.");
      router.push(`/workspace/${newProj.id}`);
    } catch (err: any) {
      showToast(err.message || "Failed to import ZIP.");
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  // Filters logic
  const filteredProjects = projects
    .filter((p) => {
      const matchesSearch = p.name.toLowerCase().includes(query.trim().toLowerCase());
      if (activeFilter === "starred") return matchesSearch && p.is_starred;
      if (activeFilter === "archived") return matchesSearch && p.is_archived;
      return matchesSearch && !p.is_archived; // default view doesn't show archived
    });

  return (
    <div className="min-h-screen text-white flex flex-col" style={{ background: "#020e08" }}>
      {/* Ambient backgrounds */}
      <div className="fixed inset-0 pointer-events-none" style={{
        zIndex: 0,
        background: "radial-gradient(ellipse 60% 40% at 30% 20%, rgba(0,200,150,0.04) 0%, transparent 60%)",
      }} />

      {/* Navigation */}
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

      {/* Main dashboard content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-8 relative z-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">Welcome back.</h1>
            <p style={{ color: "rgba(255,255,255,0.4)" }}>Build and configure your AI applications autonomously.</p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="file"
              accept=".zip"
              ref={fileInputRef}
              onChange={handleZipImport}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              className="px-4 py-2.5 rounded-xl font-medium transition-all flex items-center gap-2 hover:-translate-y-0.5 bg-white/5 border border-white/10 text-white/70 hover:text-white cursor-pointer"
            >
              {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Import ZIP Project
            </button>
            <button onClick={openNewProjectModal}
              className="btn-aurora-primary relative overflow-hidden px-4 py-2.5 rounded-xl font-semibold flex items-center gap-2 cursor-pointer">
              <span className="relative z-10 flex items-center gap-2"><Plus className="w-4 h-4" /> New Project</span>
            </button>
          </div>
        </div>

        {/* Filter Navigation */}
        <div className="flex border-b border-white/5 mb-8 gap-6">
          {(["all", "starred", "archived"] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className={`pb-3 text-sm font-semibold capitalize border-b-2 transition-all cursor-pointer ${
                activeFilter === filter
                  ? "text-[#00C896] border-[#00C896]"
                  : "text-white/40 hover:text-white/60 border-transparent"
              }`}
            >
              {filter} Projects
            </button>
          ))}
        </div>

        {/* List content */}
        <div>
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-40 rounded-xl bg-white/[0.02] border border-white/5 animate-pulse" />
              ))}
            </div>
          )}

          {!loading && loadError && (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-center" style={{ color: "rgba(255,255,255,0.5)" }}>
              <AlertCircle className="w-6 h-6 text-red-400" />
              <p>{loadError}</p>
              <button onClick={loadProjects} className="btn-aurora-secondary px-4 py-2 rounded-lg text-sm">Retry</button>
            </div>
          )}

          {!loading && !loadError && filteredProjects.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-center rounded-2xl" style={{ border: "1px dashed rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.4)" }}>
              <Folder className="w-8 h-8" />
              <p>No projects found in this section.</p>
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
                      <div className="min-w-0">
                        <h3 className="font-semibold text-white tracking-tight group-hover:text-[#00C896] transition-colors truncate">{project.name}</h3>
                        <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>{project.framework}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {project.is_starred && <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />}
                      <button
                        aria-label={`More actions for ${project.name}`}
                        onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === project.id ? null : project.id); }}
                        className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-white/5 transition-opacity"
                        style={{ color: "rgba(255,255,255,0.4)" }}
                      >
                        {deletingId === project.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <MoreVertical className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Popover Action Menu */}
                    <AnimatePresence>
                      {openMenuId === project.id && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-3 top-12 w-48 rounded-lg overflow-hidden z-20"
                          style={{ background: "#0b2418", border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 12px 32px rgba(0,0,0,0.6)" }}
                        >
                          <button
                            onClick={() => { setEditingProject(project); setEditName(project.name); setOpenMenuId(null); }}
                            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-left hover:bg-white/5 transition-colors text-white/70"
                          >
                            <Edit2 className="w-3.5 h-3.5" /> Rename
                          </button>
                          <button
                            onClick={() => handleStarProject(project.id, !project.is_starred)}
                            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-left hover:bg-white/5 transition-colors text-white/70"
                          >
                            <Star className="w-3.5 h-3.5" /> {project.is_starred ? "Unstar" : "Star"}
                          </button>
                          <button
                            onClick={() => handleArchiveProject(project.id, !project.is_archived)}
                            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-left hover:bg-white/5 transition-colors text-white/70"
                          >
                            <Archive className="w-3.5 h-3.5" /> {project.is_archived ? "Unarchive" : "Archive"}
                          </button>
                          <button
                            onClick={() => handleDuplicateProject(project.id)}
                            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-left hover:bg-white/5 transition-colors text-white/70"
                          >
                            <Copy className="w-3.5 h-3.5" /> Duplicate
                          </button>
                          <div className="h-px bg-white/5 my-1" />
                          <button
                            onClick={() => handleDeleteProject(project.id)}
                            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-left hover:bg-white/5 transition-colors text-red-400 font-medium"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  <div className="flex items-center justify-between text-xs font-medium" style={{ color: "rgba(255,255,255,0.3)" }}>
                    <span>{timeAgo(project.updated_at)}</span>
                    {project.deployed_url ? (
                      <span className="text-[10px] text-emerald-400 bg-emerald-500/5 px-2 py-0.5 rounded border border-emerald-500/10">
                        Live
                      </span>
                    ) : (
                      <span>Draft</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* New Project Modal */}
      <AnimatePresence>
        {isNewProjectModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="new-project-title">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 backdrop-blur-sm bg-black/70"
              onClick={() => setIsNewProjectModalOpen(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.96, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 16 }}
              className="relative w-full max-w-2xl rounded-2xl overflow-hidden flex flex-col aurora-border bg-[#06180f]"
              style={{ border: "1px solid rgba(255,255,255,0.08)", boxShadow: "0 40px 80px rgba(0,0,0,0.7)" }}
            >
              <div className="flex items-center justify-between p-6 bg-white/[0.02]" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                <h2 id="new-project-title" className="text-xl font-bold text-white tracking-tight">Create New Project</h2>
                <button onClick={() => setIsNewProjectModalOpen(false)} aria-label="Close dialog" className="p-1.5 rounded-lg transition-colors text-white/40 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 space-y-6">
                <div>
                  <label htmlFor="project-name" className="block text-sm font-medium mb-2 text-white/60">Project Name</label>
                  <input
                    id="project-name"
                    type="text"
                    placeholder="e.g. my-awesome-app"
                    value={projectName}
                    onChange={(e) => { setProjectName(e.target.value); setNameError(null); }}
                    className="w-full rounded-xl px-4 py-3 text-white text-sm focus:outline-none transition-all"
                    style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${nameError ? "rgba(239,68,68,0.5)" : "rgba(255,255,255,0.08)"}` }}
                  />
                  {nameError && <p className="text-xs text-red-400 mt-2">{nameError}</p>}
                </div>
                <div>
                  <span className="block text-sm font-medium mb-2 text-white/60">Framework</span>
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
                  <label htmlFor="project-prompt" className="block text-sm font-medium mb-2 text-white/60">Initial Prompt (Optional)</label>
                  <textarea
                    id="project-prompt"
                    placeholder="Describe what you want to build..."
                    value={initialPrompt}
                    onChange={(e) => setInitialPrompt(e.target.value)}
                    className="w-full rounded-xl px-4 py-3 text-white text-sm focus:outline-none h-32 resize-none transition-all"
                    style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                  />
                </div>
              </div>
              <div className="p-6 flex justify-end gap-3 bg-white/[0.02]" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                <button onClick={() => setIsNewProjectModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl font-medium transition-colors text-white/50 hover:text-white cursor-pointer">
                  Cancel
                </button>
                <button onClick={handleCreateProject} disabled={creating}
                  className="btn-aurora-primary relative overflow-hidden px-5 py-2.5 rounded-xl font-semibold flex items-center gap-2 disabled:opacity-60 cursor-pointer">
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

      {/* Rename Dialog Modal */}
      <AnimatePresence>
        {editingProject && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog">
            <div className="absolute inset-0 backdrop-blur-sm bg-black/70" onClick={() => setEditingProject(null)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative w-full max-w-md rounded-2xl overflow-hidden flex flex-col bg-[#06180f] aurora-border p-6 space-y-4"
              style={{ border: "1px solid rgba(255,255,255,0.08)" }}
            >
              <h2 className="text-lg font-bold">Rename Project</h2>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none bg-white/5 border border-white/10"
              />
              <div className="flex justify-end gap-3">
                <button onClick={() => setEditingProject(null)} className="px-4 py-2 text-xs text-white/50 hover:text-white cursor-pointer">
                  Cancel
                </button>
                <button
                  onClick={handleRenameSubmit}
                  disabled={renaming || !editName.trim()}
                  className="btn-aurora-primary px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {renaming && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast Alert */}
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
    </div>
  );
}
