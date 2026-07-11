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
  ChevronDown,
  FileCode,
  Cpu,
} from "lucide-react";
import type { ChatMessage } from "@/types/chat";
import type { ProjectFile } from "@/types/file";

export interface Attachment {
  name: string;
  type: "image" | "file";
  content: string; // Base64 data URL for images, raw text for code/files
}

interface AIChatProps {
  messages: ChatMessage[];
  onSendMessage: (content: string, attachments: Attachment[]) => void;
  isSending: boolean;
  files?: ProjectFile[];
}

const quickActions = [
  { id: "generate", label: "Generate", icon: Wand2, color: "#00c896" },
  { id: "fix", label: "Fix Bugs", icon: Bug, color: "#f14c4c" },
  { id: "explain", label: "Explain", icon: BookOpen, color: "#3b82f6" },
  { id: "refactor", label: "Refactor", icon: RefreshCw, color: "#a855f7" },
  { id: "optimize", label: "Optimize", icon: Zap, color: "#f59e0b" },
];

export default function AIChat({
  messages,
  onSendMessage,
  isSending,
  files = [],
}: AIChatProps) {
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [showFilePicker, setShowFilePicker] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFiles = e.target.files;
    if (!uploadedFiles) return;

    for (let i = 0; i < uploadedFiles.length; i++) {
      const file = uploadedFiles[i];
      const reader = new FileReader();

      if (file.type.startsWith("image/")) {
        reader.onload = (event) => {
          if (event.target?.result) {
            setAttachments((prev) => [
              ...prev,
              {
                name: file.name,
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
                name: file.name,
                type: "file",
                content: event.target!.result as string,
              },
            ]);
          }
        };
        reader.readAsText(file);
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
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

    onSendMessage(input.trim(), attachments);
    setInput("");
    setAttachments([]);
  };

  const handleQuickAction = (actionId: string) => {
    const prompts: Record<string, string> = {
      generate: "Generate the code for this project based on the requirements.",
      fix: "Analyze the current code for bugs and fix any issues you find.",
      explain:
        "Explain how the current codebase works, including the architecture and key components.",
      refactor:
        "Refactor the current code to improve readability, maintainability, and follow best practices.",
      optimize:
        "Optimize the current code for better performance, smaller bundle size, and faster execution.",
    };

    const prompt = prompts[actionId] || "";
    if (prompt) {
      onSendMessage(prompt, []);
    }
  };

  // Simple markdown-like rendering for code blocks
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
            className="bg-[#1e1e1e] rounded-md p-3 my-2 overflow-x-auto text-[11px] font-mono border border-white/5"
          >
            {lang && (
              <div className="text-[9px] text-white/30 uppercase mb-1.5 font-bold">
                {lang}
              </div>
            )}
            <code className="text-white/80">{codeBody}</code>
          </pre>
        );
      }
      return (
        <span key={i} style={{ whiteSpace: "pre-wrap" }}>
          {part}
        </span>
      );
    });
  }

  return (
    <div className="flex flex-col h-full bg-[#1e1e1e] select-text">
      {/* Header */}
      <div className="h-[35px] border-b border-[#2d2d2d] flex items-center px-3 justify-between bg-[#252526] shrink-0">
        <span className="text-[11px] font-semibold text-white/70 flex items-center gap-1.5">
          <Bot className="w-3.5 h-3.5 text-[#00C896]" /> AI Assistant
        </span>
        <div className="flex items-center gap-1 text-[10px] text-white/30">
          <Cpu className="w-3 h-3" />
          <span>AutoGenesis-4</span>
        </div>
      </div>

      {/* Messages List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar bg-[#1e1e1e]">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4 gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#00c896]/10 border border-[#00c896]/20 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-[#00c896]" />
            </div>
            <div>
              <p className="text-xs text-white/50 font-medium mb-1">
                AutoGenesis AI Assistant
              </p>
              <p className="text-[11px] text-white/25 max-w-[220px]">
                Ask me to create features, fix bugs, or modify your code.
                Changes are applied directly to your workspace.
              </p>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap gap-1.5 justify-center">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.id}
                    onClick={() => handleQuickAction(action.id)}
                    disabled={isSending}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] font-medium border border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-white/60 hover:text-white/80 transition-colors disabled:opacity-30 cursor-pointer"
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
                style={{ maxWidth: "90%" }}
              >
                <div
                  className={`w-6 h-6 rounded-md shrink-0 flex items-center justify-center text-xs ${
                    isAI
                      ? "bg-[#00c896]/10 border border-[#00c896]/20 text-[#00c896]"
                      : "bg-[#007acc]/20 border border-[#007acc]/30 text-[#007acc]"
                  }`}
                >
                  {isAI ? (
                    <Bot className="w-3.5 h-3.5" />
                  ) : (
                    <User className="w-3.5 h-3.5" />
                  )}
                </div>
                <div
                  className={`rounded-lg px-3 py-2 text-[12px] leading-relaxed ${
                    isAI
                      ? "bg-[#252526] border border-white/5 text-[#cccccc]"
                      : "bg-[#007acc]/15 border border-[#007acc]/20 text-white/90"
                  }`}
                >
                  {renderContent(msg.content)}
                </div>
              </div>
            );
          })
        )}

        {isSending && (
          <div className="flex gap-2.5 self-start" style={{ maxWidth: "90%" }}>
            <div className="w-6 h-6 rounded-md shrink-0 flex items-center justify-center text-xs bg-[#00c896]/10 border border-[#00c896]/20 text-[#00c896]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            </div>
            <div className="bg-[#252526] border border-white/5 rounded-lg px-3 py-2 text-[12px] text-white/40 flex items-center gap-2">
              <div className="flex gap-1">
                <div
                  className="w-1.5 h-1.5 rounded-full bg-[#00c896] animate-bounce"
                  style={{ animationDelay: "0ms" }}
                />
                <div
                  className="w-1.5 h-1.5 rounded-full bg-[#00c896] animate-bounce"
                  style={{ animationDelay: "150ms" }}
                />
                <div
                  className="w-1.5 h-1.5 rounded-full bg-[#00c896] animate-bounce"
                  style={{ animationDelay: "300ms" }}
                />
              </div>
              <span>Analyzing and generating changes...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Actions Bar (when messages exist) */}
      {messages.length > 0 && (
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

      {/* Workspace File Picker */}
      {showFilePicker && (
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

      {/* Attachment Previews */}
      {attachments.length > 0 && (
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

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="p-2.5 border-t border-[#2d2d2d] bg-[#252526] shrink-0"
      >
        <div className="flex gap-1.5 items-center">
          <input
            type="file"
            multiple
            ref={fileInputRef}
            onChange={handleFileAttach}
            className="hidden"
          />

          {/* Attach dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowFilePicker(!showFilePicker)}
              className="p-1.5 rounded text-white/30 hover:text-white/60 hover:bg-white/5 transition-colors cursor-pointer"
              title="Attach file"
            >
              <Paperclip className="w-4 h-4" />
            </button>
          </div>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isSending}
            placeholder="Ask AI to modify your code..."
            className="flex-1 rounded-md px-3 py-[6px] text-xs bg-[#3c3c3c] border border-white/10 focus:outline-none focus:border-[#007acc] disabled:opacity-50 text-white placeholder:text-white/20"
          />
          <button
            type="submit"
            disabled={(!input.trim() && attachments.length === 0) || isSending}
            className="p-1.5 rounded bg-[#00c896] hover:bg-[#00e0a7] text-black transition-colors disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
}
