"use client";

import { useRef, useCallback, useState, useEffect } from "react";
import dynamic from "next/dynamic";
import {
  X,
  Loader2,
  Pin,
  PinOff,
  MoreHorizontal,
  Keyboard,
  FileCode,
  Command,
} from "lucide-react";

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
  pinnedTabs?: string[];
  onPinTab?: (path: string) => void;
  onUnpinTab?: (path: string) => void;
  onCursorChange?: (line: number, column: number) => void;
  dirtyFiles?: Set<string>;
  location?: { path: string; line: number };
  minimapEnabled?: boolean;
  wordWrap?: boolean;
  editorTheme?: string;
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
    python: "python",
    java: "java",
    go: "go",
    php: "php",
    sql: "sql",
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
    case "py":
      return "#3b82f6";
    case "go":
      return "#06b6d4";
    case "java":
      return "#ef4444";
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
  pinnedTabs = [],
  onPinTab,
  onUnpinTab,
  onCursorChange,
  dirtyFiles,
  location,
  minimapEnabled = true,
  wordWrap = true,
  editorTheme = "autogenesis-dark",
}: CodeEditorProps) {
  const [editor, setEditor] = useState<import("monaco-editor").editor.IStandaloneCodeEditor | null>(null);
  useEffect(() => {
    if (!editor || !location || location.path !== activeFilePath) return;
    editor.setPosition({ lineNumber: location.line, column: 1 });
    editor.revealLineInCenter(location.line);
  }, [editor, activeFilePath, location]);
  const monacoRef = useRef<unknown>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [tabContextMenu, setTabContextMenu] = useState<{
    x: number;
    y: number;
    path: string;
  } | null>(null);
  const [draggedTab, setDraggedTab] = useState<string | null>(null);

  const activeFile = openFiles.find((f) => f.path === activeFilePath);

  // Sort tabs: pinned first, then unpinned
  const sortedFiles = [...openFiles].sort((a, b) => {
    const aPin = pinnedTabs.includes(a.path) ? 0 : 1;
    const bPin = pinnedTabs.includes(b.path) ? 0 : 1;
    return aPin - bPin;
  });

  const handleEditorDidMount = useCallback(
    (editor: unknown, monaco: unknown) => {
      setEditor(editor as import("monaco-editor").editor.IStandaloneCodeEditor);
      monacoRef.current = monaco;

      const m = monaco as {
        editor: {
          defineTheme: (name: string, themeData: unknown) => void;
          setTheme: (name: string) => void;
        };
      };

      // Custom dark AI theme for AutoGenesis
      m.editor.defineTheme("autogenesis-dark", {
        base: "vs-dark",
        inherit: true,
        rules: [
          { token: "comment", foreground: "64748b", fontStyle: "italic" },
          { token: "keyword", foreground: "22C55E", fontStyle: "bold" },
          { token: "string", foreground: "38bdf8" },
          { token: "number", foreground: "c084fc" },
          { token: "type", foreground: "22C55E" },
          { token: "function", foreground: "818cf8" },
          { token: "variable", foreground: "cbd5e1" },
          { token: "constant", foreground: "a855f7" },
        ],
        colors: {
          "editor.background": "#050F0A",
          "editor.foreground": "#cbd5e1",
          "editor.lineHighlightBackground": "#0B1712",
          "editorLineNumber.foreground": "#64748b",
          "editorLineNumber.activeForeground": "#22C55E",
          "editor.selectionBackground": "#142019",
          "editorCursor.foreground": "#22C55E",
          "editorGutter.background": "#0B1712",
          "minimap.background": "#050F0A",
          "editor.findMatchBackground": "#0F513266",
          "editor.findMatchHighlightBackground": "#22C55E33",
          "editorBracketMatch.background": "#22C55E1a",
          "editorBracketMatch.border": "#22C55E55",
        },
      });

      m.editor.setTheme(editorTheme);

      // Track cursor position
      const ed = editor as {
        onDidChangeCursorPosition: (
          cb: (e: { position: { lineNumber: number; column: number } }) => void
        ) => void;
      };

      ed.onDidChangeCursorPosition((e) => {
        if (onCursorChange) {
          onCursorChange(e.position.lineNumber, e.position.column);
        }
      });
    },
    [editorTheme, onCursorChange]
  );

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

  // Close context menu on click outside
  useEffect(() => {
    if (!tabContextMenu) return;
    function handleClick() {
      setTabContextMenu(null);
    }
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [tabContextMenu]);

  // Tab drag and drop handlers
  const handleTabDragStart = (e: React.DragEvent, path: string) => {
    setDraggedTab(path);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleTabDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleTabDrop = (e: React.DragEvent, targetPath: string) => {
    e.preventDefault();
    setDraggedTab(null);
    // Tab reordering would require parent state management
    // For now the drag visual feedback is shown
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#030e08]/60 backdrop-blur-md">
      {/* Tabs */}
      <div className="h-[35px] bg-[#06180f]/80 backdrop-blur-md border-b border-white/10 flex items-center overflow-x-auto custom-scrollbar shrink-0">
        {sortedFiles.map((file) => {
          const isActive = file.path === activeFilePath;
          const fileName = file.path.split("/").pop() || file.path;
          const isPinned = pinnedTabs.includes(file.path);
          const isDirty = dirtyFiles?.has(file.path);

          return (
            <div
              key={file.path}
              draggable
              className={`h-full px-3 flex items-center gap-1.5 text-[13px] cursor-pointer shrink-0 border-r border-white/5 group transition-colors ${
                isActive
                  ? "bg-[#00C896]/15 text-[#22C55E] font-semibold border-b-2 border-[#22C55E]"
                  : "bg-[#06180f]/50 text-[#94A3B8] hover:text-[#CBD5E1] hover:bg-[#00C896]/10"
              }`}
              style={{
                borderTop: isActive
                  ? "2px solid #0F5132"
                  : "2px solid transparent",
              }}
              onClick={() => onTabSelect(file.path)}
              onContextMenu={(e) => {
                e.preventDefault();
                setTabContextMenu({ x: e.clientX, y: e.clientY, path: file.path });
              }}
              onDragStart={(e) => handleTabDragStart(e, file.path)}
              onDragOver={handleTabDragOver}
              onDrop={(e) => handleTabDrop(e, file.path)}
            >
              {isPinned && (
                <Pin className="w-2.5 h-2.5 text-white/30 shrink-0" />
              )}
              <div
                className="w-2 h-2 rounded-full shrink-0"
                style={{ background: getFileIconColor(file.path) }}
              />
              <span className="truncate max-w-[120px]">{fileName}</span>
              {isDirty && (
                <div className="w-2 h-2 rounded-full bg-white/60 shrink-0" />
              )}
              {!isPinned && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onTabClose(file.path);
                  }}
                  className="ml-0.5 opacity-0 group-hover:opacity-100 hover:bg-white/10 rounded p-0.5 transition-opacity cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Tab Context Menu */}
      {tabContextMenu && (
        <div
          className="fixed z-[100] rounded-xl py-1 text-xs border border-teal-950/40 bg-[#06180f] shadow-2xl"
          style={{
            left: tabContextMenu.x,
            top: tabContextMenu.y,
            boxShadow: "0 10px 30px rgba(0,0,0,0.6)",
            minWidth: 160,
          }}
        >
          {pinnedTabs.includes(tabContextMenu.path) ? (
            <button
              onClick={() => {
                onUnpinTab?.(tabContextMenu.path);
                setTabContextMenu(null);
              }}
              className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-teal-500/10 hover:text-[#00C896] text-white/80 cursor-pointer"
            >
              <PinOff className="w-3.5 h-3.5 text-white/40" /> Unpin Tab
            </button>
          ) : (
            <button
              onClick={() => {
                onPinTab?.(tabContextMenu.path);
                setTabContextMenu(null);
              }}
              className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-teal-500/10 hover:text-[#00C896] text-white/80 cursor-pointer"
            >
              <Pin className="w-3.5 h-3.5 text-white/40" /> Pin Tab
            </button>
          )}
          <button
            onClick={() => {
              onTabClose(tabContextMenu.path);
              setTabContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-teal-500/10 hover:text-[#00C896] text-white/80 cursor-pointer"
          >
            <X className="w-3.5 h-3.5 text-white/40" /> Close
          </button>
          <button
            onClick={() => {
              openFiles.forEach((f) => {
                if (f.path !== tabContextMenu.path) onTabClose(f.path);
              });
              setTabContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-teal-500/10 hover:text-[#00C896] text-white/80 cursor-pointer"
          >
            <X className="w-3.5 h-3.5 text-white/40" /> Close Others
          </button>
          <button
            onClick={() => {
              openFiles.forEach((f) => onTabClose(f.path));
              setTabContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-teal-500/10 hover:text-[#00C896] text-white/80 cursor-pointer"
          >
            <X className="w-3.5 h-3.5 text-white/40" /> Close All
          </button>
        </div>
      )}

      {/* Editor */}
      <div className="flex-1 relative">
        {activeFile ? (
          <MonacoEditor
            height="100%"
            language={getMonacoLanguage(activeFile.language)}
            value={activeFile.content}
            onChange={handleEditorChange}
            beforeMount={(monaco) => {
              monaco.editor.defineTheme("autogenesis-dark", {
                base: "vs-dark",
                inherit: true,
                rules: [],
                colors: {
                  "editor.background": "#050F0A",
                  "editorGutter.background": "#050F0A",
                  "minimap.background": "#050F0A",
                  "lineHighlightBackground": "#00C89615",
                },
              });
            }}
            onMount={handleEditorDidMount}
            theme={editorTheme || "autogenesis-dark"}
            options={{
              readOnly,
              minimap: { enabled: minimapEnabled },
              fontSize: 13,
              lineNumbers: "on",
              wordWrap: wordWrap ? "on" : "off",
              tabSize: 2,
              scrollBeyondLastLine: false,
              renderWhitespace: "selection",
              bracketPairColorization: { enabled: true },
              automaticLayout: true,
              padding: { top: 12, bottom: 12 },
              fontFamily:
                "'JetBrains Mono', 'Fira Code', 'Cascadia Code', 'Consolas', monospace",
              fontLigatures: true,
              smoothScrolling: true,
              cursorBlinking: "smooth",
              cursorSmoothCaretAnimation: "on",
              folding: true,
              foldingStrategy: "indentation",
              showFoldingControls: "mouseover",
              formatOnPaste: true,
              formatOnType: false,
              suggestOnTriggerCharacters: true,
              acceptSuggestionOnCommitCharacter: true,
              snippetSuggestions: "inline",
              quickSuggestions: true,
              renderLineHighlight: "line",
              scrollbar: {
                verticalScrollbarSize: 10,
                horizontalScrollbarSize: 10,
              },
              overviewRulerBorder: false,
              hideCursorInOverviewRuler: true,
              guides: {
                bracketPairs: true,
                indentation: true,
              },
            }}
          />
        ) : (
          // Welcome screen
          <div className="flex-1 h-full flex flex-col items-center justify-center text-white/20 text-sm gap-6">
            <div className="text-center space-y-3">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto"
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                <FileCode className="w-7 h-7 text-white/15" />
              </div>
              <h3 className="text-base text-white/30 font-medium">
                AutoGenesis Workspace
              </h3>
              <p className="text-xs text-white/15 max-w-xs">
                Open a file from the explorer or use keyboard shortcuts
              </p>
            </div>

            <div className="space-y-2 text-xs text-white/15">
              <div className="flex items-center gap-3">
                <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-white/30 text-[10px]">
                  Ctrl+P
                </kbd>
                <span>Quick Open File</span>
              </div>
              <div className="flex items-center gap-3">
                <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-white/30 text-[10px]">
                  Ctrl+Shift+F
                </kbd>
                <span>Search in Project</span>
              </div>
              <div className="flex items-center gap-3">
                <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-white/30 text-[10px]">
                  Ctrl+B
                </kbd>
                <span>Toggle Sidebar</span>
              </div>
              <div className="flex items-center gap-3">
                <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-white/30 text-[10px]">
                  Ctrl+`
                </kbd>
                <span>Toggle Terminal</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
