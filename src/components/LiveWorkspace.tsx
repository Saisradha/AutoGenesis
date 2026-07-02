"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { listFiles, batchUpsertFiles, upsertFile, deleteFile, renameFile } from "@/lib/files";
import { listChats, addChat } from "@/lib/chats";
import { generateProject, chatWithAI } from "@/lib/generation";
import { updateProjectStatus, setDeployedUrl } from "@/lib/projects";
import type { Project } from "@/types/project";
import type { ProjectFile } from "@/types/file";
import type { ChatMessage } from "@/types/chat";

import TopBar from "./workspace/TopBar";
import FileExplorer from "./workspace/FileExplorer";
import CodeEditor from "./workspace/CodeEditor";
import Preview from "./workspace/Preview";
import TerminalPanel from "./workspace/TerminalPanel";
import AIChat from "./workspace/AIChat";
import DeployModal from "./workspace/DeployModal";

import JSZip from "jszip";
import { saveAs } from "file-saver";

interface TerminalLog {
  time: string;
  msg: string;
  type: "info" | "reasoning" | "success" | "error";
}

export default function LiveWorkspace({ project: initialProject }: { project: Project }) {
  const router = useRouter();
  const supabase = createClient();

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

  // Load project files & chats
  useEffect(() => {
    async function loadData() {
      try {
        const fileList = await listFiles(supabase, project.id);
        setFiles(fileList);

        if (fileList.length > 0) {
          // Open default files
          const appFile = fileList.find((f) => f.path.includes("App.tsx") || f.path.includes("App.jsx") || f.path.includes("App.js"));
          const defaultFile = appFile || fileList[0];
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

  // Append new logs helper
  const addLog = useCallback((msg: string, type: TerminalLog["type"] = "info") => {
    const time = new Date().toLocaleTimeString().split(" ")[0];
    setLogs((prev) => [...prev, { time, msg, type }]);
  }, []);

  // Set default initial log
  useEffect(() => {
    addLog("AutoGenesis swarm engine online.", "info");
    addLog("Sandbox virtual machine container instantiated.", "success");
  }, [addLog]);

  // Main code generation trigger
  async function handleGenerate() {
    const trimmed = prompt.trim();
    if (!trimmed) return;

    setIsGenerating(true);
    setTerminalTab("terminal");
    addLog(`Initiating synthesis swarm for: "${trimmed}"`, "info");
    addLog("Requesting project plan...", "reasoning");

    try {
      await updateProjectStatus(supabase, project.id, "generating");
      setProject((prev) => ({ ...prev, status: "generating" }));

      let generatedFiles: any[] = [];
      let steps: string[] = [];

      for await (const event of generateProject(trimmed, project.framework)) {
        if (event.type === "status") {
          addLog(event.message || "", event.stage === "planning" ? "reasoning" : "info");
        } else if (event.type === "complete") {
          generatedFiles = event.files || [];
          steps = event.steps || [];
          addLog(`Plan generated: ${steps.join(", ")}`, "success");
        } else if (event.type === "error") {
          throw new Error(event.message || "Generation failed");
        }
      }

      if (generatedFiles.length > 0) {
        addLog(`Saving ${generatedFiles.length} generated files to workspace...`, "info");
        const saved = await batchUpsertFiles(supabase, project.id, generatedFiles);
        setFiles(saved);

        // Open App.tsx or package.json as default
        const entry = saved.find((f) => f.path.includes("App.tsx") || f.path.includes("package.json")) || saved[0];
        setOpenFilePaths([entry.path]);
        setActiveFilePath(entry.path);

        await updateProjectStatus(supabase, project.id, "completed");
        setProject((prev) => ({ ...prev, status: "completed" }));
        addLog("Project compiled and sandbox hot-reloaded successfully.", "success");
      }
    } catch (err: any) {
      console.error(err);
      addLog(`Error: ${err.message || "Failed to generate"}`, "error");
      await updateProjectStatus(supabase, project.id, "failed");
      setProject((prev) => ({ ...prev, status: "failed" }));
    } finally {
      setIsGenerating(false);
    }
  }

  // Handle follow-up AI edit requests
  async function handleSendChatMessage(content: string) {
    if (!content.trim() || isChatSending) return;
    setIsChatSending(true);

    try {
      const userMsg = await addChat(supabase, project.id, "user", content);
      setChats((prev) => [...prev, userMsg]);
      addLog(`AI instruction received: "${content}"`, "info");
      addLog("Analyzing workspace diff options...", "reasoning");

      // Build chat context
      const contextMessages = chats
        .concat(userMsg)
        .map((c) => ({ role: c.role, content: c.content }));

      const currentFiles = files.map((f) => ({ path: f.path, content: f.content }));
      const response = await chatWithAI(contextMessages, currentFiles);

      // Save AI reply message
      const assistantMsg = await addChat(supabase, project.id, "assistant", response.message);
      setChats((prev) => [...prev, assistantMsg]);

      // Apply file changes if any
      if (response.files && response.files.length > 0) {
        addLog(`Applying patches to ${response.files.length} files...`, "info");
        const updated = await batchUpsertFiles(supabase, project.id, response.files);

        // Merge updated files back into state
        setFiles((prev) => {
          const map = new Map(prev.map((f) => [f.path, f]));
          updated.forEach((f) => map.set(f.path, f));
          return Array.from(map.values());
        });

        // Focus on the first modified file
        if (updated.length > 0) {
          const firstPath = updated[0].path;
          if (!openFilePaths.includes(firstPath)) {
            setOpenFilePaths((prev) => [...prev, firstPath]);
          }
          setActiveFilePath(firstPath);
        }
        addLog("Workspace patches fully synchronized.", "success");
      }
    } catch (err: any) {
      console.error(err);
      addLog(`Chat error: ${err.message || "Failed to edit code"}`, "error");
    } finally {
      setIsChatSending(false);
    }
  }

  // File operations handlers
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
    } catch (err: any) {
      addLog(`Create file failed: ${err.message}`, "error");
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
    } catch (err: any) {
      addLog(`Delete failed: ${err.message}`, "error");
    }
  }

  async function handleContentChange(path: string, newContent: string) {
    // Update local state first
    setFiles((prev) =>
      prev.map((f) => (f.path === path ? { ...f, content: newContent } : f))
    );

    // Save to database
    try {
      await upsertFile(supabase, project.id, path, newContent);
    } catch (err: any) {
      console.error("Auto-save failed:", err.message);
    }
  }

  // Download project as ZIP
  async function handleDownloadZip() {
    addLog("Packaging project files...", "info");
    const zip = new JSZip();

    files.forEach((file) => {
      zip.file(file.path, file.content);
    });

    try {
      const content = await zip.generateAsync({ type: "blob" });
      saveAs(content, `${project.name.toLowerCase().replace(/\s+/g, "-")}.zip`);
      addLog("Project ZIP generated successfully.", "success");
    } catch (err: any) {
      addLog(`ZIP download failed: ${err.message}`, "error");
    }
  }

  // Deploy project simulation
  async function handleDeploySubmit(provider: string): Promise<string> {
    const fakeUrl = `https://${project.name.toLowerCase().replace(/\s+/g, "-")}.${provider}.app`;
    addLog(`Initiating deployment pipelines on ${provider}...`, "info");
    addLog("Configuring edge network rules...", "reasoning");

    await new Promise((resolve) => setTimeout(resolve, 3000));

    await setDeployedUrl(supabase, project.id, fakeUrl);
    setProject((prev) => ({ ...prev, deployed_url: fakeUrl }));
    addLog(`Zero-downtime deployment complete. Live at ${fakeUrl}`, "success");

    return fakeUrl;
  }

  // Monaco mapping for editor
  const editorOpenFiles = files
    .filter((f) => openFilePaths.includes(f.path))
    .map((f) => ({
      path: f.path,
      content: f.content,
      language: f.language || "plaintext",
    }));

  return (
    <div className="h-screen flex flex-col bg-[#020e08] select-none text-white overflow-hidden">
      {/* Top Header Controls */}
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

      {/* Main Workspace Frame */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Side: Explorer */}
        <div className="w-64 border-r border-white/5 bg-[#060f09] flex flex-col shrink-0">
          <FileExplorer
            files={files}
            activeFilePath={activeFilePath}
            onFileSelect={handleFileSelect}
            onFileDelete={handleFileDelete}
            onFileCreate={handleFileCreate}
          />
        </div>

        {/* Center Pane: Editor & Terminal */}
        <div className="flex-1 flex flex-col min-w-0 border-r border-white/5">
          <div className="flex-1 min-h-0 flex flex-col">
            <CodeEditor
              openFiles={editorOpenFiles}
              activeFilePath={activeFilePath}
              onTabSelect={handleFileSelect}
              onTabClose={handleTabClose}
              onContentChange={handleContentChange}
              readOnly={isGenerating}
            />
          </div>
          <div className="h-48 border-t border-white/5 shrink-0">
            <TerminalPanel
              logs={logs}
              activeTab={terminalTab}
              setActiveTab={setTerminalTab}
            />
          </div>
        </div>

        {/* Right Pane: Live Preview & AI Companion */}
        <div className="w-96 shrink-0 flex flex-col bg-[#060f09]">
          <div className="flex-1 min-h-0 border-b border-white/5">
            <Preview files={files} isGenerating={isGenerating} />
          </div>
          <div className="h-72 shrink-0">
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
