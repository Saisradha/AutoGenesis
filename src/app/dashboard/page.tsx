"use client";

import { useCallback, useEffect, useRef, useState, Suspense } from "react";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import {
  FilePlus, FolderOpen, GitBranch, Sparkles,
  BookOpen, Code, Loader2,
  Trash2, Edit2, Layers
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  listProjects,
  createProject,
  deleteProject,
  renameProject,
} from "@/lib/projects";
import { batchUpsertFiles } from "@/lib/files";
import { timeAgo } from "@/lib/timeAgo";
import type { Project } from "@/types/project";
import JSZip from "jszip";

export default function Dashboard() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#1e1e1e] flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-[#00C896]" /></div>}>
      <DashboardContent />
    </Suspense>
  );
}

function DashboardContent() {
  const supabase = createClient();
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);


  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // New project state
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newProjName, setNewProjName] = useState("");
  const [newProjPrompt, setNewProjPrompt] = useState("");
  const [newProjFramework, setNewProjFramework] = useState("auto");
  const [nameError, setNameError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Actions state
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [editName, setEditName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // ZIP import
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await listProjects(supabase);
      setProjects(data);
    } catch {
      setLoadError("Failed to fetch projects.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    async function init() {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        router.replace("/login");
        return;
      }
      setUserId(data.user.id);
      setUserEmail(data.user.email ?? null);
      await loadProjects();
    }
    init();
  }, [supabase, router, loadProjects]);

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  async function handleCreate() {
    const trimmed = newProjName.trim();
    if (!trimmed) {
      setNameError("Please enter a workspace name.");
      return;
    }
    setCreating(true);
    try {
      let uid = userId;
      if (!uid) {
        const { data } = await supabase.auth.getUser();
        uid = data.user?.id ?? null;
      }
      if (!uid) return;

      const project = await createProject(supabase, uid, {
        name: trimmed,
        framework: newProjFramework,
        prompt: newProjPrompt.trim(),
      });
      setIsNewModalOpen(false);
      setNewProjName("");
      setNewProjPrompt("");
      setNewProjFramework("auto");
      router.push(`/workspace/${project.id}`);
    } catch {
      showToast("Could not create project workspace.");
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await deleteProject(supabase, id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      showToast("Workspace deleted.");
    } catch {
      showToast("Delete failed.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleZipImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setImporting(true);
    showToast("Importing project files from ZIP...");
    try {
      let uid = userId;
      if (!uid) {
        const { data } = await supabase.auth.getUser();
        uid = data.user?.id ?? null;
      }
      if (!uid) return;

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
        throw new Error("No valid files in ZIP.");
      }

      const baseName = file.name.replace(/\.[^/.]+$/, "");
      const newProj = await createProject(supabase, uid, {
        name: baseName,
        framework: "React",
        prompt: `ZIP Import: ${file.name}`,
      });

      await batchUpsertFiles(supabase, newProj.id, extractedFiles);

      setProjects((prev) => [newProj, ...prev]);
      showToast("Import successful.");
      router.push(`/workspace/${newProj.id}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "ZIP import failed.");
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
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
      showToast("Workspace renamed.");
    } catch {
      showToast("Rename failed.");
    } finally {
      setRenaming(false);
    }
  }

  return (
    <div className="min-h-screen text-[#cccccc] flex flex-col font-sans select-none" style={{ backgroundColor: "#1e1e1e" }}>
      {/* Header bar */}
      <header className="h-10 border-b border-[#2d2d2d] bg-[#1e1e1e] flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-3 text-xs">
          <span className="text-[#00c896] font-bold tracking-wider">AutoGenesis AI</span>
          <span className="text-white/20">|</span>
          <span className="text-white/40">Visual Studio Code Welcome</span>
        </div>
        <div className="flex items-center gap-2">
          {userEmail && (
            <span className="text-[11px] text-white/40 mr-2">{userEmail}</span>
          )}
          <button
            onClick={handleLogout}
            className="px-2.5 py-1 rounded bg-[#2d2d2d] hover:bg-[#3d3d3d] text-white text-xs border border-white/5 transition-colors cursor-pointer"
          >
            Log Out
          </button>
        </div>
      </header>

      {/* Main Start Screen Grid */}
      <main className="flex-1 flex overflow-y-auto max-w-5xl w-full mx-auto p-12">
        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-16">
          
          {/* Left Column: Start & Recent */}
          <div className="space-y-10">
            <div>
              <h1 className="text-white text-4xl font-light tracking-tight mb-1">Visual Studio Code</h1>
              <p className="text-white/40 text-lg font-light">Editing evolved</p>
            </div>

            {/* Start Section */}
            <div className="space-y-4">
              <h2 className="text-white text-sm font-semibold tracking-wider uppercase opacity-80">Start</h2>
              
              <div className="space-y-2">
                <button
                  onClick={() => setIsNewModalOpen(true)}
                  className="flex items-center gap-3 text-sm text-[#00c896] hover:text-[#00FF94] hover:underline bg-transparent border-none p-1 cursor-pointer transition-colors"
                >
                  <FilePlus className="w-4 h-4" />
                  <span>New Workspace...</span>
                </button>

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
                  className="flex items-center gap-3 text-sm text-[#00c896] hover:text-[#00FF94] hover:underline bg-transparent border-none p-1 cursor-pointer transition-colors"
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>Open Folder (ZIP Import)...</span>
                </button>

                <div className="flex items-center gap-3 text-sm text-white/30 p-1">
                  <GitBranch className="w-4 h-4" />
                  <span>Clone Git Repository...</span>
                </div>
              </div>
            </div>

            {/* Recent Section */}
            <div className="space-y-4">
              <h2 className="text-white text-sm font-semibold tracking-wider uppercase opacity-80">Recent Workspaces</h2>
              
              {loading ? (
                <div className="flex items-center gap-2 text-white/30 text-xs py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#00c896]" /> Loading recent workspaces...
                </div>
              ) : loadError ? (
                <div className="text-red-400 text-xs py-2">{loadError}</div>
              ) : projects.length === 0 ? (
                <div className="text-white/20 text-xs py-2">No recent workspaces. Create one above to get started.</div>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto custom-scrollbar pr-2">
                  {projects.map((project) => (
                    <div
                      key={project.id}
                      className="group flex items-center justify-between p-2 rounded hover:bg-white/5 transition-colors cursor-pointer"
                      onClick={() => router.push(`/workspace/${project.id}`)}
                    >
                      <div className="min-w-0 flex items-center gap-3">
                        <div className="w-8 h-8 rounded bg-white/5 flex items-center justify-center border border-white/5 shrink-0">
                          <Code className="w-4 h-4 text-white/40" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-white/80 group-hover:text-[#00c896] truncate transition-colors">
                            {project.name}
                          </h3>
                          <p className="text-[10px] text-white/30 truncate mt-0.5">
                            C:\Workspace\{project.name.toLowerCase().replace(/\s+/g, "-")}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] text-white/20">{timeAgo(project.updated_at)}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingProject(project);
                            setEditName(project.name);
                          }}
                          className="p-1 hover:bg-white/5 rounded text-white/30 hover:text-white transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(project.id);
                          }}
                          disabled={deletingId === project.id}
                          className="p-1 hover:bg-red-900/20 rounded text-white/30 hover:text-red-400 transition-colors cursor-pointer"
                        >
                          {deletingId === project.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Walkthroughs & Docs */}
          <div className="space-y-8">
            <h2 className="text-white text-sm font-semibold tracking-wider uppercase opacity-80">Walkthroughs</h2>
            
            <div className="space-y-3">
              {[
                { title: "Get started with full-stack development", desc: "Initialize frontend, backend, and static file routers in one click.", icon: Layers, color: "text-[#00c896]" },
                { title: "Learn the AutoGenesis Fundamentals", desc: "Discover how AI builds, tests, and compiles files autonomously.", icon: BookOpen, color: "text-blue-400" },
                { title: "Modernize with Copilot agent", desc: "Modify local workspace files and apply prompt updates on the fly.", icon: Sparkles, color: "text-purple-400" }
              ].map((wt, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-lg bg-white/[0.02] border border-white/5 hover:border-white/10 hover:bg-white/[0.04] transition-all cursor-pointer flex gap-4 group"
                  onClick={() => setIsNewModalOpen(true)}
                >
                  <div className="shrink-0 mt-1">
                    <wt.icon className={`w-5 h-5 ${wt.color}`} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-white/80 group-hover:text-white transition-colors">{wt.title}</h3>
                    <p className="text-xs text-white/40 leading-relaxed">{wt.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-white/5 text-xs text-white/30 flex justify-between items-center">
              <span>AutoGenesis Engine v3.1</span>
              <div className="flex gap-4">
                <span className="hover:text-white cursor-pointer transition-colors">Documentation</span>
                <span className="hover:text-white cursor-pointer transition-colors">Keyboard Shortcuts</span>
              </div>
            </div>
          </div>

        </div>
      </main>

      {/* New Workspace Creation Modal */}
      <AnimatePresence>
        {isNewModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setIsNewModalOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              className="relative w-full max-w-lg rounded-xl overflow-hidden border border-[#2d2d2d] bg-[#1e1e1e] flex flex-col p-6 space-y-5"
              style={{ boxShadow: "0 25px 50px -12px rgba(0,0,0,0.5)" }}
            >
              <div className="flex items-center justify-between border-b border-white/5 pb-3">
                <h2 className="text-white text-base font-semibold">Generate New Workspace</h2>
                <button
                  onClick={() => { setIsNewModalOpen(false); setNewProjFramework("auto"); }}
                  className="p-1 rounded text-white/30 hover:text-white transition-colors bg-transparent border-none cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="new-proj-name" className="block text-xs font-semibold text-white/60 mb-1.5 uppercase tracking-wider">
                    Workspace Name
                  </label>
                  <input
                    id="new-proj-name"
                    type="text"
                    placeholder="e.g. portfolio-website"
                    value={newProjName}
                    onChange={(e) => { setNewProjName(e.target.value); setNameError(null); }}
                    className="w-full text-sm px-3.5 py-2.5 rounded bg-[#252526] border border-white/5 text-white focus:outline-none focus:border-[#00c896]/50"
                  />
                  {nameError && <p className="text-xs text-red-400 mt-1.5">{nameError}</p>}
                </div>

                {/* Framework Selector */}
                <div>
                  <label className="block text-xs font-semibold text-white/60 mb-2 uppercase tracking-wider">
                    Framework
                  </label>
                  <div className="flex gap-2">
                    {[
                      { value: "auto", label: "🤖 Auto-detect" },
                      { value: "React", label: "⚛️ React" },
                      { value: "Next.js", label: "▲ Next.js" },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setNewProjFramework(opt.value)}
                        className={`flex-1 py-1.5 px-2 rounded text-xs font-medium border transition-all cursor-pointer ${
                          newProjFramework === opt.value
                            ? "bg-[#00c896]/15 border-[#00c896]/60 text-[#00c896]"
                            : "bg-transparent border-white/10 text-white/40 hover:text-white/70 hover:border-white/20"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-white/25 mt-1.5">
                    {newProjFramework === "auto"
                      ? "AI detects the best type from your prompt (HTML, Python, React, etc.)"
                      : newProjFramework === "React"
                      ? "Generates a React + Vite + TypeScript project"
                      : "Generates a Next.js App Router + TypeScript project"}
                  </p>
                </div>

                <div>
                  <label htmlFor="new-proj-prompt" className="block text-xs font-semibold text-white/60 mb-1.5 uppercase tracking-wider">
                    What should the workspace generate?
                  </label>
                  <textarea
                    id="new-proj-prompt"
                    placeholder="E.g. A sleek portfolio website with interactive filter tabs, a contact form, and full backend integrations..."
                    value={newProjPrompt}
                    onChange={(e) => setNewProjPrompt(e.target.value)}
                    className="w-full text-sm px-3.5 py-2.5 rounded bg-[#252526] border border-white/5 text-white focus:outline-none focus:border-[#00c896]/50 h-28 resize-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-white/5">
                <button
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-4 py-2 rounded text-xs text-white/40 hover:text-white transition-colors bg-transparent border-none cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreate}
                  disabled={creating}
                  className="px-5 py-2 rounded bg-[#00c896] hover:bg-[#00e0a7] text-black font-semibold text-xs transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
                >
                  {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>Create Workspace</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Rename Dialog Modal */}
      <AnimatePresence>
        {editingProject && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60" onClick={() => setEditingProject(null)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="relative w-full max-w-sm rounded-xl overflow-hidden bg-[#1e1e1e] border border-[#2d2d2d] p-6 space-y-4"
            >
              <h2 className="text-white text-sm font-semibold">Rename Workspace</h2>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full text-sm px-3 py-2 rounded bg-[#252526] border border-white/10 text-white focus:outline-none"
              />
              <div className="flex justify-end gap-3">
                <button onClick={() => setEditingProject(null)} className="px-3 py-1.5 text-xs text-white/40 hover:text-white cursor-pointer bg-transparent border-none">
                  Cancel
                </button>
                <button
                  onClick={handleRenameSubmit}
                  disabled={renaming || !editName.trim()}
                  className="px-4 py-1.5 rounded bg-[#00c896] hover:bg-[#00e0a7] text-black font-semibold text-xs cursor-pointer"
                >
                  {renaming && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />}
                  Save
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast popup */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded bg-[#2d2d2d] border border-white/10 text-xs font-medium text-white/90 shadow-2xl"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
