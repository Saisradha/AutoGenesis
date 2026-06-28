"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2, Sparkles, Terminal, AlertCircle, CheckCircle2,
  ArrowLeft, Code2, RotateCcw, WifiOff,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { getSocket, BACKEND_URL } from "@/lib/socket";
import { updateProjectStatus } from "@/lib/projects";
import type { Project } from "@/types/project";

type Stage = "idle" | "connecting" | "planning" | "coding" | "done" | "error";

interface GenerationResult {
  steps: string[];
  fileName: string;
  language: string;
  code: string;
}

export default function LiveWorkspace({ project }: { project: Project }) {
  const router = useRouter();
  const supabase = createClient();

  const [prompt, setPrompt] = useState(project.prompt ?? "");
  const [stage, setStage] = useState<Stage>("idle");
  const [logs, setLogs] = useState<string[]>([]);
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  // Tear down listeners (but keep the shared socket itself connected for
  // reuse elsewhere) when this view unmounts.
  useEffect(() => {
    const socket = getSocket();
    return () => {
      socket.off("generation-status");
      socket.off("generation-complete");
      socket.off("generation-error");
    };
  }, []);

  function appendLog(message: string) {
    setLogs((prev) => [...prev, message]);
  }

  async function handleGenerate() {
    const trimmed = prompt.trim();
    if (!trimmed) return;

    setResult(null);
    setErrorMessage(null);
    setLogs([]);
    setStage("connecting");

    const socket = getSocket();

    socket.off("generation-status");
    socket.off("generation-complete");
    socket.off("generation-error");

    socket.on("generation-status", (data: { stage: string; message: string }) => {
      setStage(data.stage === "coding" ? "coding" : "planning");
      appendLog(data.message);
    });

    socket.on("generation-complete", async (data: GenerationResult) => {
      setStage("done");
      appendLog(`Done. Generated ${data.fileName}.`);
      setResult(data);
      try {
        await updateProjectStatus(supabase, project.id, "completed");
      } catch {
        // Non-fatal — the generation itself still succeeded.
      }
    });

    socket.on("generation-error", async (data: { message: string }) => {
      setStage("error");
      setErrorMessage(data.message);
      appendLog(`Error: ${data.message}`);
      try {
        await updateProjectStatus(supabase, project.id, "failed");
      } catch {
        // Non-fatal.
      }
    });

    if (!socket.connected) {
      appendLog(`Connecting to ${BACKEND_URL}...`);
      socket.connect();
      socket.once("connect_error", () => {
        setStage("error");
        setErrorMessage(
          `Couldn't reach the generation backend at ${BACKEND_URL}. Make sure it's running.`
        );
        appendLog("Connection failed.");
      });
    }

    try {
      await updateProjectStatus(supabase, project.id, "generating");
    } catch {
      // Non-fatal — proceed with generation even if the status write fails.
    }

    appendLog(`Sending prompt: "${trimmed}"`);
    socket.emit("generate-project", { prompt: trimmed });
  }

  const isRunning = stage === "connecting" || stage === "planning" || stage === "coding";

  return (
    <div className="min-h-screen text-white" style={{ background: "#020e08" }}>
      <div className="border-b border-white/[0.06] px-6 py-4 flex items-center justify-between sticky top-0 z-10"
        style={{ background: "rgba(2,12,6,0.92)", backdropFilter: "blur(20px)" }}>
        <div className="flex items-center gap-4 min-w-0">
          <button
            onClick={() => router.push("/dashboard")}
            aria-label="Back to dashboard"
            className="p-2 rounded-lg hover:bg-white/5 transition-colors text-white/50"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-semibold text-white truncate">{project.name}</h1>
            <p className="text-xs text-white/35">{project.framework}</p>
          </div>
        </div>
        <span className="text-xs px-3 py-1 rounded-full border border-white/10 text-white/40 hidden sm:inline">
          {project.status}
        </span>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Prompt + controls */}
        <div className="flex flex-col gap-4">
          <label htmlFor="live-prompt" className="text-sm font-medium text-white/60">
            What do you want to build?
          </label>
          <textarea
            id="live-prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            disabled={isRunning}
            placeholder="A todo list app with drag-and-drop reordering..."
            className="w-full h-36 resize-none rounded-xl px-4 py-3 text-sm bg-white/[0.04] border border-white/[0.08] focus:outline-none focus:border-[#00C896]/40 disabled:opacity-60"
          />
          <button
            onClick={handleGenerate}
            disabled={isRunning || !prompt.trim()}
            className="btn-aurora-primary relative overflow-hidden px-5 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {isRunning ? "Generating..." : stage === "done" ? <><RotateCcw className="w-4 h-4" /> Regenerate</> : "Generate"}
          </button>
          <p className="text-xs text-white/30 leading-relaxed">
            This generates a short build plan and a single starter file using a real AI call.
            A full multi-file IDE, live sandboxed preview, and one-click deploy are on the roadmap
            but not part of this build yet.
          </p>

          {/* Logs */}
          <div className="mt-2 rounded-xl border border-white/[0.06] bg-black/30 p-4 font-mono text-xs text-white/50 h-48 overflow-y-auto">
            <div className="flex items-center gap-2 text-white/35 mb-2">
              <Terminal className="w-3.5 h-3.5" /> Agent Log
            </div>
            {logs.length === 0 && <p className="text-white/20">Logs will appear here once you click Generate.</p>}
            {logs.map((log, i) => (
              <div key={i} className="py-0.5">
                <span className="text-[#00C896]/60">›</span> {log}
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>

          {errorMessage && (
            <div className="flex items-start gap-2 text-sm text-red-400 bg-red-500/5 border border-red-500/15 rounded-xl p-3">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>
                {errorMessage}
                {errorMessage.includes("backend") && (
                  <span className="block text-red-400/60 mt-1">
                    <WifiOff className="w-3 h-3 inline mr-1" />
                    Run the backend with <code>npm run dev</code> inside <code>/backend</code>.
                  </span>
                )}
              </span>
            </div>
          )}
        </div>

        {/* Result */}
        <div className="flex flex-col gap-4">
          <span className="text-sm font-medium text-white/60 flex items-center gap-2">
            <Code2 className="w-4 h-4" /> Generated Output
          </span>
          {!result && (
            <div className="flex-1 flex items-center justify-center rounded-xl border border-dashed border-white/10 text-white/25 text-sm p-8 text-center">
              Your build plan and starter file will show up here.
            </div>
          )}
          {result && (
            <div className="rounded-xl border border-white/[0.08] overflow-hidden">
              <div className="px-4 py-3 border-b border-white/[0.06] bg-white/[0.02] flex items-center gap-2 text-sm text-white/70">
                <CheckCircle2 className="w-4 h-4 text-[#00C896]" />
                Build Plan
              </div>
              <ol className="p-4 space-y-2 text-sm text-white/55 list-decimal list-inside">
                {result.steps.map((step, i) => <li key={i}>{step}</li>)}
              </ol>
              <div className="px-4 py-3 border-y border-white/[0.06] bg-white/[0.02] text-sm text-white/70">
                {result.fileName}
              </div>
              <pre className="p-4 text-xs text-white/60 overflow-x-auto max-h-80 overflow-y-auto">
                <code>{result.code}</code>
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
