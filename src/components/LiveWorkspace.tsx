"use client";

import { useEffect, useRef, useState, useCallback } from "react";

import { createClient } from "@/utils/supabase/client";
import { listFiles, batchUpsertFiles, upsertFile, deleteFile } from "@/lib/files";
import { listChats, addChat } from "@/lib/chats";
import { generateProject, chatWithAI } from "@/lib/generation";
import { updateProjectStatus, setDeployedUrl } from "@/lib/projects";
import type { Project } from "@/types/project";
import type { ProjectFile, UnsavedFile } from "@/types/file";
import type { ChatMessage } from "@/types/chat";

import TopBar from "./workspace/TopBar";
import FileExplorer from "./workspace/FileExplorer";
import CodeEditor from "./workspace/CodeEditor";
import ActivityPanel from "./workspace/ActivityPanel";
import TerminalPanel from "./workspace/TerminalPanel";
import AIChat, { Attachment } from "./workspace/AIChat";
import DeployModal from "./workspace/DeployModal";

// Icons for Activity Bar
import {
  Files, Search, GitBranch, Play, Grid,
  Settings, ChevronRight,
  Bot, Loader2
} from "lucide-react";

import JSZip from "jszip";
import { saveAs } from "file-saver";

interface TerminalLog {
  time: string;
  msg: string;
  type: "info" | "reasoning" | "success" | "error";
}

export default function LiveWorkspace({ project: initialProject }: { project: Project }) {
  const supabase = createClient();

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 0);
    return () => clearTimeout(timer);
  }, []);

  const [project, setProject] = useState<Project>(initialProject);
  const [prompt, setPrompt] = useState(project.prompt ?? "");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isChatSending, setIsChatSending] = useState(false);

  // Files state
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [openFilePaths, setOpenFilePaths] = useState<string[]>([]);
  const [activeFilePath, setActiveFilePath] = useState<string | null>(null);

  // Chats state
  const [chats, setChats] = useState<ChatMessage[]>([]);

  // Logs / Terminal state
  const [logs, setLogs] = useState<TerminalLog[]>([]);
  const [terminalTab, setTerminalTab] = useState<string>("terminal");

  // Modal state
  const [isDeployOpen, setIsDeployOpen] = useState(false);

  // ── Layout Panels state (Resizable) ──
  const [activeActivity, setActiveActivity] = useState<"explorer" | "search" | "git" | "debug" | "extensions" | "copilot">("explorer");
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [explorerWidth, setExplorerWidth] = useState(250);
  const [rightPanelWidth, setRightPanelWidth] = useState(420);
  const [terminalHeight, setTerminalHeight] = useState(220);
  const [previewHeight, setPreviewHeight] = useState(380);

  // Resize Drag Tracking refs
  const resizeRef = useRef<{
    type: "explorer" | "terminal" | "rightPanel" | "preview" | null;
    startX: number;
    startY: number;
    startWidth: number;
    startHeight: number;
  }>({ type: null, startX: 0, startY: 0, startWidth: 0, startHeight: 0 });

  function resize(e: MouseEvent) {
    const data = resizeRef.current;
    if (!data.type) return;

    if (data.type === "explorer") {
      const delta = e.clientX - data.startX;
      setExplorerWidth(Math.max(160, Math.min(500, data.startWidth + delta)));
    } else if (data.type === "rightPanel") {
      const delta = data.startX - e.clientX; // dragging left increases right panel size
      setRightPanelWidth(Math.max(260, Math.min(700, data.startWidth + delta)));
    } else if (data.type === "terminal") {
      const delta = data.startY - e.clientY; // dragging up increases terminal height
      setTerminalHeight(Math.max(100, Math.min(550, data.startHeight + delta)));
    } else if (data.type === "preview") {
      const delta = e.clientY - data.startY; // dragging down increases preview height
      setPreviewHeight(Math.max(150, Math.min(650, data.startHeight + delta)));
    }
  }

  function stopResize() {
    resizeRef.current.type = null;
    document.removeEventListener("mousemove", resize);
    document.removeEventListener("mouseup", stopResize);
  }

  const startResize = (e: React.MouseEvent, type: "explorer" | "terminal" | "rightPanel" | "preview") => {
    e.preventDefault();
    resizeRef.current = {
      type,
      startX: e.clientX,
      startY: e.clientY,
      startWidth: type === "explorer" ? explorerWidth : rightPanelWidth,
      startHeight: type === "terminal" ? terminalHeight : previewHeight,
    };
    document.addEventListener("mousemove", resize);
    document.addEventListener("mouseup", stopResize);
  };

  // Load project files & chats
  useEffect(() => {
    async function loadData() {
      try {
        const fileList = await listFiles(supabase, project.id);
        setFiles(fileList);

        if (fileList.length > 0) {
          // Open default entry files if present
          const entryFile = fileList.find(
            (f) =>
              f.path === "src/app/page.tsx" ||
              f.path === "src/App.tsx" ||
              f.path === "App.tsx" ||
              f.path === "index.html"
          );
          const defaultFile = entryFile || fileList[0];
          setOpenFilePaths([defaultFile.path]);
          setActiveFilePath(defaultFile.path);
        }

        const chatList = await listChats(supabase, project.id);
        setChats(chatList);
      } catch (err) {
        console.error("Error loading project data:", err);
      }
    }
    loadData();
  }, [supabase, project.id]);

  // Log outputs helper
  const addLog = useCallback((msg: string, type: TerminalLog["type"] = "info") => {
    const time = new Date().toLocaleTimeString().split(" ")[0];
    setLogs((prev) => [...prev, { time, msg, type }]);
  }, []);

  // Set default initial logs
  useEffect(() => {
    const timer = setTimeout(() => {
      addLog("AutoGenesis workspace compiler initialized.", "info");
      addLog("Local development server successfully configured.", "success");
    }, 0);
    return () => clearTimeout(timer);
  }, [addLog]);

  // Project generation trigger
  async function handleGenerate() {
    const trimmed = prompt.trim();
    if (!trimmed) return;

    setIsGenerating(true);
    setTerminalTab("terminal");
    addLog(`Initiating generation pipeline for prompt: "${trimmed}"`, "info");
    addLog(`Targeting selected framework: ${project.framework}`, "reasoning");

    try {
      await updateProjectStatus(supabase, project.id, "generating");
      setProject((prev) => ({ ...prev, status: "generating" }));

      let generatedFiles: UnsavedFile[] = [];
      let steps: string[] = [];

      for await (const event of generateProject(trimmed, project.framework)) {
        if (event.type === "status") {
          addLog(event.message || "", event.stage === "planning" ? "reasoning" : "info");
        } else if (event.type === "complete") {
          generatedFiles = event.files || [];
          steps = event.steps || [];
          addLog(`Compiled plan steps: ${steps.join(", ")}`, "success");
        } else if (event.type === "error") {
          throw new Error(event.message || "Generation failed");
        }
      }

      if (generatedFiles.length > 0) {
        addLog(`Synchronizing ${generatedFiles.length} generated files in workspace...`, "info");
        const saved = await batchUpsertFiles(supabase, project.id, generatedFiles);
        setFiles(saved);

        // Find primary entry file to focus on
        const entry = saved.find(
          (f) =>
            f.path === "src/app/page.tsx" ||
            f.path === "src/App.tsx" ||
            f.path === "App.tsx" ||
            f.path === "index.html"
        ) || saved[0];
        
        setOpenFilePaths([entry.path]);
        setActiveFilePath(entry.path);

        await updateProjectStatus(supabase, project.id, "completed");
        setProject((prev) => ({ ...prev, status: "completed" }));
        addLog("Workspace updated successfully. App live in preview window.", "success");
      }
    } catch (err: unknown) {
      console.error(err);
      addLog(`Error: ${err instanceof Error ? err.message : "Generation failed"}`, "error");
      await updateProjectStatus(supabase, project.id, "failed");
      setProject((prev) => ({ ...prev, status: "failed" }));
    } finally {
      setIsGenerating(false);
    }
  }

  // Handle follow-up AI edit requests
  async function handleSendChatMessage(content: string, attachments: Attachment[]) {
    if ((!content.trim() && attachments.length === 0) || isChatSending) return;
    setIsChatSending(true);

    try {
      // 1. Compile text file contents into the user's prompt text
      let promptContent = content;
      const textFiles = attachments.filter(a => a.type === "file");
      const images = attachments.filter(a => a.type === "image");

      if (textFiles.length > 0) {
        promptContent += "\n\n[Context Files Attached by User]:";
        textFiles.forEach(file => {
          promptContent += `\n\n### File: ${file.name}\n\`\`\`\n${file.content}\n\`\`\``;
        });
      }

      // Add user message to local/DB logs
      const displayContent = content + (attachments.length > 0 ? ` (Attached ${attachments.length} files)` : "");
      const userMsg = await addChat(supabase, project.id, "user", displayContent);
      setChats((prev) => [...prev, userMsg]);
      addLog(`AI Copilot instruction received.`, "info");
      addLog("Analyzing workspace diffs...", "reasoning");

      // 2. Format last message for OpenRouter. Support multi-modal array if images are attached
      let userPayloadContent: string | { type: string; text?: string; image_url?: { url: string } }[] = promptContent;
      if (images.length > 0) {
        userPayloadContent = [
          { type: "text", text: promptContent },
          ...images.map(img => ({
            type: "image_url",
            image_url: { url: img.content } // Base64 data URL (e.g. data:image/jpeg;base64,...)
          }))
        ];
      }

      const contextMessages: { role: string; content: unknown }[] = [
        ...chats.map((c) => ({ role: c.role, content: c.content })),
        { role: "user", content: userPayloadContent },
      ];

      const currentFiles = files.map((f) => ({ path: f.path, content: f.content }));
      const response = await chatWithAI(contextMessages, currentFiles);

      const assistantMsg = await addChat(supabase, project.id, "assistant", response.message);
      setChats((prev) => [...prev, assistantMsg]);

      // Apply modifications returned in files payload
      if (response.files && response.files.length > 0) {
        addLog(`Applying patches to ${response.files.length} files...`, "info");
        const updated = await batchUpsertFiles(supabase, project.id, response.files);

        // Merge updated file states
        setFiles((prev) => {
          const map = new Map(prev.map((f) => [f.path, f]));
          updated.forEach((f) => map.set(f.path, f));
          return Array.from(map.values());
        });

        // Set focus to the first modified tab
        if (updated.length > 0) {
          const firstPath = updated[0].path;
          if (!openFilePaths.includes(firstPath)) {
            setOpenFilePaths((prev) => [...prev, firstPath]);
          }
          setActiveFilePath(firstPath);
        }
        addLog("Workspace patches merged successfully.", "success");
      }
    } catch (err: unknown) {
      console.error(err);
      addLog(`Chat execution failed: ${err instanceof Error ? err.message : String(err)}`, "error");
    } finally {
      setIsChatSending(false);
    }
  }

  // Explorer operations handlers
  async function handleFileSelect(path: string) {
    if (!openFilePaths.includes(path)) {
      setOpenFilePaths((prev) => [...prev, path]);
    }
    setActiveFilePath(path);
  }

  async function handleTabClose(path: string) {
    const nextOpen = openFilePaths.filter((p) => p !== path);
    setOpenFilePaths(nextOpen);
    if (activeFilePath === path) {
      setActiveFilePath(nextOpen.length > 0 ? nextOpen[nextOpen.length - 1] : null);
    }
  }

  async function handleFileCreate(path: string) {
    try {
      const normalized = path.trim().replace(/^\/+/, "");
      if (files.some((f) => f.path === normalized)) {
        addLog(`File ${normalized} already exists.`, "error");
        return;
      }
      const newFile = await upsertFile(supabase, project.id, normalized, "", "");
      setFiles((prev) => [...prev, newFile]);
      handleFileSelect(newFile.path);
      addLog(`Created file: ${normalized}`, "success");
    } catch (err: unknown) {
      addLog(`Failed to create file: ${err instanceof Error ? err.message : String(err)}`, "error");
    }
  }

  async function handleFileDelete(fileId: string) {
    const targetFile = files.find((f) => f.id === fileId);
    if (!targetFile) return;

    try {
      await deleteFile(supabase, fileId);
      setFiles((prev) => prev.filter((f) => f.id !== fileId));
      handleTabClose(targetFile.path);
      addLog(`Deleted file: ${targetFile.path}`, "info");
    } catch (err: unknown) {
      addLog(`Failed to delete: ${err instanceof Error ? err.message : String(err)}`, "error");
    }
  }

  async function handleContentChange(path: string, newContent: string) {
    setFiles((prev) =>
      prev.map((f) => (f.path === path ? { ...f, content: newContent } : f))
    );

    try {
      await upsertFile(supabase, project.id, path, newContent);
    } catch (err: unknown) {
      console.error("Workspace save failed:", err instanceof Error ? err.message : String(err));
    }
  }

  // Project ZIP download
  async function handleDownloadZip() {
    addLog("Compressing project workspace files...", "info");
    const zip = new JSZip();

    files.forEach((file) => {
      zip.file(file.path, file.content);
    });

    try {
      const content = await zip.generateAsync({ type: "blob" });
      saveAs(content, `${project.name.toLowerCase().replace(/\s+/g, "-")}.zip`);
      addLog("Project ZIP generated successfully.", "success");
    } catch (err: unknown) {
      addLog(`ZIP packaging failed: ${err instanceof Error ? err.message : String(err)}`, "error");
    }
  }

  // Simulated project deploy
  async function handleDeploySubmit(provider: string): Promise<string> {
    const fakeUrl = `https://${project.name.toLowerCase().replace(/\s+/g, "-")}.${provider}.app`;
    addLog(`Configuring pipeline routes on ${provider}...`, "info");
    await new Promise((resolve) => setTimeout(resolve, 2500));

    await setDeployedUrl(supabase, project.id, fakeUrl);
    setProject((prev) => ({ ...prev, deployed_url: fakeUrl }));
    addLog(`Workspace deployed successfully. Live URL: ${fakeUrl}`, "success");
    return fakeUrl;
  }

  const editorOpenFiles = files
    .filter((f) => openFilePaths.includes(f.path))
    .map((f) => ({
      path: f.path,
      content: f.content,
      language: f.language || "plaintext",
    }));

  if (!mounted) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#1e1e1e] text-white">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#00c896]" />
          <span className="text-xs text-white/40">Loading workspace files...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col select-none text-white overflow-hidden" style={{ backgroundColor: "#1e1e1e" }}>
      {/* VS Code styled top header panel */}
      <TopBar
        project={project}
        prompt={prompt}
        onPromptChange={setPrompt}
        onGenerate={handleGenerate}
        onDownloadZip={handleDownloadZip}
        onDeploy={() => setIsDeployOpen(true)}
        isGenerating={isGenerating}
        hasFiles={files.length > 0}
      />

      {/* VS Code Workspace Frame */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Activity Bar (Far Left, 48px width) */}
        <div className="w-12 bg-[#181818] border-r border-[#2d2d2d] flex flex-col justify-between items-center py-2 shrink-0">
          <div className="space-y-4">
            <button
              onClick={() => {
                if (activeActivity === "explorer") setIsSidebarOpen(!isSidebarOpen);
                else {
                  setActiveActivity("explorer");
                  setIsSidebarOpen(true);
                }
              }}
              className={`p-2 rounded-lg cursor-pointer transition-colors block ${
                activeActivity === "explorer" && isSidebarOpen ? "text-[#00c896]" : "text-white/40 hover:text-white"
              }`}
              title="Explorer"
            >
              <Files className="w-5 h-5" />
            </button>
            <button
              onClick={() => {
                setActiveActivity("search");
                setIsSidebarOpen(true);
              }}
              className={`p-2 rounded-lg cursor-pointer transition-colors block ${
                activeActivity === "search" && isSidebarOpen ? "text-[#00c896]" : "text-white/40 hover:text-white"
              }`}
              title="Search"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              onClick={() => {
                setActiveActivity("git");
                setIsSidebarOpen(true);
              }}
              className={`p-2 rounded-lg cursor-pointer transition-colors block ${
                activeActivity === "git" && isSidebarOpen ? "text-[#00c896]" : "text-white/40 hover:text-white"
              }`}
              title="Source Control"
            >
              <GitBranch className="w-5 h-5" />
            </button>
            <button
              onClick={() => {
                setActiveActivity("debug");
                setIsSidebarOpen(true);
              }}
              className={`p-2 rounded-lg cursor-pointer transition-colors block ${
                activeActivity === "debug" && isSidebarOpen ? "text-[#00c896]" : "text-white/40 hover:text-white"
              }`}
              title="Run & Debug"
            >
              <Play className="w-5 h-5" />
            </button>
            <button
              onClick={() => {
                setActiveActivity("extensions");
                setIsSidebarOpen(true);
              }}
              className={`p-2 rounded-lg cursor-pointer transition-colors block ${
                activeActivity === "extensions" && isSidebarOpen ? "text-[#00c896]" : "text-white/40 hover:text-white"
              }`}
              title="Extensions"
            >
              <Grid className="w-5 h-5" />
            </button>
          </div>
          <div className="space-y-4">
            <button
              onClick={() => {
                setActiveActivity("copilot");
                setIsSidebarOpen(true);
              }}
              className={`p-2 rounded-lg cursor-pointer transition-colors block ${
                activeActivity === "copilot" && isSidebarOpen ? "text-[#00c896]" : "text-white/40 hover:text-white"
              }`}
              title="AI Companion"
            >
              <Bot className="w-5 h-5" />
            </button>
            <div className="p-2 text-white/35 hover:text-white cursor-pointer transition-colors">
              <Settings className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Sidebar Panel (File Explorer / Outline mockup) */}
        {isSidebarOpen && (
          <div
            className="border-r border-[#2d2d2d] bg-[#252526] flex flex-col shrink-0 overflow-hidden"
            style={{ width: explorerWidth }}
          >
            {/* Sidebar Title */}
            <div className="h-9 px-3 border-b border-white/5 flex items-center justify-between shrink-0 bg-[#252526]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/40">
                {activeActivity === "explorer" && "Explorer"}
                {activeActivity === "search" && "Search"}
                {activeActivity === "git" && "Source Control"}
                {activeActivity === "debug" && "Run & Debug"}
                {activeActivity === "extensions" && "Extensions"}
                {activeActivity === "copilot" && "AutoGenesis Companion"}
              </span>
            </div>

            {/* Sidebar Panel Content switcher */}
            <div className="flex-1 flex flex-col overflow-y-auto">
              {activeActivity === "explorer" && (
                <div className="flex-1 flex flex-col">
                  {/* Outline panel mock */}
                  <div className="flex-1 flex flex-col">
                    <FileExplorer
                      files={files}
                      activeFilePath={activeFilePath}
                      onFileSelect={handleFileSelect}
                      onFileDelete={handleFileDelete}
                      onFileCreate={handleFileCreate}
                    />
                  </div>
                  
                  {/* Collapsible Outline mock */}
                  <div className="border-t border-white/5 shrink-0 bg-[#252526]">
                    <div className="px-3 py-1.5 flex items-center gap-1.5 cursor-pointer text-xs font-bold text-white/40 hover:text-white/60">
                      <ChevronRight className="w-3.5 h-3.5" /> OUTLINE
                    </div>
                  </div>

                  {/* Collapsible Timeline mock */}
                  <div className="border-t border-white/5 shrink-0 bg-[#252526]">
                    <div className="px-3 py-1.5 flex items-center gap-1.5 cursor-pointer text-xs font-bold text-white/40 hover:text-white/60">
                      <ChevronRight className="w-3.5 h-3.5" /> TIMELINE
                    </div>
                  </div>
                </div>
              )}
              {activeActivity !== "explorer" && (
                <div className="p-4 text-xs text-white/30 text-center">
                  This panel content is currently integrated with the workspace.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Resizable drag handle (Vertical splitter) */}
        {isSidebarOpen && (
          <div
            onMouseDown={(e) => startResize(e, "explorer")}
            className="w-1 hover:w-1 bg-[#2d2d2d] hover:bg-[#00c896]/30 cursor-col-resize shrink-0 transition-colors z-20"
          />
        )}

        {/* Main Editor & Terminal Block */}
        <div className="flex-1 flex flex-col min-w-0">
          
          {/* Top: Tabs and Monaco Editor */}
          <div className="flex-1 min-h-0 flex flex-col bg-[#1e1e1e]">
            <CodeEditor
              openFiles={editorOpenFiles}
              activeFilePath={activeFilePath}
              onTabSelect={handleFileSelect}
              onTabClose={handleTabClose}
              onContentChange={handleContentChange}
              readOnly={isGenerating}
            />
          </div>

          {/* Resizable horizontal splitter (Horizontal) */}
          <div
            onMouseDown={(e) => startResize(e, "terminal")}
            className="h-1 hover:h-1 bg-[#2d2d2d] hover:bg-[#00c896]/30 cursor-row-resize shrink-0 transition-colors z-20"
          />

          {/* Bottom: Terminal Panel */}
          <div className="shrink-0 bg-[#1e1e1e]" style={{ height: terminalHeight }}>
            <TerminalPanel
              logs={logs}
              activeTab={terminalTab}
              setActiveTab={setTerminalTab}
            />
          </div>
        </div>

        {/* Resizable drag handle (Vertical splitter) */}
        <div
          onMouseDown={(e) => startResize(e, "rightPanel")}
          className="w-1 hover:w-1 bg-[#2d2d2d] hover:bg-[#00c896]/30 cursor-col-resize shrink-0 transition-colors z-20"
        />

        {/* Right Section: Live Preview & Chat Companion */}
        <div className="shrink-0 bg-[#252526] flex flex-col overflow-hidden" style={{ width: rightPanelWidth }}>
          
          {/* Top Right: Live Preview Panel */}
          {/* Top Right: Activity & Execution Panel */}
          <div className="shrink-0 bg-[#252526]" style={{ height: previewHeight }}>
            <ActivityPanel
              files={files}
              isGenerating={isGenerating}
              logs={logs}
              projectStatus={project.status}
              projectName={project.name}
              framework={project.framework}
            />
          </div>

          {/* Resizable horizontal splitter (Horizontal) */}
          <div
            onMouseDown={(e) => startResize(e, "preview")}
            className="h-1 hover:h-1 bg-[#2d2d2d] hover:bg-[#00c896]/30 cursor-row-resize shrink-0 transition-colors z-20"
          />

          {/* Bottom Right: AI Companion Chat */}
          <div className="flex-1 min-h-0">
            <AIChat
              messages={chats}
              onSendMessage={handleSendChatMessage}
              isSending={isChatSending}
            />
          </div>
        </div>

      </div>

      {/* Deploy Modal window */}
      <DeployModal
        isOpen={isDeployOpen}
        onClose={() => setIsDeployOpen(false)}
        onDeploy={handleDeploySubmit}
        deployedUrl={project.deployed_url}
      />
    </div>
  );
}
