"use client";

import { useState, useRef, useEffect } from "react";
import { Send, Loader2, Bot, User, Sparkles, Paperclip, X, FileText } from "lucide-react";
import type { ChatMessage } from "@/types/chat";

export interface Attachment {
  name: string;
  type: "image" | "file";
  content: string; // Base64 data URL for images, raw text for code/files
}

interface AIChatProps {
  messages: ChatMessage[];
  onSendMessage: (content: string, attachments: Attachment[]) => void;
  isSending: boolean;
}

export default function AIChat({
  messages,
  onSendMessage,
  isSending,
}: AIChatProps) {
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const reader = new FileReader();

      if (file.type.startsWith("image/")) {
        // Read image as base64 data URL
        reader.onload = (event) => {
          if (event.target?.result) {
            setAttachments((prev) => [
              ...prev,
              { name: file.name, type: "image", content: event.target!.result as string },
            ]);
          }
        };
        reader.readAsDataURL(file);
      } else {
        // Read text/code files as text
        reader.onload = (event) => {
          if (event.target?.result) {
            setAttachments((prev) => [
              ...prev,
              { name: file.name, type: "file", content: event.target!.result as string },
            ]);
          }
        };
        reader.readAsText(file);
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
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

  return (
    <div className="flex flex-col h-full bg-[#1e1e1e] select-text">
      {/* Header */}
      <div className="h-9 border-b border-white/5 flex items-center px-4 justify-between bg-[#252526] shrink-0">
        <span className="text-[10px] font-bold text-[#cccccc] flex items-center gap-1.5 uppercase tracking-wider">
          <Bot className="w-3.5 h-3.5 text-[#00C896]" /> Copilot Chat
        </span>
      </div>

      {/* Messages List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-[#1e1e1e]">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-white/20 gap-3">
            <Bot className="w-8 h-8" />
            <p className="text-xs max-w-[240px]">
              Ask me to make changes, debug compilation errors, or add new features inside your workspace.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isAI = msg.role === "assistant";
            return (
              <div
                key={msg.id}
                className={`flex gap-3 max-w-[85%] ${
                  isAI ? "self-start" : "ml-auto flex-row-reverse"
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-xs ${
                    isAI
                      ? "bg-[#00c896]/10 border border-[#00c896]/20 text-[#00c896]"
                      : "bg-white/5 border border-white/10 text-white"
                  }`}
                >
                  {isAI ? <Bot className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                </div>
                <div
                  className={`rounded-xl px-3.5 py-2 text-xs leading-relaxed ${
                    isAI
                      ? "bg-[#252526] border border-white/5 text-[#cccccc]"
                      : "bg-[#00c896]/10 border border-[#00c896]/20 text-white"
                  }`}
                  style={{ whiteSpace: "pre-wrap" }}
                >
                  {msg.content}
                </div>
              </div>
            );
          })
        )}
        {isSending && (
          <div className="flex gap-3 max-w-[85%] self-start">
            <div className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-xs bg-[#00c896]/10 border border-[#00c896]/20 text-[#00c896]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            </div>
            <div className="bg-[#252526] border border-white/5 rounded-xl px-3.5 py-2 text-xs text-white/40 flex items-center gap-2">
              <Sparkles className="w-3 h-3 text-[#00c896] animate-pulse" />
              Thinking...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Attachment Previews */}
      {attachments.length > 0 && (
        <div className="px-3 py-2 border-t border-white/5 bg-[#252526] flex flex-wrap gap-2 shrink-0">
          {attachments.map((att, idx) => (
            <div
              key={idx}
              className="flex items-center gap-1.5 px-2 py-1 rounded bg-white/5 border border-white/10 text-[10px] text-white/80 shrink-0 relative group"
            >
              {att.type === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={att.content} alt={att.name} className="w-4 h-4 object-cover rounded" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-blue-400" />
              )}
              <span className="truncate max-w-[100px]">{att.name}</span>
              <button
                type="button"
                onClick={() => removeAttachment(idx)}
                className="p-0.5 hover:bg-white/10 rounded text-white/40 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-white/5 bg-[#252526] shrink-0"
      >
        <div className="flex gap-2 items-center">
          <input
            type="file"
            multiple
            ref={fileInputRef}
            onChange={handleFileAttach}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            title="Attach files or images"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isSending}
            placeholder="Ask Copilot to change code or solve errors..."
            className="flex-1 rounded-md px-3.5 py-1.5 text-xs bg-[#1e1e1e] border border-white/10 focus:outline-none focus:border-[#00c896]/50 disabled:opacity-60 text-white placeholder:text-white/20"
          />
          <button
            type="submit"
            disabled={(!input.trim() && attachments.length === 0) || isSending}
            className="p-1.5 rounded bg-[#00c896] hover:bg-[#00e0a7] text-black transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 font-bold" />
          </button>
        </div>
      </form>
    </div>
  );
}
