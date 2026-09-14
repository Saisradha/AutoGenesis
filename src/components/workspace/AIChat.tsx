"use client";

import { useState, useRef, useEffect } from "react";
import {
  Send,
  Loader2,
  Bot,
  User,
  Sparkles,
  Paperclip,
  X,
  FileText,
  Wand2,
  Bug,
  BookOpen,
  RefreshCw,
  Zap,
  FileCode,
  Cpu,
  CheckCircle2,
  Circle,
  Play,
  Brain,
  History,
  Plus,
  Upload,
  Folder,
  Image as ImageIcon,
  RotateCcw,
} from "lucide-react";
import type { ChatMessage } from "@/types/chat";
import type { ProjectFile } from "@/types/file";
import AIProgressPanel, { type ProgressStep } from "./AIProgressPanel";
import TaskHistory, { type TaskHistoryItem } from "./TaskHistory";

export interface Attachment {
  name: string;
  type: "image" | "file";
  content: string; // Base64 data URL for images, raw text for code/files
}

export interface PlanTask {
  title: string;
  description?: string;
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  filesToEdit?: string[];
}

export interface PlanInfo {
  goal: string;
  tasks: PlanTask[];
}

export interface MemoryItem {
  key: string;
  value: string;
}

interface AIChatProps {
  messages: ChatMessage[];
  onSendMessage: (content: string, attachments: Attachment[], agentMode: string) => void;
  onRetry?: () => void;
  isSending: boolean;
  files?: ProjectFile[];
  
  // Phase 4 Planning / Memory extensions
  plan?: PlanInfo | null;
  onStartExecution?: () => void;
  isExecutingPlan?: boolean;
  memories?: MemoryItem[];
  onAddMemory?: (key: string, value: string) => void;

  // Phase 5 Autonomous Additions
  progressSteps?: ProgressStep[];
  historyTasks?: TaskHistoryItem[];
  onUndoTask?: (taskId: string) => Promise<void>;
}

type TabType = "chat" | "plan" | "history" | "memory";

const quickActions = [
  { id: "generate", label: "Create", icon: Wand2, color: "#00c896" },
  { id: "fix", label: "Fix Bugs", icon: Bug, color: "#f14c4c" },
  { id: "explain", label: "Explain", icon: BookOpen, color: "#3b82f6" },
  { id: "refactor", label: "Refactor", icon: RefreshCw, color: "#a855f7" },
  { id: "optimize", label: "Optimize", icon: Zap, color: "#f59e0b" },
];

export default function AIChat({
  messages,
  onSendMessage,
  onRetry,
  isSending,
  files = [],
  plan = null,
  onStartExecution,
  isExecutingPlan = false,
  memories = [],
  onAddMemory,
  progressSteps = [],
  historyTasks = [],
  onUndoTask,
}: AIChatProps) {
  const [activeTab, setActiveTab] = useState<TabType>("chat");
  const [selectedAgent, setSelectedAgent] = useState<string>("software-engineer");
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [showFilePicker, setShowFilePicker] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Custom Memory form state
  const [newMemoryKey, setNewMemoryKey] = useState("");
  const [newMemoryValue, setNewMemoryValue] = useState("");

  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending, progressSteps]);

  const processFiles = (fileList: FileList | File[]) => {
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const reader = new FileReader();

      if (file.type.startsWith("image/")) {
        reader.onload = (event) => {
          if (event.target?.result) {
            setAttachments((prev) => [
              ...prev,
              {
                name: file.name || `pasted-image-${Date.now()}.png`,
                type: "image",
                content: event.target!.result as string,
              },
            ]);
          }
        };
        reader.readAsDataURL(file);
      } else {
        reader.onload = (event) => {
          if (event.target?.result) {
            setAttachments((prev) => [
              ...prev,
              {
                name: file.name || `file-${Date.now()}.txt`,
                type: "file",
                content: event.target!.result as string,
              },
            ]);
          }
        };
        reader.readAsText(file);
      }
    }
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFiles = e.target.files;
    if (uploadedFiles && uploadedFiles.length > 0) {
      processFiles(uploadedFiles);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items || items.length === 0) return;

    const filesToProcess: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === "file") {
        const file = item.getAsFile();
        if (file) filesToProcess.push(file);
      }
    }

    if (filesToProcess.length > 0) {
      e.preventDefault();
      processFiles(filesToProcess);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  };

  const attachWorkspaceFile = (file: ProjectFile) => {
    const fileName = file.path.split("/").pop() || file.path;
    setAttachments((prev) => [
      ...prev,
      { name: fileName, type: "file", content: file.content },
    ]);
    setShowFilePicker(false);
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && attachments.length === 0) || isSending) return;

    onSendMessage(input.trim(), attachments, selectedAgent);
    setInput("");
    setAttachments([]);
  };

  const handleQuickAction = (actionId: string) => {
    const prompts: Record<string, string> = {
      generate: "Create a new page/component with functional design",
      fix: "Fix compiling errors or typescript mismatch",
      explain: "Explain selected source file or layout logic",
      refactor: "Refactor duplicate definitions or layout components",
      optimize: "Optimize performance hooks and bundle imports",
    };

    const prompt = prompts[actionId] || "";
    if (prompt) {
      setInput(prompt);
    }
  };

  const handleAddMemorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemoryKey.trim() || !newMemoryValue.trim() || !onAddMemory) return;
    onAddMemory(newMemoryKey.trim(), newMemoryValue.trim());
    setNewMemoryKey("");
    setNewMemoryValue("");
  };

  function renderContent(content: string) {
    const parts = content.split(/(```[\s\S]*?```)/g);
    return parts.map((part, i) => {
      if (part.startsWith("```") && part.endsWith("```")) {
        const code = part.slice(3, -3);
        const firstLine = code.indexOf("\n");
        const lang = firstLine > 0 ? code.slice(0, firstLine).trim() : "";
        const codeBody = firstLine > 0 ? code.slice(firstLine + 1) : code;

        return (
          <pre
            key={i}
            className="bg-[#18181b] rounded-md p-3 my-2 overflow-x-auto text-[11px] font-mono border border-zinc-800/60"
          >
            {lang && (
              <div className="text-[9px] text-[#00c896] uppercase mb-1.5 font-bold">
                {lang}
              </div>
            )}
            <code className="text-zinc-300">{codeBody}</code>
          </pre>
        );
      }
      return (
        <span key={i} className="whitespace-pre-wrap">
          {part}
        </span>
      );
    });
  }

  return (
    <div className="flex flex-col h-full bg-[#050F0A] select-text">
      {/* Header */}
      <div className="h-[35px] border-b border-white/10 flex items-center px-3 justify-between bg-[#0B1712] shrink-0">
        <span className="text-[11px] font-semibold text-white/80 flex items-center gap-1.5">
          <Bot className="w-3.5 h-3.5 text-[#22C55E]" /> AI Assistant
        </span>
        <div className="flex items-center gap-1 text-[10px] text-[#94A3B8]">
          <Cpu className="w-3 h-3" />
          <span>AutoGenesis-v5</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="h-[35px] bg-[#0B1712] border-b border-white/10 flex items-center shrink-0">
        <button
          onClick={() => setActiveTab("chat")}
          className={`flex-1 h-full flex items-center justify-center text-xs font-semibold border-b-2 cursor-pointer transition-colors ${
            activeTab === "chat"
              ? "text-white border-[#0F5132]"
              : "text-[#94A3B8] hover:text-[#CBD5E1] border-transparent"
          }`}
        >
          Chat
        </button>
        <button
          onClick={() => setActiveTab("plan")}
          className={`flex-1 h-full flex items-center justify-center text-xs font-semibold border-b-2 cursor-pointer transition-colors relative ${
            activeTab === "plan"
              ? "text-white border-[#0F5132]"
              : "text-[#94A3B8] hover:text-[#CBD5E1] border-transparent"
          }`}
        >
          Plan
          {plan && plan.tasks.length > 0 && (
            <span className="absolute right-3 w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
          )}
        </button>
        <button
          onClick={() => setActiveTab("history")}
          className={`flex-1 h-full flex items-center justify-center text-xs font-semibold border-b-2 cursor-pointer transition-colors relative ${
            activeTab === "history"
              ? "text-white border-[#0F5132]"
              : "text-[#94A3B8] hover:text-[#CBD5E1] border-transparent"
          }`}
        >
          History
          {historyTasks && historyTasks.length > 0 && (
            <span className="absolute right-2 text-[9px] bg-[#142019] text-[#94A3B8] px-1 rounded border border-white/10">
              {historyTasks.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab("memory")}
          className={`flex-1 h-full flex items-center justify-center text-xs font-semibold border-b-2 cursor-pointer transition-colors ${
            activeTab === "memory"
              ? "text-white border-[#0F5132]"
              : "text-[#94A3B8] hover:text-[#CBD5E1] border-transparent"
          }`}
        >
          Memory
        </button>
      </div>

      {/* Content based on active tab */}
      <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#050F0A]/90 backdrop-blur-md flex flex-col">
        {activeTab === "chat" && (
          <div className="p-3 space-y-4 flex-1 overflow-y-auto">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-4 gap-4 py-12">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#0F5132] via-[#22C55E] to-teal-400 p-[2px] shadow-[0_0_25px_rgba(34,197,94,0.35)]">
                  <div className="w-full h-full rounded-2xl bg-[#0B1712] flex items-center justify-center">
                    <Sparkles className="w-7 h-7 text-[#22C55E] animate-pulse" />
                  </div>
                </div>
                <div>
                  <p className="text-xs font-bold bg-gradient-to-r from-white via-emerald-200 to-[#22C55E] bg-clip-text text-transparent mb-1">
                    AutoGenesis Autonomous AI Engine
                  </p>
                  <p className="text-[11px] text-[#94A3B8] max-w-[230px] leading-relaxed">
                    Describe your feature. The AI will plan, verify, and execute code changes with full permissions.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 justify-center max-w-xs">
                  {quickActions.map((action) => {
                    const Icon = action.icon;
                    return (
                      <button
                        key={action.id}
                        onClick={() => handleQuickAction(action.id)}
                        disabled={isSending}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold border border-[#0F5132]/60 bg-gradient-to-r from-[#142019] to-[#0B1712] hover:border-[#22C55E] text-[#CBD5E1] hover:text-white transition-all shadow-md cursor-pointer disabled:opacity-30"
                      >
                        <Icon className="w-3 h-3" style={{ color: action.color }} />
                        {action.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isAI = msg.role === "assistant";
                return (
                  <div
                    key={msg.id}
                    className={`flex gap-2.5 ${
                      isAI ? "self-start" : "ml-auto flex-row-reverse"
                    }`}
                    style={{ maxWidth: "92%" }}
                  >
                    <div
                      className={`w-7 h-7 rounded-xl shrink-0 flex items-center justify-center text-xs shadow-md ${
                        isAI
                          ? "bg-gradient-to-tr from-[#0F5132] to-[#22C55E] text-white shadow-[0_0_12px_rgba(34,197,94,0.35)]"
                          : "bg-[#0F5132] border border-[#22C55E]/50 text-[#22C55E]"
                      }`}
                    >
                      {isAI ? (
                        <Bot className="w-4 h-4" />
                      ) : (
                        <User className="w-4 h-4" />
                      )}
                    </div>
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 text-[12px] leading-relaxed shadow-lg ${
                        isAI
                          ? "rounded-tl-none bg-gradient-to-br from-[#0B1712] via-[#142019] to-[#0B1712] border border-white/10 text-[#CBD5E1]"
                          : "rounded-tr-none bg-gradient-to-r from-[#0F5132] via-[#14663F] to-[#0F5132] border border-[#22C55E]/40 text-white shadow-[0_4px_18px_rgba(15,81,50,0.35)]"
                      }`}
                    >
                      {renderContent(msg.content)}
                    </div>
                  </div>
                );
              })
            )}

            {/* Live Progress Display */}
            {isSending && progressSteps && progressSteps.length > 0 && (
              <div className="py-2">
                <AIProgressPanel steps={progressSteps} />
              </div>
            )}

            {isSending && (!progressSteps || progressSteps.length === 0) && (
              <div className="flex gap-2.5 self-start" style={{ maxWidth: "90%" }}>
                <div className="w-7 h-7 rounded-xl shrink-0 flex items-center justify-center text-xs bg-gradient-to-tr from-[#0F5132] to-[#22C55E] text-white shadow-[0_0_12px_rgba(34,197,94,0.35)]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                </div>
                <div className="bg-[#0B1712] border border-[#0F5132]/60 rounded-2xl rounded-tl-none px-3.5 py-2.5 text-[12px] text-[#CBD5E1] flex items-center gap-2 shadow-lg">
                  <div className="flex gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-bounce" style={{ animationDelay: "0ms" }} />
                    <div className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-bounce" style={{ animationDelay: "150ms" }} />
                    <div className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                  <span>Orchestrating...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}

        {activeTab === "plan" && (
          <div className="p-4 space-y-4 flex-1 overflow-y-auto">
            {plan ? (
              <div className="space-y-4">
                <div className="p-3 bg-white/[0.02] border border-white/5 rounded-lg">
                  <h4 className="text-xs font-bold text-white/40 uppercase tracking-wider mb-1">Goal</h4>
                  <p className="text-sm text-white/80 font-medium leading-relaxed">{plan.goal}</p>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-white/40 uppercase tracking-wider mb-2">Tasks Checklist</h4>
                  
                  {plan.tasks.map((task, index) => {
                    const isCompleted = task.status === "completed";
                    const isRunning = task.status === "running";
                    const isFailed = task.status === "failed";

                    return (
                      <div
                        key={index}
                        className={`flex gap-3 p-3 rounded-lg border transition-colors ${
                          isRunning
                            ? "bg-[#007acc]/5 border-[#007acc]/20 text-white"
                            : isCompleted
                            ? "bg-white/[0.01] border-white/5 text-white/40"
                            : isFailed
                            ? "bg-red-500/5 border-red-500/10 text-red-400"
                            : "bg-transparent border-white/5 text-white/60"
                        }`}
                      >
                        <div className="shrink-0 mt-0.5">
                          {isCompleted ? (
                            <CheckCircle2 className="w-4 h-4 text-[#00c896]" />
                          ) : isRunning ? (
                            <Loader2 className="w-4 h-4 text-[#007acc] animate-spin" />
                          ) : isFailed ? (
                            <X className="w-4 h-4 text-red-400" />
                          ) : (
                            <Circle className="w-4 h-4 text-white/20" />
                          )}
                        </div>
                        <div className="space-y-1">
                          <span className={`text-xs font-semibold ${isCompleted ? "line-through" : ""}`}>
                            {task.title}
                          </span>
                          {task.description && (
                            <p className="text-[10px] text-white/30 leading-normal">{task.description}</p>
                          )}
                          {task.filesToEdit && task.filesToEdit.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {task.filesToEdit.map((f, idx) => (
                                <span key={idx} className="text-[9px] font-mono bg-white/5 px-1.5 py-0.5 rounded text-white/40">
                                  {f}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {onStartExecution && (
                  <button
                    onClick={onStartExecution}
                    disabled={isExecutingPlan || plan.tasks.every(t => t.status === "completed")}
                    className="btn-aurora-primary w-full py-2.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isExecutingPlan ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Executing Plan Tasks...
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" /> Start Implementation
                      </>
                    )}
                  </button>
                )}
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-white/20 italic space-y-2">
                <History className="w-8 h-8 mx-auto text-white/10" />
                <p>No active execution plan.</p>
                <p className="text-[10px] text-white/10 max-w-[200px] mx-auto leading-normal">
                  Describe what you want to build in the prompt input to compile a plan.
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === "history" && onUndoTask && (
          <div className="flex-1 flex flex-col overflow-hidden bg-[#1a1a1e]">
            <TaskHistory tasks={historyTasks} onUndo={onUndoTask} />
          </div>
        )}

        {activeTab === "memory" && (
          <div className="p-4 space-y-4 flex-1 overflow-y-auto">
            {/* Memory Form */}
            {onAddMemory && (
              <form onSubmit={handleAddMemorySubmit} className="space-y-2.5 p-3 rounded-lg bg-white/[0.01] border border-white/5">
                <h4 className="text-[10px] font-bold text-white/40 uppercase tracking-widest flex items-center gap-1">
                  <Brain className="w-3.5 h-3.5 text-[#00c896]" /> Add Project Memory
                </h4>
                <div className="space-y-1.5">
                  <input
                    value={newMemoryKey}
                    onChange={(e) => setNewMemoryKey(e.target.value)}
                    placeholder="Key (e.g. naming-style)"
                    className="w-full text-xs px-2.5 py-1.5 rounded bg-[#3c3c3c] border border-white/10 text-white focus:outline-none focus:border-[#007acc]"
                  />
                  <input
                    value={newMemoryValue}
                    onChange={(e) => setNewMemoryValue(e.target.value)}
                    placeholder="Value (e.g. functional, camelCase)"
                    className="w-full text-xs px-2.5 py-1.5 rounded bg-[#3c3c3c] border border-white/10 text-white focus:outline-none focus:border-[#007acc]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!newMemoryKey.trim() || !newMemoryValue.trim()}
                  className="w-full py-1.5 rounded bg-[#00c896] hover:bg-[#00e0a7] text-black font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Save Memory Item
                </button>
              </form>
            )}

            {/* List memories */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-white/40 uppercase tracking-wider mb-2">Memory Catalog</h4>
              
              {memories.length === 0 ? (
                <p className="text-xs text-white/20 italic">No persistent memory items configured.</p>
              ) : (
                <div className="space-y-1.5">
                  {memories.map((m, idx) => (
                    <div key={idx} className="flex justify-between items-center p-2 rounded bg-white/[0.02] border border-white/[0.03]">
                      <span className="text-[11px] font-mono text-[#00c896] font-bold">{m.key}</span>
                      <span className="text-xs text-white/70 font-semibold">{m.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Quick Actions (messages present and active Tab is chat) */}
      {activeTab === "chat" && messages.length > 0 && (
        <div className="px-3 py-1.5 border-t border-white/5 flex gap-1 overflow-x-auto shrink-0 bg-[#252526]">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                onClick={() => handleQuickAction(action.id)}
                disabled={isSending}
                className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] text-white/40 hover:text-white/60 transition-colors disabled:opacity-30 cursor-pointer shrink-0"
              >
                <Icon className="w-2.5 h-2.5" style={{ color: action.color }} />
                {action.label}
              </button>
            );
          })}
        </div>
      )}

      {/* File Picker */}
      {activeTab === "chat" && showFilePicker && (
        <div className="px-3 py-2 border-t border-white/5 bg-[#252526] max-h-[150px] overflow-y-auto custom-scrollbar shrink-0">
          <div className="text-[10px] text-white/40 mb-1.5 font-medium">
            Attach Workspace File
          </div>
          {files.length === 0 ? (
            <p className="text-[10px] text-white/20">No files in workspace.</p>
          ) : (
            <div className="space-y-0.5">
              {files.map((file) => (
                <button
                  key={file.id}
                  onClick={() => attachWorkspaceFile(file)}
                  className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-white/5 text-[11px] text-white/60 cursor-pointer"
                >
                  <FileCode className="w-3 h-3 text-white/30" />
                  <span className="truncate">{file.path}</span>
                </button>
              ))}
            </div>
          )}
          <button
            onClick={() => setShowFilePicker(false)}
            className="text-[10px] text-white/30 mt-1.5 hover:text-white/50 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Attachment previews */}
      {activeTab === "chat" && attachments.length > 0 && (
        <div className="px-3 py-1.5 border-t border-white/5 bg-[#252526] flex flex-wrap gap-1.5 shrink-0">
          {attachments.map((att, idx) => (
            <div
              key={idx}
              className="flex items-center gap-1.5 px-2 py-1 rounded bg-white/5 border border-white/10 text-[10px] text-white/70 shrink-0"
            >
              {att.type === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={att.content}
                  alt={att.name}
                  className="w-4 h-4 object-cover rounded"
                />
              ) : (
                <FileText className="w-3 h-3 text-blue-400" />
              )}
              <span className="truncate max-w-[80px]">{att.name}</span>
              <button
                type="button"
                onClick={() => removeAttachment(idx)}
                className="p-0.5 hover:bg-white/10 rounded text-white/40 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Chat Input Form */}
      {activeTab === "chat" && (
        <form
          onSubmit={handleSubmit}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`p-2.5 sm:p-3 border-t transition-colors shrink-0 relative pb-[max(0.625rem,env(safe-area-inset-bottom))] ${
            isDragging
              ? "border-[#00c896] bg-[#0a291a]"
              : "border-teal-950/20 bg-[#06180f]"
          }`}
        >
          {isDragging && (
            <div className="absolute inset-0 bg-[#00c896]/10 backdrop-blur-sm border-2 border-dashed border-[#00c896] rounded flex items-center justify-center text-xs font-semibold text-[#00c896] z-10 pointer-events-none">
              <Upload className="w-4 h-4 mr-1.5 animate-bounce" />
              Drop image or file to attach
            </div>
          )}

          {/* Agent Selector Dropdown */}
          <div className="flex items-center flex-wrap gap-2 mb-2 px-1 text-[11px] text-white/40">
            <Cpu className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
            <span className="shrink-0">Active Agent:</span>
            <select
              value={selectedAgent}
              onChange={(e) => setSelectedAgent(e.target.value)}
              className="bg-[#0B1712] text-[11px] text-[#22C55E] border border-white/10 rounded-md px-2 py-1 focus:outline-none cursor-pointer"
            >
              <option value="software-engineer">Software Engineer</option>
              <option value="architect">Architect</option>
              <option value="frontend">Frontend Engineer</option>
              <option value="backend">Backend Engineer</option>
              <option value="database">Database Engineer</option>
              <option value="devops">DevOps Engineer</option>
              <option value="debugger">Debugger / QA</option>
            </select>
          </div>

          <div className="flex gap-1.5 sm:gap-2 items-center w-full">
            <input
              type="file"
              multiple
              ref={fileInputRef}
              onChange={handleFileAttach}
              accept="image/*,text/*,.js,.ts,.tsx,.jsx,.css,.html,.json,.md,.py,.c,.cpp,.h,.java,.go,.rs,.sh"
              className="hidden"
            />

            {/* Upload from Computer button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center shrink-0"
              title="Upload file or image from computer (or paste Ctrl+V)"
              aria-label="Upload file"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            {/* Attach from Workspace button */}
            <button
              type="button"
              onClick={() => setShowFilePicker(!showFilePicker)}
              className={`p-2 rounded-lg transition-colors cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center shrink-0 ${
                showFilePicker
                  ? "text-[#22C55E] bg-[#0F5132]/30"
                  : "text-white/40 hover:text-white hover:bg-white/10"
              }`}
              title="Attach file from workspace"
              aria-label="Attach file from workspace"
            >
              <Folder className="w-4 h-4" />
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onPaste={handlePaste}
              disabled={isSending}
              placeholder="Ask AI to modify code..."
              className="flex-1 min-w-0 rounded-lg px-3 py-2 text-xs sm:text-sm bg-[#142019] border border-white/10 focus:outline-none focus:border-[#00C896]/50 disabled:opacity-50 text-white placeholder:text-white/30 touch-manipulation"
            />

            <button
              type="submit"
              disabled={(!input.trim() && attachments.length === 0) || isSending}
              className="p-2 rounded-lg bg-[#0F5132] hover:bg-[#14663F] text-white transition-colors disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer shadow-[0_0_12px_rgba(34,197,94,0.25)] min-h-[38px] min-w-[38px] flex items-center justify-center shrink-0"
              title="Send message"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>

            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                disabled={isSending}
                title="Retry last AI prompt or generation"
                aria-label="Retry last AI prompt"
                className="p-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-colors disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
