"use client";

import { useMemo, useState, useRef, useCallback, useEffect } from "react";
import {
  Folder,
  FolderOpen,
  RefreshCw,
  FileCode,
  ChevronRight,
  ChevronDown,
  Plus,
  Trash2,
  FileJson,
  FileText,
  File,
  Copy,
  Pencil,
  FolderPlus,
  ChevronsDownUp,
  ChevronsUpDown,
  FolderTree,
  ClipboardCopy,
  FileCode2,
} from "lucide-react";
import type { ProjectFile } from "@/types/file";

interface FileExplorerProps {
  files: ProjectFile[];
  activeFilePath: string | null;
  onFileSelect: (path: string) => void;
  onFileDelete: (fileId: string) => void;
  onFileCreate: (path: string) => void;
  onFileRename?: (fileId: string, newPath: string) => void;
  onFileDuplicate?: (fileId: string) => void;
  onFolderRename?: (path: string, name: string) => void;
  onRefresh?: () => void;
  projectName?: string;
  expandedDirs?: Set<string>;
  onToggleDir?: (path: string) => void;
}

function getFileIcon(path: string) {
  const ext = path.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "tsx":
      return <FileCode2 className="w-4 h-4 shrink-0" style={{ color: "#3b82f6" }} />;
    case "ts":
      return <FileCode2 className="w-4 h-4 shrink-0" style={{ color: "#3b82f6" }} />;
    case "jsx":
      return <FileCode className="w-4 h-4 shrink-0" style={{ color: "#61dafb" }} />;
    case "js":
      return <FileCode className="w-4 h-4 shrink-0" style={{ color: "#eab308" }} />;
    case "css":
    case "scss":
      return <FileCode className="w-4 h-4 shrink-0" style={{ color: "#ec4899" }} />;
    case "json":
      return <FileJson className="w-4 h-4 shrink-0" style={{ color: "#f59e0b" }} />;
    case "md":
      return <FileText className="w-4 h-4 shrink-0" style={{ color: "rgba(255,255,255,0.45)" }} />;
    case "html":
      return <FileCode className="w-4 h-4 shrink-0" style={{ color: "#f97316" }} />;
    case "py":
      return <FileCode className="w-4 h-4 shrink-0" style={{ color: "#3b82f6" }} />;
    case "java":
      return <FileCode className="w-4 h-4 shrink-0" style={{ color: "#ef4444" }} />;
    case "go":
      return <FileCode className="w-4 h-4 shrink-0" style={{ color: "#06b6d4" }} />;
    case "php":
      return <FileCode className="w-4 h-4 shrink-0" style={{ color: "#8b5cf6" }} />;
    case "yaml":
    case "yml":
      return <FileCode className="w-4 h-4 shrink-0" style={{ color: "#ef4444" }} />;
    case "xml":
    case "svg":
      return <FileCode className="w-4 h-4 shrink-0" style={{ color: "#f97316" }} />;
    case "sql":
      return <FileCode className="w-4 h-4 shrink-0" style={{ color: "#f59e0b" }} />;
    case "env":
      return <File className="w-4 h-4 shrink-0" style={{ color: "#eab308" }} />;
    case "txt":
      return <FileText className="w-4 h-4 shrink-0" style={{ color: "rgba(255,255,255,0.3)" }} />;
    default:
      return <File className="w-4 h-4 shrink-0" style={{ color: "rgba(255,255,255,0.3)" }} />;
  }
}

interface TreeNode {
  name: string;
  path: string;
  isDir: boolean;
  children: TreeNode[];
  file?: ProjectFile;
}

function buildTree(files: ProjectFile[]): TreeNode[] {
  const root: TreeNode[] = [];

  for (const file of files) {
    const parts = file.path.split("/");
    let current = root;

    for (let i = 0; i < parts.length; i++) {
      const name = parts[i];
      const isLast = i === parts.length - 1;
      const partPath = parts.slice(0, i + 1).join("/");

      let existing = current.find((n) => n.name === name);
      if (!existing) {
        existing = {
          name,
          path: partPath,
          isDir: !isLast,
          children: [],
          file: isLast ? file : undefined,
        };
        current.push(existing);
      }
      current = existing.children;
    }
  }

  // Sort: directories first, then files alphabetically
  function sortNodes(nodes: TreeNode[]) {
    nodes.sort((a, b) => {
      if (a.isDir && !b.isDir) return -1;
      if (!a.isDir && b.isDir) return 1;
      return a.name.localeCompare(b.name);
    });
    nodes.forEach((n) => sortNodes(n.children));
  }
  sortNodes(root);

  return root;
}

// Context menu component
function ContextMenu({
  x,
  y,
  isDir,
  onClose,
  onNewFile,
  onNewFolder,
  onRename,
  onDelete,
  onDuplicate,
  onCopyPath,
}: {
  x: number;
  y: number;
  isDir: boolean;
  onClose: () => void;
  onNewFile: () => void;
  onNewFolder: () => void;
  onRename: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onCopyPath: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  // Adjust position to stay within viewport
  const style: React.CSSProperties = {
    position: "fixed",
    left: x,
    top: y,
    zIndex: 200,
    minWidth: 180,
  };

  return (
    <div
      ref={menuRef}
      style={style}
      className="rounded-md py-1 text-xs overflow-hidden"
      onClick={onClose}
      onContextMenu={(e) => e.preventDefault()}
      role="menu"
    >
      <div
        className="rounded-md overflow-hidden"
        style={{
          backgroundColor: "#252526",
          border: "1px solid #454545",
          boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
        }}
      >
        <button
          onClick={onNewFile}
          className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-[#04395e] text-white/80 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-white/40" /> New File
        </button>
        <button
          onClick={onNewFolder}
          className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-[#04395e] text-white/80 cursor-pointer"
        >
          <FolderPlus className="w-3.5 h-3.5 text-white/40" /> New Folder
        </button>
        <div className="h-px bg-white/10 my-1" />
            <button
              onClick={onRename}
              className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-[#04395e] text-white/80 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-white/40" /> Rename
            </button>
        {!isDir && (
          <>
            <button
              onClick={onDuplicate}
              className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-[#04395e] text-white/80 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-white/40" /> Duplicate
            </button>
          </>
        )}
        <button
          onClick={onCopyPath}
          className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-[#04395e] text-white/80 cursor-pointer"
        >
          <ClipboardCopy className="w-3.5 h-3.5 text-white/40" /> Copy Path
        </button>
        {!isDir && (
          <>
            <div className="h-px bg-white/10 my-1" />
            <button
              onClick={onDelete}
              className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-[#04395e] text-red-400 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function TreeItem({
  node,
  depth,
  activeFilePath,
  expandedDirs,
  toggleDir,
  onFileSelect,
  onFileDelete,
  onFileRename,
  onFileDuplicate,
  onContextMenu,
  renamingPath,
  setRenamingPath,
  renameValue,
  setRenameValue,
  onRenameSubmit,
  dragOverPath,
  onDragStart,
  onDragOver,
  onDrop,
}: {
  node: TreeNode;
  depth: number;
  activeFilePath: string | null;
  expandedDirs: Set<string>;
  toggleDir: (path: string) => void;
  onFileSelect: (path: string) => void;
  onFileDelete: (fileId: string) => void;
  onFileRename?: (fileId: string, newPath: string) => void;
  onFileDuplicate?: (fileId: string) => void;
  onContextMenu: (e: React.MouseEvent, node: TreeNode) => void;
  renamingPath: string | null;
  setRenamingPath: (path: string | null) => void;
  renameValue: string;
  setRenameValue: (val: string) => void;
  onRenameSubmit: () => void;
  dragOverPath: string | null;
  onDragStart: (e: React.DragEvent, node: TreeNode) => void;
  onDragOver: (e: React.DragEvent, node: TreeNode) => void;
  onDrop: (e: React.DragEvent, node: TreeNode) => void;
}) {
  const isExpanded = expandedDirs.has(node.path);
  const isActive = node.path === activeFilePath;
  const isRenaming = renamingPath === node.path;
  const isDragOver = dragOverPath === node.path;

  if (node.isDir) {
    return (
      <div>
        <div
          className={`flex items-center gap-1.5 py-[3px] px-2 cursor-pointer hover:bg-white/[0.04] text-[13px] text-white/60 ${
            isDragOver ? "bg-[#04395e]/50" : ""
          }`}
          style={{ paddingLeft: depth * 12 + 8 }}
          onClick={() => toggleDir(node.path)}
          onContextMenu={(e) => onContextMenu(e, node)}
          onDragOver={(e) => onDragOver(e, node)}
          onDrop={(e) => onDrop(e, node)}
        >
          {isExpanded ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0 text-white/40" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-white/40" />
          )}
          {isExpanded ? (
            <FolderOpen className="w-4 h-4 shrink-0" style={{ color: "#dcb67a" }} />
          ) : (
            <Folder className="w-4 h-4 shrink-0" style={{ color: "#dcb67a" }} />
          )}
          <span className="truncate">{node.name}</span>
        </div>
        {isExpanded &&
          node.children.map((child) => (
            <TreeItem
              key={child.path}
              node={child}
              depth={depth + 1}
              activeFilePath={activeFilePath}
              expandedDirs={expandedDirs}
              toggleDir={toggleDir}
              onFileSelect={onFileSelect}
              onFileDelete={onFileDelete}
              onFileRename={onFileRename}
              onFileDuplicate={onFileDuplicate}
              onContextMenu={onContextMenu}
              renamingPath={renamingPath}
              setRenamingPath={setRenamingPath}
              renameValue={renameValue}
              setRenameValue={setRenameValue}
              onRenameSubmit={onRenameSubmit}
              dragOverPath={dragOverPath}
              onDragStart={onDragStart}
              onDragOver={onDragOver}
              onDrop={onDrop}
            />
          ))}
      </div>
    );
  }

  return (
    <div
      draggable
      className={`flex items-center gap-1.5 py-[3px] px-2 cursor-pointer group text-[13px] transition-colors ${
        isActive
          ? "bg-[#0F5132]/30 text-[#22C55E] font-medium border-l-2 border-[#0F5132]"
          : "text-white/70 hover:bg-white/[0.06]"
      } ${isDragOver ? "bg-[#0F5132]/40" : ""}`}
      style={{ paddingLeft: depth * 12 + 20 }}
      onClick={() => onFileSelect(node.path)}
      onContextMenu={(e) => onContextMenu(e, node)}
      onDoubleClick={() => {
        if (onFileRename && node.file) {
          setRenamingPath(node.path);
          setRenameValue(node.name);
        }
      }}
      onDragStart={(e) => onDragStart(e, node)}
      onDragOver={(e) => onDragOver(e, node)}
      onDrop={(e) => onDrop(e, node)}
    >
      {getFileIcon(node.name)}
      {isRenaming ? (
        <input
          autoFocus
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onRenameSubmit();
            if (e.key === "Escape") setRenamingPath(null);
          }}
          onBlur={onRenameSubmit}
          className="flex-1 text-xs px-1 py-0 bg-[#3c3c3c] border border-[#007acc] text-white focus:outline-none rounded-sm"
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <span className="truncate flex-1">{node.name}</span>
      )}
      {!isRenaming && node.file && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onFileDelete(node.file!.id);
          }}
          className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-red-400 transition-all cursor-pointer"
          title="Delete file"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

export default function FileExplorer({
  files,
  activeFilePath,
  onFileSelect,
  onFileDelete,
  onFileCreate,
  onFileRename,
  onFileDuplicate,
  onFolderRename, onRefresh,
  projectName,
  expandedDirs: externalExpandedDirs,
  onToggleDir,
}: FileExplorerProps) {
  const tree = useMemo(() => buildTree(files), [files]);

  // Use external expanded dirs if provided, otherwise manage locally
  const [localExpandedDirs, setLocalExpandedDirs] = useState<Set<string>>(() => {
    const dirs = new Set<string>();
    tree.forEach((n) => {
      if (n.isDir) dirs.add(n.path);
    });
    return dirs;
  });

  const expandedDirs = externalExpandedDirs || localExpandedDirs;

  const [newFileName, setNewFileName] = useState("");
  const [showNewFile, setShowNewFile] = useState(false);
  const [isNewFolder, setIsNewFolder] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    node: TreeNode;
  } | null>(null);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [dragOverPath, setDragOverPath] = useState<string | null>(null);
  const [filterQuery, setFilterQuery] = useState("");

  function toggleDir(path: string) {
    if (onToggleDir) {
      onToggleDir(path);
    } else {
      setLocalExpandedDirs((prev) => {
        const next = new Set(prev);
        if (next.has(path)) next.delete(path);
        else next.add(path);
        return next;
      });
    }
  }

  function collapseAll() {
    if (onToggleDir) {
      // Signal parent to collapse all
      expandedDirs.forEach((dir) => onToggleDir!(dir));
    } else {
      setLocalExpandedDirs(new Set());
    }
  }

  function expandAll() {
    const allDirs = new Set<string>();
    function collect(nodes: TreeNode[]) {
      nodes.forEach((n) => {
        if (n.isDir) {
          allDirs.add(n.path);
          collect(n.children);
        }
      });
    }
    collect(tree);

    if (onToggleDir) {
      allDirs.forEach((dir) => {
        if (!expandedDirs.has(dir)) onToggleDir!(dir);
      });
    } else {
      setLocalExpandedDirs(allDirs);
    }
  }

  function handleCreateFile() {
    const trimmed = newFileName.trim();
    if (!trimmed) return;

    if (isNewFolder) {
      // Create a placeholder file inside the folder to create the folder
      onFileCreate(`${trimmed}/.gitkeep`);
    } else {
      onFileCreate(trimmed);
    }
    setNewFileName("");
    setShowNewFile(false);
  }

  function handleContextMenu(e: React.MouseEvent, node: TreeNode) {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, node });
  }

  function handleRenameSubmit() {
    if (renamingPath && renameValue.trim() && onFileRename) {
      const node = findNode(tree, renamingPath);
      if (node?.file) {
        const dirPath = node.path.includes("/")
          ? node.path.slice(0, node.path.lastIndexOf("/") + 1)
          : "";
        const newPath = dirPath + renameValue.trim();
        onFileRename(node.file.id, newPath);
      }
    }
    setRenamingPath(null);
  }

  function findNode(nodes: TreeNode[], path: string): TreeNode | null {
    for (const n of nodes) {
      if (n.path === path) return n;
      const found = findNode(n.children, path);
      if (found) return found;
    }
    return null;
  }

  // Drag and Drop
  function handleDragStart(e: React.DragEvent, node: TreeNode) {
    e.dataTransfer.setData("text/plain", node.path);
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(e: React.DragEvent, node: TreeNode) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (node.isDir) {
      setDragOverPath(node.path);
    }
  }

  function handleDrop(e: React.DragEvent, targetNode: TreeNode) {
    e.preventDefault();
    setDragOverPath(null);

    const sourcePath = e.dataTransfer.getData("text/plain");
    if (!sourcePath || !targetNode.isDir) return;

    const sourceNode = findNode(tree, sourcePath);
    if (!sourceNode?.file || !onFileRename) return;

    const fileName = sourcePath.split("/").pop()!;
    const newPath = `${targetNode.path}/${fileName}`;

    if (newPath !== sourcePath) {
      onFileRename(sourceNode.file.id, newPath);
    }
  }

  // Filter tree if search query is active
  const filteredTree = useMemo(() => {
    if (!filterQuery.trim()) return tree;

    function filterNodes(nodes: TreeNode[]): TreeNode[] {
      return nodes
        .map((node) => {
          if (node.isDir) {
            const filteredChildren = filterNodes(node.children);
            if (filteredChildren.length > 0) {
              return { ...node, children: filteredChildren };
            }
            return null;
          }
          if (
            node.name.toLowerCase().includes(filterQuery.toLowerCase())
          ) {
            return node;
          }
          return null;
        })
        .filter(Boolean) as TreeNode[];
    }

    return filterNodes(tree);
  }, [tree, filterQuery]);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Explorer Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
        <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">
          {projectName || "Explorer"}
        </span>
        <div className="flex gap-0.5">
          {onRefresh && <button title="Refresh files" className="p-1 text-white/50 hover:text-white" onClick={onRefresh}><RefreshCw size={14}/></button>}
          <button
            onClick={() => {
              setShowNewFile(true);
              setIsNewFolder(false);
            }}
            title="New file"
            className="p-1 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              setShowNewFile(true);
              setIsNewFolder(true);
            }}
            title="New folder"
            className="p-1 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={collapseAll}
            title="Collapse All"
            className="p-1 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors cursor-pointer"
          >
            <ChevronsDownUp className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={expandAll}
            title="Expand All"
            className="p-1 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors cursor-pointer"
          >
            <ChevronsUpDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* New file input */}
      {showNewFile && (
        <div className="px-3 py-2 border-b border-white/5">
          <input
            autoFocus
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleCreateFile();
              if (e.key === "Escape") setShowNewFile(false);
            }}
            placeholder={
              isNewFolder ? "folder/path" : "src/NewFile.tsx"
            }
            className="w-full text-xs px-2 py-1.5 rounded bg-[#3c3c3c] border border-white/10 text-white placeholder:text-white/25 focus:outline-none focus:border-[#007acc]"
          />
        </div>
      )}

      {/* Filter */}
      {files.length > 10 && (
        <div className="px-3 py-1.5 border-b border-white/5">
          <input
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filter files..."
            className="w-full text-[11px] px-2 py-1 rounded bg-[#3c3c3c] border border-white/10 text-white placeholder:text-white/25 focus:outline-none focus:border-[#007acc]/50"
          />
        </div>
      )}

      {/* Tree */}
      <div
        className="flex-1 overflow-y-auto py-1 custom-scrollbar"
        onDragLeave={() => setDragOverPath(null)}
      >
        {files.length === 0 ? (
          <div className="px-4 py-8 text-center text-white/20 text-xs space-y-2">
            <FolderTree className="w-6 h-6 mx-auto text-white/10" />
            <p>No files yet.</p>
            <p className="text-[10px]">Generate a project or create files to get started.</p>
          </div>
        ) : (
          filteredTree.map((node) => (
            <TreeItem
              key={node.path}
              node={node}
              depth={0}
              activeFilePath={activeFilePath}
              expandedDirs={expandedDirs}
              toggleDir={toggleDir}
              onFileSelect={onFileSelect}
              onFileDelete={onFileDelete}
              onFileRename={onFileRename}
              onFileDuplicate={onFileDuplicate}
              onContextMenu={handleContextMenu}
              renamingPath={renamingPath}
              setRenamingPath={setRenamingPath}
              renameValue={renameValue}
              setRenameValue={setRenameValue}
              onRenameSubmit={handleRenameSubmit}
              dragOverPath={dragOverPath}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
            />
          ))
        )}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          isDir={contextMenu.node.isDir}
          onClose={() => setContextMenu(null)}
          onNewFile={() => {
            setIsNewFolder(false);
            setShowNewFile(true);
            setNewFileName(
              contextMenu.node.isDir ? `${contextMenu.node.path}/` : ""
            );
          }}
          onNewFolder={() => {
            setIsNewFolder(true);
            setShowNewFile(true);
            setNewFileName(
              contextMenu.node.isDir ? `${contextMenu.node.path}/` : ""
            );
          }}
          onRename={() => {
            if (contextMenu.node.isDir) {
              const name = window.prompt("Rename folder", contextMenu.node.name)?.trim();
              if (name && name !== contextMenu.node.name) onFolderRename?.(contextMenu.node.path, name);
            } else if (contextMenu.node.file) {
              setRenamingPath(contextMenu.node.path);
              setRenameValue(contextMenu.node.name);
            }
          }}
          onDelete={() => {
            if (contextMenu.node.file) {
              onFileDelete(contextMenu.node.file.id);
            }
          }}
          onDuplicate={() => {
            if (contextMenu.node.file && onFileDuplicate) {
              onFileDuplicate(contextMenu.node.file.id);
            }
          }}
          onCopyPath={() => {
            navigator.clipboard.writeText(contextMenu.node.path);
          }}
        />
      )}
    </div>
  );
}
