"use client";

import { useCallback, useEffect, useRef, useState, Suspense, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Plus, Upload, FolderOpen } from "lucide-react";
import JSZip from "jszip";

// Client utils
import {
  listProjects,
  createProject,
  deleteProject,
  renameProject,
  starProject,
  archiveProject,
  duplicateProject,
  touchProject,
  softDeleteProject,
  restoreProject,
  updateProjectTags,
  listBuildHistory,
  type BuildHistoryItem,
} from "@/lib/projects";
import { batchUpsertFiles } from "@/lib/files";
import type { Project } from "@/types/project";

// Sub-components
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SearchFilterBar from "@/components/dashboard/SearchFilterBar";
import ProjectCard from "@/components/dashboard/ProjectCard";
import SidebarActivity from "@/components/dashboard/SidebarActivity";
import NewProjectModal from "@/components/dashboard/NewProjectModal";
import SettingsModal from "@/components/dashboard/SettingsModal";
import { trackLogout, trackProjectCreated, identifyUser } from "@/lib/analytics";
import { captureAppError, setSentryUser, clearSentryUser } from "@/lib/sentry";

function parseError(err: any): string {
  if (!err) return "Unknown error";
  if (typeof err === "string") return err;
  if (err instanceof Error) return err.message || err.toString();
  
  if (typeof err === "object") {
    if (err.message) return String(err.message);
    if (err.error_description) return String(err.error_description);
    if (err.error) {
      if (typeof err.error === "string") return err.error;
      if (typeof err.error === "object" && err.error.message) return String(err.error.message);
    }
    const props = Object.getOwnPropertyNames(err);
    for (const prop of props) {
      if (prop.toLowerCase().includes("message") && err[prop]) {
        return String(err[prop]);
      }
    }
    for (const prop of props) {
      if (prop.toLowerCase().includes("detail") && err[prop]) {
        return String(err[prop]);
      }
    }
    for (const prop of props) {
      if (err[prop] && typeof err[prop] === "string") {
        return err[prop];
      }
    }
    try {
      return JSON.stringify(err, props);
    } catch {
      return String(err);
    }
  }
  return String(err);
}

function getLocalProjectsKey(userId?: string | null): string {
  if (userId && userId !== "guest-dev-user") {
    return `autogenesis_local_projects_${userId}`;
  }
  return "autogenesis_local_projects_guest";
}

function getLocalProjects(userId?: string | null): Project[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const key = getLocalProjectsKey(userId);
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
    // Legacy migration fallback
    const legacyRaw = localStorage.getItem("autogenesis_local_projects");
    if (legacyRaw) {
      const legacy: Project[] = JSON.parse(legacyRaw);
      const filtered = legacy.filter((p) => {
        if (!userId || userId === "guest-dev-user") {
          return !p.user_id || p.user_id === "guest-dev-user";
        }
        return p.user_id === userId;
      });
      if (filtered.length > 0) {
        localStorage.setItem(key, JSON.stringify(filtered));
        return filtered;
      }
    }
  } catch {}
  return [];
}

function saveLocalProjects(projects: Project[], userId?: string | null): void {
  if (typeof localStorage === "undefined") return;
  try {
    const key = getLocalProjectsKey(userId);
    localStorage.setItem(key, JSON.stringify(projects));
  } catch {}
}

export default function Dashboard() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#1e1e1e] flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#00C896]" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}

function DashboardContent() {
  const supabase = useMemo(() => {
    return typeof window !== "undefined" ? createClient() : (null as unknown as ReturnType<typeof createClient>);
  }, []);
  const router = useRouter();
  const searchParams = useSearchParams();

  // User state
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);

  // Projects store state (master array)
  const [allWorkspaces, setAllWorkspaces] = useState<Project[]>([]);
  const [buildHistory, setBuildHistory] = useState<BuildHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters & Sorting state
  const [searchQuery, setSearchQuery] = useState("");
  const [frameworkFilter, setFrameworkFilter] = useState("all");
  const [sortBy, setSortBy] = useState("recent");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"active" | "archived" | "trash">("active");

  // Modals visibility state
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  // Pre-fill values for modal
  const [modalInitialValues, setModalInitialValues] = useState<{
    name: string;
    framework: string;
    prompt: string;
    tags: string[];
  } | undefined>(undefined);

  // ZIP Import ref
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, []);

  // Primary loader function
  const loadWorkspaces = useCallback(async (activeUserId?: string | null) => {
    if (!supabase) return;
    setLoading(true);
    setLoadError(null);
    const targetUserId = activeUserId !== undefined ? activeUserId : userId;
    try {
      // Fetch all projects including archived/deleted to filter client-side
      const data = await listProjects(supabase, {
        includeArchived: true,
        showDeleted: true,
        userId: targetUserId && targetUserId !== "guest-dev-user" ? targetUserId : undefined,
      });

      const localProjects = getLocalProjects(targetUserId);
      const combined = [...localProjects, ...(data ?? [])];
      const unique = Array.from(new Map(combined.map((p) => [p.id, p])).values());
      setAllWorkspaces(unique);

      // Fetch recent project build history logs
      const builds = await listBuildHistory(supabase).catch(() => []);
      setBuildHistory(builds);
    } catch (err: unknown) {
      let errorMsg = parseError(err);
      console.warn("Failed to fetch workspaces from Supabase:", err);

      const isNetwork =
        errorMsg.toLowerCase().includes("fetch") ||
        errorMsg.toLowerCase().includes("network") ||
        errorMsg.toLowerCase().includes("load failed") ||
        errorMsg.toLowerCase().includes("dns");

      if (isNetwork) {
        let localProjects = getLocalProjects(targetUserId);
        const isGuest = !targetUserId || targetUserId === "guest-dev-user";

        if (localProjects.length === 0 && isGuest) {
          localProjects = [
            {
              id: "demo-saas-platform",
              user_id: "guest-dev-user",
              name: "AI Analytics SaaS Platform",
              framework: "Next.js",
              prompt: "Create an AI analytics dashboard with real-time metrics and charts",
              description: "AI analytics dashboard with real-time metrics and charts",
              status: "completed",
              is_starred: true,
              is_archived: false,
              deployed_url: null,
              last_generated_at: new Date().toISOString(),
              last_opened_at: new Date().toISOString(),
              tags: ["AI", "Analytics", "Demo"],
              template_id: null,
              deleted_at: null,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            {
              id: "demo-ecommerce-store",
              user_id: "guest-dev-user",
              name: "Modern E-Commerce Storefront",
              framework: "React",
              prompt: "Build a sleek e-commerce store with shopping cart and product filters",
              description: "Modern e-commerce storefront with cart",
              status: "completed",
              is_starred: false,
              is_archived: false,
              deployed_url: null,
              last_generated_at: new Date().toISOString(),
              last_opened_at: new Date().toISOString(),
              tags: ["E-Commerce", "Tailwind", "Demo"],
              template_id: null,
              deleted_at: null,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
          ];
          saveLocalProjects(localProjects, targetUserId);
        }
        setAllWorkspaces(localProjects);
        setLoadError(
          "Supabase project is paused/unreachable (dpwsjbqfneywdqaejuwg.supabase.co). Running in Offline / Local Developer Mode. Projects are saved locally."
        );
      } else {
        if (errorMsg.includes("column") && errorMsg.includes("does not exist")) {
          errorMsg = `Database schema is out of sync. Please copy the contents of "supabase/migrations/0007_projects_phase2.sql" and run them in your Supabase SQL Editor. (Reason: ${errorMsg})`;
        }
        setLoadError(errorMsg);
      }
    } finally {
      setLoading(false);
    }
  }, [supabase, userId]);

  // Init authentication & initial load
  useEffect(() => {
    async function init() {
      if (!supabase) return;
      let user = null;
      try {
        const { data } = await supabase.auth.getUser();
        user = data?.user ?? null;
      } catch (err) {
        console.warn("Supabase auth check notice:", err);
      }

      const isGuest =
        typeof document !== "undefined" &&
        (document.cookie.includes("autogenesis_guest_session=true") ||
         localStorage.getItem("autogenesis_guest_session") === "true");

      if (!user && !isGuest) {
        router.replace("/login");
        return;
      }

      let activeUid: string;
      if (user) {
        activeUid = user.id;
        setUserId(user.id);
        setUserEmail(user.email ?? null);
        // Set Sentry user context (opaque ID only, no email)
        setSentryUser(user.id);
        // Identify user in PostHog (opaque ID only, no PII)
        identifyUser(user.id);
        try {
          const { data: profile } = await supabase
            .from("profiles")
            .select("display_name")
            .eq("id", user.id)
            .maybeSingle();
          if (profile) {
            setDisplayName(profile.display_name);
          }
        } catch {}
      } else {
        activeUid = "guest-dev-user";
        setUserId("guest-dev-user");
        setUserEmail("guest@autogenesis.local");
        setDisplayName("Guest Developer");
      }

      const promptParam = searchParams.get("prompt");
      if (promptParam) {
        setModalInitialValues({
          name: "New AI Project",
          framework: "React",
          prompt: promptParam,
          tags: ["AI"],
        });
        setIsNewModalOpen(true);
      }

      await loadWorkspaces(activeUid);
    }
    init();
  }, [supabase, router, loadWorkspaces, searchParams]);


  // Statistics Computations
  const stats = useMemo(() => {
    const active = allWorkspaces.filter((p) => !p.deleted_at && !p.is_archived);
    const starred = active.filter((p) => p.is_starred);
    const archived = allWorkspaces.filter((p) => p.is_archived && !p.deleted_at);
    return {
      activeCount: active.length,
      starredCount: starred.length,
      archivedCount: archived.length,
    };
  }, [allWorkspaces]);

  // Available tags collection
  const allTags = useMemo(() => {
    const tagsSet = new Set<string>();
    allWorkspaces.forEach((p) => {
      if (!p.deleted_at && p.tags) {
        p.tags.forEach((tag) => tagsSet.add(tag));
      }
    });
    return Array.from(tagsSet);
  }, [allWorkspaces]);

  // Client-side filtering & sorting processor
  const filteredWorkspaces = useMemo(() => {
    // 1. Filter by view mode (active, archived, trash)
    let list = allWorkspaces.filter((p) => {
      if (viewMode === "trash") {
        return !!p.deleted_at;
      }
      if (viewMode === "archived") {
        return !p.deleted_at && p.is_archived;
      }
      return !p.deleted_at && !p.is_archived;
    });

    // 2. Filter by Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.prompt && p.prompt.toLowerCase().includes(q)) ||
          (p.description && p.description.toLowerCase().includes(q))
      );
    }

    // 3. Filter by Framework
    if (frameworkFilter !== "all") {
      list = list.filter((p) => p.framework === frameworkFilter);
    }

    // 4. Filter by Tag
    if (selectedTag) {
      list = list.filter((p) => p.tags && p.tags.includes(selectedTag));
    }

    // 5. Apply Sorting
    return [...list].sort((a, b) => {
      if (sortBy === "updated") {
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      }
      if (sortBy === "name") {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === "starred") {
        if (a.is_starred && !b.is_starred) return -1;
        if (!a.is_starred && b.is_starred) return 1;
      }
      // default: last_opened_at desc
      const aTime = a.last_opened_at ? new Date(a.last_opened_at).getTime() : 0;
      const bTime = b.last_opened_at ? new Date(b.last_opened_at).getTime() : 0;
      return bTime - aTime;
    });
  }, [allWorkspaces, viewMode, searchQuery, frameworkFilter, selectedTag, sortBy]);

  // Pagination configuration
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 6;

  // Reset pagination on filter changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setCurrentPage(1);
    }, 0);
    return () => clearTimeout(timer);
  }, [searchQuery, frameworkFilter, selectedTag, sortBy, viewMode]);

  const visibleWorkspaces = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return filteredWorkspaces.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredWorkspaces, currentPage]);

  // Logout handler
  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch {}
    // Track logout and clear analytics identity before redirecting
    trackLogout();
    clearSentryUser();
    document.cookie = "autogenesis_guest_session=; path=/; max-age=0";
    try {
      localStorage.removeItem("autogenesis_guest_session");
    } catch {}
    window.location.href = "/login";
  };

  // Create Project handler
  const handleCreateProject = async (
    name: string,
    framework: string,
    prompt: string,
    tags: string[]
  ) => {
    if (!userId) return;
    setCreating(true);
    try {
      let proj: Project;
      if (userId === "guest-dev-user") {
        proj = {
          id: "local-" + Date.now().toString(36),
          user_id: "guest-dev-user",
          name,
          framework,
          prompt,
          description: prompt,
          status: "planning",
          is_starred: false,
          is_archived: false,
          deployed_url: null,
          last_generated_at: new Date().toISOString(),
          last_opened_at: new Date().toISOString(),
          tags,
          template_id: null,
          deleted_at: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        const list = getLocalProjects(userId);
        saveLocalProjects([proj, ...list], userId);
      } else {
        try {
          proj = await createProject(supabase, userId, {
            name,
            framework,
            prompt,
            tags,
          });
        } catch (dbErr: any) {
          const errMsg = parseError(dbErr).toLowerCase();
          if (errMsg.includes("fetch") || errMsg.includes("network") || errMsg.includes("load failed")) {
            proj = {
              id: "local-" + Date.now().toString(36),
              user_id: userId,
              name,
              framework,
              prompt,
              description: prompt,
              status: "planning",
              is_starred: false,
              is_archived: false,
              deployed_url: null,
              last_generated_at: new Date().toISOString(),
              last_opened_at: new Date().toISOString(),
              tags,
              template_id: null,
              deleted_at: null,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            };
            const list = getLocalProjects(userId);
            saveLocalProjects([proj, ...list], userId);
          } else {
            throw dbErr;
          }
        }
      }
      setAllWorkspaces((prev) => [proj, ...prev]);
      setIsNewModalOpen(false);
      setModalInitialValues(undefined);
      // Track project creation (after successful create)
      trackProjectCreated({
        project_id: proj.id,
        framework: proj.framework,
        has_template: !!proj.template_id,
        tag_count: proj.tags?.length ?? 0,
      });
      router.push(`/workspace/${proj.id}`);
    } catch (err: any) {
      console.error("Workspace creation failed:", err);
      const errorMsg = parseError(err);
      captureAppError(err, { operation: "createProject", extra: { framework } });
      showToast(errorMsg);
    } finally {
      setCreating(false);
    }
  };

  // Project item options CRUD actions
  const handleStarToggle = async (id: string, starred: boolean) => {
    try {
      await starProject(supabase, id, starred);
      setAllWorkspaces((prev) =>
        prev.map((p) => (p.id === id ? { ...p, is_starred: starred } : p))
      );
      showToast(starred ? "Workspace pinned." : "Workspace unpinned.");
    } catch {
      showToast("Operation failed.");
    }
  };

  const handleArchiveToggle = async (id: string, archived: boolean) => {
    try {
      await archiveProject(supabase, id, archived);
      setAllWorkspaces((prev) =>
        prev.map((p) => (p.id === id ? { ...p, is_archived: archived } : p))
      );
      showToast(archived ? "Workspace archived." : "Workspace restored.");
    } catch {
      showToast("Operation failed.");
    }
  };

  const handleSoftDeleteToggle = async (id: string, isDeleted: boolean) => {
    try {
      if (isDeleted) {
        await softDeleteProject(supabase, id);
        setAllWorkspaces((prev) =>
          prev.map((p) => (p.id === id ? { ...p, deleted_at: new Date().toISOString() } : p))
        );
        showToast("Moved to Trash.");
      } else {
        await restoreProject(supabase, id);
        setAllWorkspaces((prev) =>
          prev.map((p) => (p.id === id ? { ...p, deleted_at: null } : p))
        );
        showToast("Workspace restored.");
      }
    } catch {
      showToast("Operation failed.");
    }
  };

  const handleHardDelete = async (id: string) => {
    if (!window.confirm("Permanently delete this workspace? This cannot be undone.")) return;
    try {
      await deleteProject(supabase, id);
      setAllWorkspaces((prev) => prev.filter((p) => p.id !== id));
      saveLocalProjects(getLocalProjects(userId).filter((p) => p.id !== id), userId);
      showToast("Workspace permanently deleted.");
    } catch {
      showToast("Delete failed.");
    }
  };

  const handleDuplicate = async (id: string) => {
    if (!userId) return;
    showToast("Duplicating workspace...");
    try {
      const dup = await duplicateProject(supabase, userId, id);
      setAllWorkspaces((prev) => [dup, ...prev]);
      showToast("Duplication successful.");
    } catch {
      showToast("Duplication failed.");
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    const trimmed = editingProject.name.trim();
    if (!trimmed) return;

    try {
      await renameProject(supabase, editingProject.id, trimmed);
      setAllWorkspaces((prev) =>
        prev.map((p) => (p.id === editingProject.id ? { ...p, name: trimmed } : p))
      );
      setEditingProject(null);
      showToast("Workspace renamed.");
    } catch {
      showToast("Rename failed.");
    }
  };

  const handleTagsUpdate = async (id: string, tags: string[]) => {
    try {
      await updateProjectTags(supabase, id, tags);
      setAllWorkspaces((prev) => prev.map((p) => (p.id === id ? { ...p, tags } : p)));
    } catch {
      showToast("Updating tags failed.");
    }
  };

  // Open Template shortcut
  const handleSelectTemplate = (
    templateId: string,
    name: string,
    framework: string,
    prompt: string
  ) => {
    setModalInitialValues({
      name,
      framework,
      prompt,
      tags: ["template", templateId],
    });
    setIsNewModalOpen(true);
  };

  // Open Workspace Action
  const handleOpenWorkspace = async (id: string) => {
    try {
      await touchProject(supabase, id);
    } catch {
      // Ignored non-critical tracking fail
    }
    router.push(`/workspace/${id}`);
  };

  // ZIP Import handling
  const handleZipImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !userId) return;

    setImporting(true);
    showToast("Parsing project files from ZIP...");
    try {
      const zip = await JSZip.loadAsync(file);
      const filePromises: Array<Promise<{ path: string; content: string }>> = [];

      zip.forEach((relativePath, zipEntry) => {
        if (zipEntry.dir) return;

        const name = zipEntry.name;
        // Skip system/git/ide directories and metadata files
        if (
          name.includes("__MACOSX") ||
          name.includes(".DS_Store") ||
          name.includes(".git/") ||
          name.includes(".github/") ||
          name.includes(".vscode/") ||
          name.includes(".idea/") ||
          name.endsWith("Thumbs.db")
        ) {
          return;
        }

        // Skip common large binaries or image files
        const ext = name.split(".").pop()?.toLowerCase();
        const binaryExtensions = [
          "png", "jpg", "jpeg", "gif", "ico", "pdf", "zip", 
          "tar", "gz", "exe", "dll", "so", "dylib", "woff", 
          "woff2", "ttf", "eot", "mp4", "mp3", "wav"
        ];
        if (ext && binaryExtensions.includes(ext)) {
          return;
        }

        filePromises.push(
          zipEntry.async("string").then((content) => ({
            path: relativePath.replace(/\\/g, "/"),
            content,
          }))
        );
      });

      const extractedFiles = await Promise.all(filePromises);
      if (extractedFiles.length === 0) {
        throw new Error("No files in ZIP archive.");
      }

      // Detect if there is a common root folder prefix
      const paths = extractedFiles.map((f) => f.path);
      let commonPrefix = "";
      if (paths.length > 0) {
        const firstParts = paths[0].split("/");
        if (firstParts.length > 1) {
          const candidate = firstParts[0] + "/";
          if (paths.every((p) => p.startsWith(candidate))) {
            commonPrefix = candidate;
          }
        }
      }

      // Trim the common prefix
      const cleanedFiles = extractedFiles.map((f) => ({
        path: commonPrefix ? f.path.substring(commonPrefix.length) : f.path,
        content: f.content,
      }));

      const baseName = file.name.replace(/\.[^/.]+$/, "");
      const newProj = await createProject(supabase, userId, {
        name: baseName,
        framework: "React",
        prompt: `Imported ZIP: ${file.name}`,
        tags: ["imported", "zip"],
      });

      await batchUpsertFiles(supabase, newProj.id, cleanedFiles);

      setAllWorkspaces((prev) => [newProj, ...prev]);
      showToast("ZIP Import Successful.");
      router.push(`/workspace/${newProj.id}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "ZIP import failed.");
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="min-h-screen text-[#CBD5E1] flex flex-col font-sans select-none pb-12 bg-transparent">
      {/* Top Header bar */}
      <header className="h-14 border-b border-white/10 bg-[#0B1712] flex items-center justify-between px-6 shrink-0 z-35">
        <div className="flex items-center gap-3 text-xs">
          <span className="text-[#22C55E] font-black tracking-widest uppercase flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#22C55E] shadow-[0_0_8px_#22C55E]" />
            AutoGenesis AI
          </span>
          <span className="text-white/20">|</span>
          <span className="text-[#94A3B8]">Workspace Dashboard</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-[#142019] hover:bg-white/10 border border-white/10 text-[#CBD5E1] hover:text-white transition-all cursor-pointer flex items-center justify-center"
          >
            <span className="text-xs font-semibold">Settings</span>
          </button>
          <button
            onClick={handleLogout}
            className="px-3.5 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-semibold border border-red-500/20 transition-all cursor-pointer"
          >
            Log Out
          </button>
        </div>
      </header>

      {/* Primary Dashboard Content Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 flex flex-col gap-8">
        {/* User Stats Summary */}
        <DashboardHeader
          userEmail={userEmail}
          displayName={displayName}
          projectsCount={stats.activeCount}
          starredCount={stats.starredCount}
          archivedCount={stats.archivedCount}
          onSettingsOpen={() => setIsSettingsOpen(true)}
          onLogout={handleLogout}
        />

        {/* Quick Launch and Upload options */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div
            onClick={() => {
              setModalInitialValues(undefined);
              setIsNewModalOpen(true);
            }}
            className="p-5 rounded-2xl bg-gradient-to-br from-[#142019]/90 via-[#0B1712]/90 to-[#050F0A]/90 border border-[#0F5132]/50 hover:border-[#22C55E] transition-all cursor-pointer group flex items-center justify-between shadow-[0_8px_25px_rgba(15,81,50,0.2)] hover:shadow-[0_10px_35px_rgba(34,197,94,0.35)] duration-300"
          >
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white group-hover:bg-gradient-to-r group-hover:from-[#22C55E] group-hover:to-cyan-400 group-hover:bg-clip-text group-hover:text-transparent transition-all">
                New Workspace
              </h3>
              <p className="text-[10px] text-[#94A3B8]">Initialize project from prompt</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#0F5132] to-[#22C55E] p-[1.5px] shadow-[0_0_15px_rgba(34,197,94,0.3)]">
              <div className="w-full h-full rounded-[10px] bg-[#0B1712] flex items-center justify-center text-[#22C55E] group-hover:text-white transition-colors">
                <Plus className="w-4 h-4" />
              </div>
            </div>
          </div>

          <div
            onClick={() => fileInputRef.current?.click()}
            className={`p-5 rounded-2xl bg-gradient-to-br from-[#142019]/90 via-[#0B1712]/90 to-[#050F0A]/90 border border-[#0F5132]/50 hover:border-[#22C55E] transition-all cursor-pointer group flex items-center justify-between shadow-[0_8px_25px_rgba(15,81,50,0.2)] hover:shadow-[0_10px_35px_rgba(34,197,94,0.35)] duration-300 ${
              importing ? "pointer-events-none opacity-50" : ""
            }`}
          >
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white group-hover:bg-gradient-to-r group-hover:from-[#22C55E] group-hover:to-cyan-400 group-hover:bg-clip-text group-hover:text-transparent transition-all">
                Import ZIP folder
              </h3>
              <p className="text-[10px] text-[#94A3B8]">Import existing local app files</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#0F5132] to-cyan-500 p-[1.5px] shadow-[0_0_15px_rgba(6,182,212,0.3)]">
              <div className="w-full h-full rounded-[10px] bg-[#0B1712] flex items-center justify-center text-cyan-400 group-hover:text-white transition-colors">
                <Upload className="w-4 h-4" />
              </div>
            </div>
            <input
              type="file"
              accept=".zip"
              ref={fileInputRef}
              onChange={handleZipImport}
              className="hidden"
            />
          </div>

          <div className="p-5 rounded-2xl bg-gradient-to-br from-[#142019]/40 via-[#0B1712]/40 to-[#050F0A]/40 border border-white/5 flex items-center justify-between opacity-50 cursor-not-allowed">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white/60">Import Git Repository</h3>
              <p className="text-[10px] text-white/30">Clone project from Github</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/30">
              <FolderOpen className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Search, Filter, and Projects layout grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
          {/* Main Grid content list */}
          <div className="lg:col-span-3 space-y-6">
            <SearchFilterBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              frameworkFilter={frameworkFilter}
              onFrameworkChange={setFrameworkFilter}
              sortBy={sortBy}
              onSortChange={setSortBy}
              selectedTag={selectedTag}
              onTagSelect={setSelectedTag}
              allTags={allTags}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />

            {/* Workspaces List container */}
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-[#00C896]" />
                <p className="text-xs text-white/30">Loading workspaces from Supabase...</p>
              </div>
            ) : loadError ? (
              <div className="p-6 rounded-xl bg-red-500/10 border border-red-500/20 text-center text-red-400 text-xs">
                {loadError}
              </div>
            ) : filteredWorkspaces.length === 0 ? (
              <div className="p-12 rounded-2xl border border-dashed border-white/[0.08] text-center space-y-3">
                <p className="text-sm font-bold text-white/60">No workspaces found</p>
                <p className="text-xs text-white/30 max-w-sm mx-auto leading-relaxed">
                  {searchQuery
                    ? "Adjust your search filters or clear tags search queries to locate workspaces."
                    : "Create a new project workspace or select a template from the sidebar to launch."}
                </p>
                {!searchQuery && viewMode === "active" && (
                  <button
                    onClick={() => setIsNewModalOpen(true)}
                    className="px-4 py-2 rounded-xl bg-[#00c896]/10 hover:bg-[#00c896]/20 border border-[#00c896]/20 text-[#00c896] text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Create Workspace
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {visibleWorkspaces.map((project) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      onStarToggle={handleStarToggle}
                      onRename={setEditingProject}
                      onDuplicate={handleDuplicate}
                      onArchiveToggle={handleArchiveToggle}
                      onSoftDeleteToggle={handleSoftDeleteToggle}
                      onHardDelete={handleHardDelete}
                      onRestore={(id) => handleSoftDeleteToggle(id, false)}
                      onTagsUpdate={handleTagsUpdate}
                    />
                  ))}
                </div>

                {/* Pagination Controls */}
                {filteredWorkspaces.length > PAGE_SIZE && (
                  <div className="flex items-center justify-between border-t border-white/[0.06] pt-4 select-none">
                    <span className="text-xs text-white/35">
                      Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                      {Math.min(currentPage * PAGE_SIZE, filteredWorkspaces.length)} of{" "}
                      {filteredWorkspaces.length} workspaces
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                        className="px-3 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] text-white/50 hover:text-white disabled:opacity-40 disabled:hover:bg-white/[0.03] disabled:hover:text-white/50 text-xs font-semibold cursor-pointer transition-all"
                      >
                        Previous
                      </button>
                      <button
                        onClick={() =>
                          setCurrentPage((prev) =>
                            Math.min(prev + 1, Math.ceil(filteredWorkspaces.length / PAGE_SIZE))
                          )
                        }
                        disabled={currentPage >= Math.ceil(filteredWorkspaces.length / PAGE_SIZE)}
                        className="px-3 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] text-white/50 hover:text-white disabled:opacity-40 disabled:hover:bg-white/[0.03] disabled:hover:text-white/50 text-xs font-semibold cursor-pointer transition-all"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Sidebar templates / activity feed */}
          <div className="lg:col-span-1 border-t lg:border-t-0 lg:border-l border-white/[0.06] pt-8 lg:pt-0 lg:pl-8">
            <SidebarActivity
              buildHistory={buildHistory}
              onSelectTemplate={handleSelectTemplate}
              onOpenWorkspace={handleOpenWorkspace}
            />
          </div>
        </div>
      </main>

      {/* Creation Modal */}
      <NewProjectModal
        isOpen={isNewModalOpen}
        onClose={() => {
          setIsNewModalOpen(false);
          setModalInitialValues(undefined);
        }}
        onCreate={handleCreateProject}
        isCreating={creating}
        initialValues={modalInitialValues}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        userEmail={userEmail}
      />

      {/* Rename dialog inline modal */}
      {editingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setEditingProject(null)} />
          <div className="relative w-full max-w-sm rounded-2xl overflow-hidden bg-[#1e1e1f] border border-[#2d2d2d] p-6 space-y-4 shadow-2xl">
            <h2 className="text-white text-xs font-bold uppercase tracking-wider">
              Rename Workspace
            </h2>
            <form onSubmit={handleRenameSubmit} className="space-y-4">
              <input
                type="text"
                autoFocus
                value={editingProject.name}
                onChange={(e) =>
                  setEditingProject({ ...editingProject, name: e.target.value })
                }
                className="w-full text-xs px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#00C896]/45"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="px-3 py-1.5 text-xs text-white/40 hover:text-white cursor-pointer bg-transparent border-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!editingProject.name.trim()}
                  className="px-4 py-1.5 rounded-xl bg-[#00c896] hover:bg-[#00e0a7] text-black font-semibold text-xs cursor-pointer disabled:opacity-40"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Alert popup notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-[#1a1a1b] border border-white/[0.08] text-xs font-medium text-white/95 shadow-2xl animate-bounce">
          {toast}
        </div>
      )}
    </div>
  );
}
