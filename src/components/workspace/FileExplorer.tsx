"use client";

import { useMemo, useState } from "react";
import {
  Folder, FileCode, ChevronRight, ChevronDown, Plus, Trash2,
  FileJson, FileText, FileImage, Braces, File,
} from "lucide-react";
import type { ProjectFile } from "@/types/file";

interface FileExplorerProps {
  files: ProjectFile[];
  activeFilePath: string | null;
  onFileSelect: (path: string) => void;
  onFileDelete: (fileId: string) => void;
  onFileCreate: (path: string) => void;
}

function getFileIcon(path: string) {
  const ext = path.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "tsx":
    case "ts":
      return <Braces className="w-4 h-4 text-blue-400" />;
    case "jsx":
    case "js":
      return <FileCode className="w-4 h-4 text-yellow-400" />;
    case "css":
    case "scss":
      return <FileCode className="w-4 h-4 text-pink-400" />;
    case "json":
      return <FileJson className="w-4 h-4 text-amber-400" />;
    case "md":
      return <FileText className="w-4 h-4 text-white/40" />;
    case "png":
    case "jpg":
    case "svg":
      return <FileImage className="w-4 h-4 text-green-400" />;
    case "html":
      return <FileCode className="w-4 h-4 text-orange-400" />;
    default:
      return <File className="w-4 h-4 text-white/30" />;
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

function TreeItem({
  node,
  depth,
  activeFilePath,
  expandedDirs,
  toggleDir,
  onFileSelect,
  onFileDelete,
}: {
  node: TreeNode;
  depth: number;
  activeFilePath: string | null;
  expandedDirs: Set<string>;
  toggleDir: (path: string) => void;
  onFileSelect: (path: string) => void;
  onFileDelete: (fileId: string) => void;
}) {
  const isExpanded = expandedDirs.has(node.path);
  const isActive = node.path === activeFilePath;
  const [showActions, setShowActions] = useState(false);

  if (node.isDir) {
    return (
      <div>
        <div
          className="flex items-center gap-1.5 py-1 px-2 rounded cursor-pointer hover:bg-white/5 text-sm text-white/60"
          style={{ paddingLeft: depth * 12 + 8 }}
          onClick={() => toggleDir(node.path)}
        >
          {isExpanded ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          )}
          <Folder
            className="w-4 h-4 shrink-0"
            style={{ color: isExpanded ? "#00C896" : "rgba(96,165,250,0.6)" }}
          />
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
            />
          ))}
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-1.5 py-1 px-2 rounded cursor-pointer group text-sm transition-colors"
      style={{
        paddingLeft: depth * 12 + 8,
        background: isActive ? "rgba(0,200,150,0.08)" : undefined,
        color: isActive ? "#00C896" : "rgba(255,255,255,0.5)",
        border: isActive ? "1px solid rgba(0,200,150,0.15)" : "1px solid transparent",
      }}
      onClick={() => onFileSelect(node.path)}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {getFileIcon(node.name)}
      <span className="truncate flex-1">{node.name}</span>
      {showActions && node.file && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onFileDelete(node.file!.id);
          }}
          className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-red-400 transition-all"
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
}: FileExplorerProps) {
  const tree = useMemo(() => buildTree(files), [files]);
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(() => {
    // Auto-expand top-level dirs
    const dirs = new Set<string>();
    tree.forEach((n) => {
      if (n.isDir) dirs.add(n.path);
    });
    return dirs;
  });
  const [newFileName, setNewFileName] = useState("");
  const [showNewFile, setShowNewFile] = useState(false);

  function toggleDir(path: string) {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function handleCreateFile() {
    const trimmed = newFileName.trim();
    if (!trimmed) return;
    onFileCreate(trimmed);
    setNewFileName("");
    setShowNewFile(false);
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
        <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">
          Explorer
        </span>
        <button
          onClick={() => setShowNewFile(!showNewFile)}
          title="New file"
          className="p-1 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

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
            placeholder="src/NewFile.tsx"
            className="w-full text-xs px-2 py-1.5 rounded bg-white/5 border border-white/10 text-white placeholder:text-white/25 focus:outline-none focus:border-[#00C896]/40"
          />
        </div>
      )}

      <div className="flex-1 overflow-y-auto py-1 custom-scrollbar">
        {files.length === 0 ? (
          <div className="px-4 py-8 text-center text-white/20 text-xs">
            No files yet. Generate a project to get started.
          </div>
        ) : (
          tree.map((node) => (
            <TreeItem
              key={node.path}
              node={node}
              depth={0}
              activeFilePath={activeFilePath}
              expandedDirs={expandedDirs}
              toggleDir={toggleDir}
              onFileSelect={onFileSelect}
              onFileDelete={onFileDelete}
            />
          ))
        )}
      </div>
    </div>
  );
}
