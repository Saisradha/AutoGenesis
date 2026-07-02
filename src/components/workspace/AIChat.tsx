"use client";

import { useState, useRef, useEffect } from "react";
import { Send, Loader2, Bot, User, Sparkles } from "lucide-react";
import type { ChatMessage } from "@/types/chat";

interface AIChatProps {
  messages: ChatMessage[];
  onSendMessage: (content: string) => void;
  isSending: boolean;
}

export default function AIChat({
  messages,
  onSendMessage,
  isSending,
}: AIChatProps) {
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isSending) return;
    onSendMessage(input.trim());
    setInput("");
  };

  return (
    <div className="flex flex-col h-full bg-[#030a06]">
      {/* Header */}
      <div className="h-9 border-b border-white/5 flex items-center px-4 justify-between bg-[#071510] shrink-0">
        <span className="text-[10px] font-bold text-slate-200 flex items-center gap-1.5">
          <Bot className="w-3.5 h-3.5 text-[#00C896]" /> AI COMPANION
        </span>
      </div>

      {/* Messages list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-white/20 gap-3">
            <Bot className="w-8 h-8" />
            <p className="text-xs max-w-[240px]">
              Ask me to make changes to your project code. E.g. &ldquo;Change the title to dark mode&rdquo;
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
                      ? "bg-[#00C896]/10 border border-[#00C896]/20 text-[#00C896]"
                      : "bg-white/5 border border-white/10 text-white"
                  }`}
                >
                  {isAI ? <Bot className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                </div>
                <div
                  className={`rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                    isAI
                      ? "bg-[#071510] border border-white/5 text-slate-200"
                      : "bg-[#00C896]/10 border border-[#00C896]/20 text-white"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })
        )}
        {isSending && (
          <div className="flex gap-3 max-w-[85%] self-start">
            <div className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-xs bg-[#00C896]/10 border border-[#00C896]/20 text-[#00C896]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            </div>
            <div className="bg-[#071510] border border-white/5 rounded-2xl px-3.5 py-2 text-xs text-slate-400 flex items-center gap-2">
              <Sparkles className="w-3 h-3 text-[#00C896] animate-pulse" />
              Thinking...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input form */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-white/5 bg-[#071510] shrink-0"
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isSending}
            placeholder="Ask to change code..."
            className="flex-1 rounded-xl px-3.5 py-2 text-xs bg-white/[0.04] border border-white/[0.08] focus:outline-none focus:border-[#00C896]/40 disabled:opacity-60 text-white placeholder:text-white/20"
          />
          <button
            type="submit"
            disabled={!input.trim() || isSending}
            className="p-2 rounded-xl bg-[#00C896]/10 border border-[#00C896]/20 hover:bg-[#00C896]/20 text-[#00C896] hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
}
