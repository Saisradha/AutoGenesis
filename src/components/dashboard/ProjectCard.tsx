"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Code, Star, Edit2, Trash2, Archive, Copy,
  MoreVertical, Share2, CornerUpLeft, Clock, Info, ShieldAlert
} from "lucide-react";
import type { Project } from "@/types/project";
import { timeAgo } from "@/lib/timeAgo";

interface ProjectCardProps {
  project: Project;
  onStarToggle: (id: string, starred: boolean) => void;
  onRename: (project: Project) => void;
  onDuplicate: (id: string) => void;
  onArchiveToggle: (id: string, archived: boolean) => void;
  onSoftDeleteToggle?: (id: string, isDeleted: boolean) => void;
  onHardDelete?: (id: string) => void;
  onRestore?: (id: string) => void;
  onTagsUpdate?: (id: string, tags: string[]) => void;
}

export default function ProjectCard({
  project,
  onStarToggle,
  onRename,
  onDuplicate,
  onArchiveToggle,
  onSoftDeleteToggle,
  onHardDelete,
  onRestore,
  onTagsUpdate,
}: ProjectCardProps) {
  const router = useRouter();
  const [showMenu, setShowMenu] = useState(false);
  const [newTagInput, setNewTagInput] = useState("");
  const [showTagEditor, setShowTagEditor] = useState(false);

  const statusColors = {
    planning: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    generating: "bg-purple-500/10 text-purple-400 border-purple-500/20 animate-pulse",
    completed: "bg-[#00C896]/10 text-[#00C896] border-[#00C896]/20",
    failed: "bg-red-500/10 text-red-400 border-red-500/20",
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const tag = newTagInput.trim().toLowerCase().replace(/#/g, "");
    if (tag && onTagsUpdate && !project.tags.includes(tag)) {
      onTagsUpdate(project.id, [...project.tags, tag]);
    }
    setNewTagInput("");
  };

  const handleRemoveTag = (tagToRemove: string) => {
    if (onTagsUpdate) {
      onTagsUpdate(
        project.id,
        project.tags.filter((t) => t !== tagToRemove)
      );
    }
  };

  const handleOpen = () => {
    // If soft-deleted, do not open workspace
    if (project.deleted_at) return;
    router.push(`/workspace/${project.id}`);
  };

  return (
    <div
      className={`group relative rounded-2xl bg-white/[0.02] border p-5 flex flex-col gap-4 select-none hover:-translate-y-1 transition-all duration-300 ${
        project.is_starred
          ? "border-amber-400/20 hover:border-amber-400/40"
          : "border-white/[0.06] hover:border-white/[0.12]"
      }`}
      style={{
        boxShadow: "0 10px 30px rgba(0,0,0,0.2)",
      }}
    >
      {/* Star Ribbon / Badge for starred projects */}
      {project.is_starred && (
        <div className="absolute top-0 left-6 -translate-y-1/2 px-2.5 py-0.5 rounded-full bg-amber-400 text-black text-[9px] font-black uppercase tracking-wider shadow-md">
          Pinned
        </div>
      )}

      {/* Header Info */}
      <div className="flex items-start justify-between gap-3">
        <div onClick={handleOpen} className="cursor-pointer flex items-center gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-center shrink-0">
            {project.framework.toLowerCase().includes("next") ? (
              <span className="text-white text-xs font-bold font-mono">▲</span>
            ) : project.framework.toLowerCase().includes("react") ? (
              <span className="text-blue-400 text-sm">⚛️</span>
            ) : (
              <Code className="w-4 h-4 text-white/40" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white group-hover:text-[#00C896] truncate transition-colors leading-snug">
              {project.name}
            </h3>
            <div className="flex items-center gap-1.5 mt-1 text-[10px] text-white/30">
              <Clock className="w-3 h-3" />
              <span>Opened {timeAgo(project.last_opened_at || project.updated_at)}</span>
            </div>
          </div>
        </div>

        {/* Options actions */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => onStarToggle(project.id, !project.is_starred)}
            aria-label="Star Project"
            className={`p-1.5 rounded-lg hover:bg-white/5 transition-colors cursor-pointer ${
              project.is_starred ? "text-amber-400" : "text-white/20 hover:text-white/60"
            }`}
          >
            <Star className="w-3.5 h-3.5 fill-current" />
          </button>
          
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              aria-label="More Options"
              className="p-1.5 rounded-lg hover:bg-white/5 text-white/30 hover:text-white/80 transition-colors cursor-pointer"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>

            {showMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
                <div
                  className="absolute right-0 mt-1 w-44 rounded-xl bg-[#252526] border border-[#3c3c3c] overflow-hidden z-50 text-[11px] shadow-2xl p-1"
                  style={{
                    boxShadow: "0 15px 30px rgba(0,0,0,0.5)",
                  }}
                >
                  {project.deleted_at ? (
                    <>
                      <button
                        onClick={() => { setShowMenu(false); onRestore?.(project.id); }}
                        className="w-full px-2.5 py-2 text-left hover:bg-white/5 rounded-lg text-emerald-400 transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <CornerUpLeft className="w-3.5 h-3.5" />
                        <span>Restore Project</span>
                      </button>
                      <button
                        onClick={() => { setShowMenu(false); onHardDelete?.(project.id); }}
                        className="w-full px-2.5 py-2 text-left hover:bg-red-500/10 rounded-lg text-red-400 transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Permanently Delete</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => { setShowMenu(false); onRename(project); }}
                        className="w-full px-2.5 py-2 text-left hover:bg-white/5 rounded-lg text-white/60 hover:text-white transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Rename Workspace</span>
                      </button>
                      <button
                        onClick={() => { setShowMenu(false); onDuplicate(project.id); }}
                        className="w-full px-2.5 py-2 text-left hover:bg-white/5 rounded-lg text-white/60 hover:text-white transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Duplicate Workspace</span>
                      </button>
                      <button
                        onClick={() => { setShowMenu(false); onArchiveToggle(project.id, !project.is_archived); }}
                        className="w-full px-2.5 py-2 text-left hover:bg-white/5 rounded-lg text-white/60 hover:text-white transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        <span>{project.is_archived ? "Unarchive" : "Archive"} Project</span>
                      </button>
                      <button
                        onClick={() => { setShowMenu(false); setShowTagEditor(!showTagEditor); }}
                        className="w-full px-2.5 py-2 text-left hover:bg-white/5 rounded-lg text-white/60 hover:text-white transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5" />
                        <span>Edit Tags</span>
                      </button>
                      <div className="h-px bg-white/5 my-1" />
                      <button
                        onClick={() => { setShowMenu(false); onSoftDeleteToggle?.(project.id, true); }}
                        className="w-full px-2.5 py-2 text-left hover:bg-red-500/10 rounded-lg text-red-400 transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Move to Trash</span>
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Prompt / Description Preview */}
      <p onClick={handleOpen} className="cursor-pointer text-xs text-white/50 leading-relaxed min-h-[32px] line-clamp-2 flex-1">
        {project.description || project.prompt || "No prompt details configured for this workspace."}
      </p>

      {/* Tag editor & Tag Badges */}
      <div className="flex flex-col gap-2">
        {showTagEditor && onTagsUpdate && (
          <form onSubmit={handleAddTag} className="flex items-center gap-1">
            <input
              type="text"
              placeholder="Add tag (e.g. portfolio)"
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              className="text-[10px] px-2 py-1 rounded bg-white/5 border border-white/10 text-white placeholder:text-white/25 focus:outline-none focus:border-[#00C896]/40 flex-1"
            />
            <button
              type="button"
              onClick={() => setShowTagEditor(false)}
              className="text-[10px] px-2 py-1 rounded hover:bg-white/10 text-white/50 cursor-pointer"
            >
              Done
            </button>
          </form>
        )}
        
        {/* Tags mapping list */}
        {project.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {project.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.06] text-[9px] font-semibold text-white/40"
              >
                #{tag}
                {showTagEditor && (
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    className="hover:text-red-400 transition-colors cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Footer Info Row */}
      <div className="flex items-center justify-between border-t border-white/[0.04] pt-3.5 mt-auto">
        <span
          className={`px-2 py-0.5 rounded-full text-[9px] font-bold border uppercase tracking-wider ${
            statusColors[project.status]
          }`}
        >
          {project.status}
        </span>

        {project.deployed_url && (
          <a
            href={project.deployed_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 text-[10px] text-[#00C896] hover:underline"
          >
            <Share2 className="w-3 h-3" /> Live
          </a>
        )}
      </div>
    </div>
  );
}
