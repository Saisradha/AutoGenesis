"use client";

import { useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import { X, Loader2 } from "lucide-react";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center text-white/30">
      <Loader2 className="w-5 h-5 animate-spin mr-2" />
      Loading editor...
    </div>
  ),
});

interface CodeEditorProps {
  openFiles: Array<{ path: string; content: string; language: string }>;
  activeFilePath: string | null;
  onTabSelect: (path: string) => void;
  onTabClose: (path: string) => void;
  onContentChange: (path: string, content: string) => void;
  readOnly?: boolean;
}

function getMonacoLanguage(language: string): string {
  const map: Record<string, string> = {
    typescriptreact: "typescript",
    javascriptreact: "javascript",
    typescript: "typescript",
    javascript: "javascript",
    css: "css",
    html: "html",
    json: "json",
    markdown: "markdown",
    xml: "xml",
    yaml: "yaml",
    plaintext: "plaintext",
  };
  return map[language] || "plaintext";
}

function getFileIconColor(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "tsx":
    case "ts":
      return "#3b82f6";
    case "jsx":
    case "js":
      return "#eab308";
    case "css":
    case "scss":
      return "#ec4899";
    case "json":
      return "#f59e0b";
    case "md":
      return "rgba(255,255,255,0.4)";
    case "html":
      return "#f97316";
    default:
      return "rgba(255,255,255,0.3)";
  }
}

export default function CodeEditor({
  openFiles,
  activeFilePath,
  onTabSelect,
  onTabClose,
  onContentChange,
  readOnly = false,
}: CodeEditorProps) {
  const editorRef = useRef<unknown>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeFile = openFiles.find((f) => f.path === activeFilePath);

  const handleEditorDidMount = useCallback((editor: unknown, monaco: unknown) => {
    editorRef.current = editor;
    const m = monaco as {
      editor: {
        defineTheme: (name: string, themeData: unknown) => void;
        setTheme: (name: string) => void;
      };
    };

    // Custom deep green space theme for AutoGenesis
    m.editor.defineTheme("autogenesis-dark", {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "6a737d", fontStyle: "italic" },
        { token: "keyword", foreground: "00C896", fontStyle: "bold" },
        { token: "string", foreground: "6EFFC4" },
        { token: "number", foreground: "7C4DFF" },
        { token: "type", foreground: "6EFFC4" },
      ],
      colors: {
        "editor.background": "#060f09",
        "editor.foreground": "#e1e4e8",
        "editor.lineHighlightBackground": "#071510",
        "editorLineNumber.foreground": "rgba(255,255,255,0.15)",
        "editorLineNumber.activeForeground": "#00C896",
        "editor.selectionBackground": "rgba(0,200,150,0.18)",
        "editorCursor.foreground": "#00C896",
      },
    });

    m.editor.setTheme("autogenesis-dark");
  }, []);

  const handleEditorChange = useCallback(
    (value: string | undefined) => {
      if (!activeFilePath || value === undefined) return;

      // Debounce: save after 500ms of no typing
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        onContentChange(activeFilePath, value);
      }, 500);
    },
    [activeFilePath, onContentChange]
  );

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#060f09]">
      {/* Tabs */}
      <div className="h-10 bg-[#071510] border-b border-white/5 flex items-center overflow-x-auto custom-scrollbar">
        {openFiles.map((file) => {
          const isActive = file.path === activeFilePath;
          const fileName = file.path.split("/").pop() || file.path;
          return (
            <div
              key={file.path}
              className={`h-full px-4 flex items-center gap-2 text-xs font-medium border-r border-white/5 cursor-pointer shrink-0 ${
                isActive ? "bg-[#060f09]" : "text-white/40 hover:text-white/60 hover:bg-white/[0.02]"
              }`}
              style={
                isActive
                  ? {
                      color: "#00C896",
                      borderTop: "2px solid #00C896",
                    }
                  : { borderTop: "2px solid transparent" }
              }
              onClick={() => onTabSelect(file.path)}
            >
              <div
                className="w-2 h-2 rounded-full shrink-0"
                style={{ background: getFileIconColor(file.path) }}
              />
              <span className="truncate max-w-[120px]">{fileName}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onTabClose(file.path);
                }}
                className="ml-1 opacity-30 hover:opacity-100 transition-opacity"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Editor */}
      <div className="flex-1 relative">
        {activeFile ? (
          <MonacoEditor
            height="100%"
            language={getMonacoLanguage(activeFile.language)}
            value={activeFile.content}
            onChange={handleEditorChange}
            onMount={handleEditorDidMount}
            theme="autogenesis-dark"
            options={{
              readOnly,
              minimap: { enabled: false },
              fontSize: 13,
              lineNumbers: "on",
              wordWrap: "on",
              tabSize: 2,
              scrollBeyondLastLine: false,
              renderWhitespace: "selection",
              bracketPairColorization: { enabled: true },
              automaticLayout: true,
              padding: { top: 12, bottom: 12 },
              fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
              fontLigatures: true,
              smoothScrolling: true,
              cursorBlinking: "smooth",
              cursorSmoothCaretAnimation: "on",
            }}
          />
        ) : (
          <div className="flex-1 h-full flex flex-col items-center justify-center text-white/20 text-sm gap-3">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center"
              style={{
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.06)",
              }}
            >
              <span className="text-2xl">📝</span>
            </div>
            <p>Select a file to edit</p>
            <p className="text-xs text-white/10">
              or generate a project from a prompt
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
