"use client";

import { motion } from "framer-motion";
import {
  GitBranch as Github,
  GitBranch,
  GitPullRequest,
  Plus,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  RefreshCw,
  FolderGit2,
} from "lucide-react";
import { useState, useEffect, useCallback } from "react";

interface GitHubViewProps {
  projectId: string;
}

interface OpenPullRequest {
  number: number;
  title: string;
  draft: boolean;
  head: string;
  base: string;
}

function RepositoryPullRequests({ owner, repo }: { owner: string; repo: string }) {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pulls, setPulls] = useState<OpenPullRequest[]>([]);
  const [error, setError] = useState("");
  const repositoryUrl = `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

  async function toggleList() {
    setExpanded(!expanded);
    if (expanded) return;
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ action: "open_prs", owner, repo });
      const response = await fetch(`/api/github?${query}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load pull requests.");
      setPulls(data.pulls);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load pull requests.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="border-t border-white/10 pt-2 text-xs">
      <button type="button" aria-expanded={expanded} disabled={loading} onClick={toggleList}
        className="flex items-center gap-2 py-1 text-purple-300">
        <GitPullRequest className="size-4" /> {expanded ? "Hide pull requests" : "View open pull requests"}
      </button>
      {expanded && (
        <div aria-live="polite" className="mt-2 space-y-2">
          {loading ? <p>Loading pull requests…</p> : error ? <p>{error}</p> : pulls.length === 0 ? (
            <p>No open pull requests.</p>
          ) : (
            <>
              <ul className="space-y-2">
                {pulls.map(pr => (
                  <li key={pr.number}>
                    <a href={`${repositoryUrl}/pull/${pr.number}`} target="_blank" rel="noopener noreferrer" className="text-purple-300 hover:underline">
                      #{pr.number} {pr.title}
                    </a>
                    <p className="break-words text-white/60">{pr.draft && "Draft · "}{pr.head} → {pr.base}</p>
                  </li>
                ))}
              </ul>
              {pulls.length === 10 && <a href={`${repositoryUrl}/pulls`} target="_blank" rel="noopener noreferrer" className="text-purple-300 hover:underline">View all on GitHub</a>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function GitHubView({ projectId }: GitHubViewProps) {
  const [repos, setRepos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // New Repo Form
  const [isCreatingRepo, setIsCreatingRepo] = useState(false);
  const [repoName, setRepoName] = useState("");
  const [repoDesc, setRepoDesc] = useState("");
  const [isPrivate, setIsPrivate] = useState(true);

  // PR Form
  const [isCreatingPR, setIsCreatingPR] = useState(false);
  const [prOwner, setPrOwner] = useState("");
  const [prRepo, setPrRepo] = useState("");
  const [prTitle, setPrTitle] = useState("");
  const [prBody, setPrBody] = useState("");
  const [headBranch, setHeadBranch] = useState("feat/autogenesis-update");
  const [baseBranch, setBaseBranch] = useState("main");
  const [submitting, setSubmitting] = useState(false);

  const fetchRepos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/github?action=repos");
      if (res.ok) {
        const data = await res.json();
        setRepos(data.repos || []);
      }
    } catch (e) {
      console.warn("Fetch repos error:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchRepos();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchRepos]);

  const handleCreateRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoName) return;
    setSubmitting(true);
    setStatusMsg(null);

    try {
      const res = await fetch("/api/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_repo",
          name: repoName,
          description: repoDesc,
          isPrivate,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setStatusMsg(`Created repository ${data.repo?.full_name || repoName} on your GitHub account!`);
        setIsCreatingRepo(false);
        setRepoName("");
        setRepoDesc("");
        fetchRepos();
      } else {
        const err = await res.json();
        setStatusMsg(`Error: ${err.error}`);
      }
    } catch (err: any) {
      setStatusMsg(`Error: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePR = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prOwner || !prRepo || !prTitle) return;
    setSubmitting(true);
    setStatusMsg(null);

    try {
      const res = await fetch("/api/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_pr",
          owner: prOwner,
          repo: prRepo,
          title: prTitle,
          prBody,
          headBranch,
          baseBranch: baseBranch.trim(),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setStatusMsg(`Created Pull Request #${data.pr?.number} on GitHub! ${data.pr?.html_url || ""}`);
        setIsCreatingPR(false);
        setPrTitle("");
        setPrBody("");
      } else {
        const err = await res.json();
        setStatusMsg(`Error: ${err.error}`);
      }
    } catch (err: any) {
      setStatusMsg(`Error: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-[#050a0f] text-white font-sans overflow-hidden">
      {/* Top Header */}
      <div className="p-4 border-b border-white/10 bg-white/[0.02] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-[#0099ff] p-0.5 flex items-center justify-center">
            <div className="w-full h-full bg-[#080d14] rounded-[10px] flex items-center justify-center">
              <Github className="w-5 h-5 text-purple-400" />
            </div>
          </div>
          <div>
            <h2 className="text-sm font-extrabold tracking-wide text-white">GitHub Integration Hub</h2>
            <p className="text-xs text-white/40">Manage Repositories, Branches, Commits &amp; Pull Requests</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchRepos}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-colors cursor-pointer border-none"
            title="Refresh Repositories"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setIsCreatingPR(true);
              setIsCreatingRepo(false);
            }}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs cursor-pointer flex items-center gap-2 border-none transition-all"
          >
            <GitPullRequest className="w-4 h-4 text-purple-400" /> Create Pull Request
          </button>
          <button
            onClick={() => {
              setIsPrivate(true);
              setIsCreatingRepo(true);
              setIsCreatingPR(false);
            }}
            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs cursor-pointer flex items-center gap-2 border-none shadow-[0_0_15px_rgba(147,51,234,0.3)] transition-all"
          >
            <Plus className="w-4 h-4" /> Create Repository
          </button>
        </div>
      </div>

      {/* Main Body */}
      <div className="flex-1 p-6 overflow-y-auto space-y-6">
        {statusMsg && (
          <div className={`p-4 rounded-2xl border text-xs font-medium ${statusMsg.startsWith("Error") ? "bg-red-500/10 text-red-300 border-red-500/20" : "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"}`}>
            {statusMsg}
          </div>
        )}

        {/* Create Repo Form */}
        {isCreatingRepo && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleCreateRepo}
            className="p-5 rounded-2xl bg-[#0d131f] border border-purple-500/30 space-y-4 shadow-2xl"
          >
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-purple-400" /> Create New GitHub Repository
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-white/40 mb-1 text-[11px]">Repository Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. my-awesome-saas-app"
                  value={repoName}
                  onChange={(e) => setRepoName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-purple-400"
                />
              </div>

              <div>
                <label className="block text-white/40 mb-1 text-[11px]">Description</label>
                <input
                  type="text"
                  placeholder="Generated by AutoGenesis AI"
                  value={repoDesc}
                  onChange={(e) => setRepoDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="priv-check"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="w-4 h-4 accent-purple-500 cursor-pointer"
              />
              <label htmlFor="priv-check" className="text-xs text-white/80 cursor-pointer">
                Private Repository
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreatingRepo(false)}
                className="px-4 py-2 rounded-xl bg-white/5 text-white/60 text-xs font-bold border-none cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-2 border-none cursor-pointer"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Create Repo
              </button>
            </div>
          </motion.form>
        )}

        {/* Create PR Form */}
        {isCreatingPR && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleCreatePR}
            className="p-5 rounded-2xl bg-[#0d131f] border border-purple-500/30 space-y-4 shadow-2xl"
          >
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <GitPullRequest className="w-4 h-4 text-purple-400" /> Create GitHub Pull Request
            </h3>

            {repos.length > 0 && (
              <div>
                <label htmlFor="pr-repository" className="block text-white/40 mb-1 text-[11px]">Connected repository</label>
                <select
                  id="pr-repository"
                  value={repos.some(repo => repo.full_name === `${prOwner}/${prRepo}`) ? `${prOwner}/${prRepo}` : ""}
                  onChange={(event) => {
                    const selected = repos.find(repo => repo.full_name === event.target.value);
                    setPrOwner(selected?.owner.login || "");
                    setPrRepo(selected?.name || "");
                    setBaseBranch(selected?.default_branch || "main");
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white text-xs"
                >
                  <option value="">Enter repository manually</option>
                  {repos.map(repo => <option key={repo.id} value={repo.full_name}>{repo.full_name}</option>)}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-white/40 mb-1 text-[11px]">Repository Owner</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. username or organization"
                  value={prOwner}
                  onChange={(e) => setPrOwner(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-white/40 mb-1 text-[11px]">Repository Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. my-app"
                  value={prRepo}
                  onChange={(e) => setPrRepo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-white/40 mb-1 text-[11px]">PR Title</label>
                <input
                  type="text"
                  required
                  placeholder="feat: add production authentication & payment APIs"
                  value={prTitle}
                  onChange={(e) => setPrTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none"
                />
              </div>

              <div>
                <label htmlFor="pr-head" className="block text-white/40 mb-1 text-[11px]">Head branch</label>
                <input
                  id="pr-head"
                  type="text"
                  required
                  placeholder="feat/autogenesis-update"
                  value={headBranch}
                  onChange={(e) => setHeadBranch(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pr-base" className="block text-white/40 mb-1 text-[11px]">Base branch</label>
              <input
                id="pr-base"
                required
                pattern=".*\S.*"
                value={baseBranch}
                onChange={(e) => setBaseBranch(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-white/40 mb-1 text-[11px]">PR Body / Release Description</label>
              <textarea
                rows={3}
                placeholder="Automated features generated by AutoGenesis AI Engineer"
                value={prBody}
                onChange={(e) => setPrBody(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none font-mono"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreatingPR(false)}
                className="px-4 py-2 rounded-xl bg-white/5 text-white/60 text-xs font-bold border-none cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-2 border-none cursor-pointer"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitPullRequest className="w-4 h-4" />} Create PR
              </button>
            </div>
          </motion.form>
        )}

        {/* Repositories List */}
        <div>
          <h3 className="text-xs font-bold text-white/50 uppercase tracking-wider mb-4">
            Connected Repositories ({repos.length})
          </h3>

          {loading ? (
            <div className="flex items-center justify-center p-12 text-white/30 text-xs gap-2">
              <Loader2 className="w-5 h-5 animate-spin" /> Fetching GitHub Repositories...
            </div>
          ) : repos.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-white/10 rounded-3xl bg-white/[0.01]">
              <Github className="w-10 h-10 text-white/20 mx-auto mb-3" />
              <h4 className="text-sm font-bold text-white/80">No connected GitHub repositories found</h4>
              <p className="text-xs text-white/40 max-w-sm mx-auto mt-1">
                Add your GitHub Personal Access Token in Settings to view and sync your repositories.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {repos.map((repo) => (
                <div
                  key={repo.id || repo.full_name}
                  className="p-5 rounded-2xl bg-white/[0.02] border border-white/10 hover:border-white/20 transition-all flex flex-col justify-between space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <FolderGit2 className="w-4 h-4 text-purple-400" />
                        <h4 className="text-xs font-bold text-white font-mono">{repo.name}</h4>
                      </div>
                      <p className="text-[10px] text-white/40 font-mono mt-0.5">{repo.full_name}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${repo.private ? "bg-red-500/10 text-red-300 border border-red-500/20" : "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"}`}>
                      {repo.private ? "Private" : "Public"}
                    </span>
                  </div>

                  {repo.description && (
                    <p className="text-xs text-white/60 line-clamp-2">{repo.description}</p>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-white/5">
                    <div className="flex items-center gap-2 text-[10px] text-white/40 font-mono">
                      <GitBranch className="w-3 h-3 text-[#00C896]" />
                      <span>{repo.default_branch || "main"}</span>
                    </div>

                    <a
                      href={repo.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 font-semibold no-underline"
                    >
                      Open in GitHub <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <RepositoryPullRequests owner={repo.owner.login} repo={repo.name} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
