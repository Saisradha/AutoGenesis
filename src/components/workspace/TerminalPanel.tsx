"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  Terminal as TerminalIcon,
  Activity,
  AlertCircle,
  Bug,
  Plus,
  X,
  Trash2,
  ChevronUp,
  ChevronDown,
} from "lucide-react";

interface TerminalLog {
  time: string;
  msg: string;
  type: "info" | "reasoning" | "success" | "error";
}

interface TerminalTab {
  id: string;
  name: string;
  history: string[];
}

interface TerminalPanelProps {
  logs: TerminalLog[];
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onToggleTerminal?: () => void;
  isTerminalOpen?: boolean;
  projectId?: string;
}

type PanelTab = "terminal" | "output" | "problems" | "debug";

export default function TerminalPanel({
  logs,
  activeTab,
  setActiveTab,
  onToggleTerminal,
  isTerminalOpen = true,
  projectId,
}: TerminalPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [panelTab, setPanelTab] = useState<PanelTab>((activeTab as PanelTab) || "terminal");
  const currentTab = (activeTab as PanelTab) || panelTab;

  const handleTabSelect = (tab: PanelTab) => {
    setPanelTab(tab);
    if (setActiveTab) setActiveTab(tab);
  };
  const [terminalTabs, setTerminalTabs] = useState<TerminalTab[]>([
    { id: "1", name: "bash", history: [] },
  ]);
  const [activeTerminal, setActiveTerminal] = useState("1");
  const [commandInput, setCommandInput] = useState("");
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [activeProcessId, setActiveProcessId] = useState<string | null>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs, panelTab, commandHistory]);

  const addTerminalTab = useCallback(() => {
    const newId = String(Date.now());
    setTerminalTabs((prev) => [
      ...prev,
      { id: newId, name: `bash`, history: [] },
    ]);
    setActiveTerminal(newId);
  }, []);

  const closeTerminalTab = useCallback(
    (id: string) => {
      if (terminalTabs.length <= 1) return;
      const remaining = terminalTabs.filter((t) => t.id !== id);
      setTerminalTabs(remaining);
      if (activeTerminal === id) {
        setActiveTerminal(remaining[remaining.length - 1].id);
      }
    },
    [terminalTabs, activeTerminal]
  );

  const handleCommand = useCallback(
    async (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && commandInput.trim() && !isRunning) {
        const cmd = commandInput.trim();
        setCommandHistory((prev) => [...prev, `$ ${cmd}`]);
        setCommandInput("");
        setIsRunning(true);

        try {
          const res = await fetch("/api/terminal/run", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ projectId, command: cmd }),
          });

          if (!res.ok) {
            const errText = await res.text();
            setCommandHistory((prev) => [...prev, `✕ Connection failed: ${errText}`]);
            setIsRunning(false);
            return;
          }

          const reader = res.body?.getReader();
          const decoder = new TextDecoder();
          let buffer = "";

          if (reader) {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;

              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n\n");
              buffer = lines.pop() || "";

              for (const line of lines) {
                if (line.startsWith("data: ")) {
                  const jsonStr = line.slice(6).trim();
                  try {
                    const event = JSON.parse(jsonStr);
                    if (event.type === "start") {
                      setActiveProcessId(event.processId);
                    } else if (event.type === "output") {
                      const cleanText = event.text.replace(/\r/g, "");
                      setCommandHistory((prev) => {
                        const splitted = cleanText.split("\n");
                        return [...prev, ...splitted.filter((s: string) => s !== "")];
                      });
                    } else if (event.type === "exit") {
                      setCommandHistory((prev) => [
                        ...prev,
                        `\nProcess exited with code ${event.code} (took ${event.duration}ms)`,
                      ]);
                    }
                  } catch {}
                }
              }
            }
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          setCommandHistory((prev) => [...prev, `✕ Command error: ${message}`]);
        } finally {
          setIsRunning(false);
          setActiveProcessId(null);
        }
      }
    },
    [commandInput, isRunning, projectId]
  );

  const handleKillProcess = async () => {
    if (!activeProcessId) return;
    try {
      setCommandHistory((prev) => [...prev, `\n...Killing active command process...`]);
      await fetch("/api/terminal/kill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ processId: activeProcessId }),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setCommandHistory((prev) => [...prev, `✕ Kill error: ${message}`]);
    }
  };

  const clearTerminal = useCallback(() => {
    setCommandHistory([]);
  }, []);

  const panelTabs: { id: PanelTab; label: string; icon: React.ReactNode }[] = [
    {
      id: "terminal",
      label: "TERMINAL",
      icon: <TerminalIcon className="w-3.5 h-3.5" />,
    },
    {
      id: "output",
      label: "OUTPUT",
      icon: <Activity className="w-3.5 h-3.5" />,
    },
    {
      id: "problems",
      label: "PROBLEMS",
      icon: <AlertCircle className="w-3.5 h-3.5" />,
    },
    {
      id: "debug",
      label: "DEBUG CONSOLE",
      icon: <Bug className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="flex flex-col h-full bg-[#050F0A]">
      {/* Header tabs */}
      <div className="h-[35px] border-b border-white/10 flex items-center px-3 shrink-0 bg-[#0B1712] justify-between">
        <div className="flex items-center gap-1 overflow-x-auto">
          {panelTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabSelect(tab.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold border-b-2 transition-all cursor-pointer shrink-0 ${
                currentTab === tab.id
                  ? "text-[#22C55E] border-[#22C55E] bg-[#142019]/60"
                  : "text-[#94A3B8] hover:text-[#CBD5E1] border-transparent hover:bg-white/[0.02]"
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-0.5">
          {panelTab === "terminal" && (
            <>
              {/* Terminal instance tabs */}
              <div className="flex items-center gap-0.5 mr-2 border-r border-white/10 pr-2">
                {terminalTabs.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setActiveTerminal(t.id)}
                    className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] cursor-pointer ${
                      activeTerminal === t.id
                        ? "bg-white/10 text-white/80"
                        : "text-white/30 hover:text-white/50"
                    }`}
                  >
                    <TerminalIcon className="w-2.5 h-2.5" />
                    {t.name}
                    {terminalTabs.length > 1 && (
                      <X
                        className="w-2.5 h-2.5 hover:text-red-400 cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          closeTerminalTab(t.id);
                        }}
                      />
                    )}
                  </button>
                ))}
              </div>
              <button
                onClick={addTerminalTab}
                className="p-1 rounded hover:bg-white/10 text-white/30 hover:text-white/60 cursor-pointer"
                title="New Terminal"
              >
                <Plus className="w-3 h-3" />
              </button>
              {activeProcessId && (
                <button
                  onClick={handleKillProcess}
                  className="px-2 py-0.5 mr-2 text-[10px] bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded border border-red-500/20 cursor-pointer transition-all flex items-center gap-1 font-medium"
                  title="Kill Active Process"
                >
                  <X className="w-2.5 h-2.5" /> Stop
                </button>
              )}
              <button
                onClick={clearTerminal}
                className="p-1 rounded hover:bg-white/10 text-white/30 hover:text-white/60 cursor-pointer"
                title="Clear Terminal"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </>
          )}
          {onToggleTerminal && (
            <button
              onClick={onToggleTerminal}
              className="p-1 rounded hover:bg-white/10 text-white/30 hover:text-white/60 cursor-pointer"
              title={isTerminalOpen ? "Minimize Panel" : "Maximize Panel"}
            >
              {isTerminalOpen ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronUp className="w-3 h-3" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Panel content */}
      <div className="flex-1 flex flex-col min-h-0">
        {currentTab === "terminal" && (
          <div className="flex-1 flex flex-col min-h-0">
            <div
              ref={containerRef}
              className="flex-1 p-3 font-mono text-[12px] space-y-0.5 overflow-y-auto custom-scrollbar"
              onClick={() => inputRef.current?.focus()}
            >
              {/* System logs */}
              {logs
                .filter((log) => log.type !== "reasoning")
                .map((log, i) => (
                  <div key={`log-${i}`} className="flex gap-2 leading-5">
                    <span className="text-white/20 shrink-0">[{log.time}]</span>
                    <span
                      className={
                        log.type === "success"
                          ? "text-[#00c896]"
                          : log.type === "error"
                          ? "text-[#f14c4c]"
                          : "text-[#cccccc]"
                      }
                    >
                      {log.type === "success" && "✓ "}
                      {log.type === "error" && "✕ "}
                      {log.msg}
                    </span>
                  </div>
                ))}

              {/* Command history */}
              {commandHistory.map((line, i) => (
                <div
                  key={`cmd-${i}`}
                  className={`leading-5 ${
                    line.startsWith("$")
                      ? "text-[#00c896]"
                      : "text-white/50"
                  }`}
                >
                  {line}
                </div>
              ))}
            </div>

            {/* Command input */}
            <div className="flex items-center px-3 py-1.5 border-t border-white/5 bg-[#1e1e1e]">
              <span className="text-[#00c896] text-[12px] font-mono mr-1.5 select-none">
                $
              </span>
              <input
                ref={inputRef}
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                onKeyDown={handleCommand}
                disabled={isRunning}
                placeholder={isRunning ? "Running command..." : "Type a command..."}
                className="flex-1 bg-transparent text-[12px] font-mono text-white/80 placeholder:text-white/15 focus:outline-none disabled:opacity-50"
              />
            </div>
          </div>
        )}

        {panelTab === "output" && (
          <div className="flex-1 p-3 font-mono text-[12px] space-y-0.5 overflow-y-auto custom-scrollbar">
            {logs.map((log, i) => (
              <div key={i} className="flex gap-2 leading-5">
                <span className="text-white/20 shrink-0">[{log.time}]</span>
                <span
                  className={
                    log.type === "success"
                      ? "text-[#00c896]"
                      : log.type === "error"
                      ? "text-[#f14c4c]"
                      : log.type === "reasoning"
                      ? "text-amber-400/80"
                      : "text-[#cccccc]"
                  }
                >
                  {log.msg}
                </span>
              </div>
            ))}
            {logs.length === 0 && (
              <div className="text-white/20">No output yet.</div>
            )}
          </div>
        )}

        {panelTab === "problems" && (
          <div className="flex-1 p-3 text-xs text-white/30 overflow-y-auto custom-scrollbar">
            <div className="flex items-center gap-2 text-white/50 mb-2">
              <AlertCircle className="w-3.5 h-3.5 text-white/30" />
              <span>No problems detected in workspace.</span>
            </div>
          </div>
        )}

        {panelTab === "debug" && (
          <div className="flex-1 p-3 font-mono text-[12px] space-y-0.5 overflow-y-auto custom-scrollbar">
            {logs
              .filter((log) => log.type === "reasoning")
              .map((log, i) => (
                <div key={i} className="flex gap-2 items-start leading-5">
                  <span className="text-white/20 shrink-0">[{log.time}]</span>
                  <span className="text-amber-400/80 leading-relaxed">
                    ➤ {log.msg}
                  </span>
                </div>
              ))}
            {logs.filter((l) => l.type === "reasoning").length === 0 && (
              <div className="text-white/20">
                Debug console ready. AI reasoning will appear here.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
