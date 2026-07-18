"use client";

import React, { useState } from "react";
import { InternalPullRequest } from "@/types/qa";
import { GitPullRequest, CheckCircle, AlertTriangle, FileCode, MessageSquare, Shield, Check, CornerDownLeft } from "lucide-react";

interface PullRequestViewProps {
  pr: InternalPullRequest;
  onMerge?: (prId: string) => void;
  onClose?: () => void;
}

export function PullRequestView({ pr, onMerge, onClose }: PullRequestViewProps) {
  const [activeTab, setActiveTab] = useState<"overview" | "files" | "checks" | "comments">("overview");
  const [commentText, setCommentText] = useState("");
  const [localComments, setLocalComments] = useState(pr.comments || []);

  const handleAddComment = () => {
    if (!commentText.trim()) return;
    const newComm = {
      author: "Lead Reviewer",
      text: commentText.trim(),
      timestamp: new Date().toISOString(),
    };
    setLocalComments([...localComments, newComm]);
    setCommentText("");
  };

  return (
    <div className="bg-[#0d1117] text-[#c9d1d9] border border-[#30363d] rounded-xl overflow-hidden shadow-2xl">
      {/* PR Header */}
      <div className="p-6 border-b border-[#30363d] bg-[#161b22]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span
              className={`px-3 py-1 text-xs font-semibold rounded-full flex items-center gap-1.5 ${
                pr.status === "MERGED"
                  ? "bg-purple-500/20 text-purple-400 border border-purple-500/30"
                  : pr.status === "OPEN"
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                  : "bg-red-500/20 text-red-400 border border-red-500/30"
              }`}
            >
              <GitPullRequest className="w-3.5 h-3.5" />
              {pr.status}
            </span>
            <h2 className="text-xl font-bold text-white">
              {pr.title} <span className="text-[#8b949e] font-normal">#{pr.number}</span>
            </h2>
          </div>
          {pr.status === "OPEN" && onMerge && (
            <button
              onClick={() => onMerge(pr.id)}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold rounded-lg shadow-md transition-all flex items-center gap-2"
            >
              <Check className="w-4 h-4" /> Merge Pull Request
            </button>
          )}
        </div>
        <p className="text-xs text-[#8b949e] mt-2">
          Opened by <span className="text-cyan-400 font-medium">{pr.author}</span> • {new Date(pr.createdAt).toLocaleString()}
        </p>

        {/* Tab Navigation */}
        <div className="flex items-center gap-6 mt-6 border-b border-[#30363d]/60">
          <button
            onClick={() => setActiveTab("overview")}
            className={`pb-3 text-sm font-medium transition-all ${
              activeTab === "overview" ? "border-b-2 border-cyan-500 text-cyan-400" : "text-[#8b949e] hover:text-[#c9d1d9]"
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab("files")}
            className={`pb-3 text-sm font-medium transition-all flex items-center gap-2 ${
              activeTab === "files" ? "border-b-2 border-cyan-500 text-cyan-400" : "text-[#8b949e] hover:text-[#c9d1d9]"
            }`}
          >
            <FileCode className="w-4 h-4" /> Files Changed ({pr.changedFiles.length})
          </button>
          <button
            onClick={() => setActiveTab("checks")}
            className={`pb-3 text-sm font-medium transition-all flex items-center gap-2 ${
              activeTab === "checks" ? "border-b-2 border-cyan-500 text-cyan-400" : "text-[#8b949e] hover:text-[#c9d1d9]"
            }`}
          >
            <CheckCircle className="w-4 h-4 text-emerald-400" /> Checks Passed
          </button>
          <button
            onClick={() => setActiveTab("comments")}
            className={`pb-3 text-sm font-medium transition-all flex items-center gap-2 ${
              activeTab === "comments" ? "border-b-2 border-cyan-500 text-cyan-400" : "text-[#8b949e] hover:text-[#c9d1d9]"
            }`}
          >
            <MessageSquare className="w-4 h-4" /> Discussion ({localComments.length})
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="p-6">
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="bg-[#161b22] p-5 rounded-lg border border-[#30363d]">
              <h3 className="text-sm font-bold text-white mb-2">Summary</h3>
              <p className="text-sm text-[#c9d1d9] whitespace-pre-wrap">{pr.summary}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#161b22] p-4 rounded-lg border border-[#30363d]">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#8b949e] mb-2">Architecture Explanation</h4>
                <p className="text-xs text-[#c9d1d9]">{pr.architectureExplanation}</p>
              </div>
              <div className="bg-[#161b22] p-4 rounded-lg border border-[#30363d]">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#8b949e] mb-2 flex items-center gap-1.5 text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5" /> Risk Assessment
                </h4>
                <p className="text-xs text-[#c9d1d9]">{pr.risks}</p>
              </div>
            </div>

            <div className="bg-[#161b22] p-4 rounded-lg border border-[#30363d]">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#8b949e] mb-2">Release Notes</h4>
              <p className="text-xs text-[#c9d1d9] whitespace-pre-wrap">{pr.releaseNotes}</p>
            </div>
          </div>
        )}

        {activeTab === "files" && (
          <div className="space-y-3">
            {pr.changedFiles.map((file, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 bg-[#161b22] rounded-lg border border-[#30363d]">
                <span className="font-mono text-xs text-cyan-300">{file.path}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-semibold">{file.status}</span>
              </div>
            ))}
          </div>
        )}

        {activeTab === "checks" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-emerald-400" />
                <div>
                  <p className="text-sm font-semibold text-white">Senior Code Review Passed</p>
                  <p className="text-xs text-[#8b949e]">Score: {pr.reviewResults.overallScore}/100 (Threshold 90%)</p>
                </div>
              </div>
              <span className="text-xs text-emerald-400 font-bold">APPROVED</span>
            </div>

            <div className="flex items-center justify-between p-4 bg-cyan-500/10 border border-cyan-500/30 rounded-lg">
              <div className="flex items-center gap-3">
                <Shield className="w-5 h-5 text-cyan-400" />
                <div>
                  <p className="text-sm font-semibold text-white">Automated Tests Passed</p>
                  <p className="text-xs text-[#8b949e]">
                    {pr.testingStatus.passed}/{pr.testingStatus.total} suites passed ({pr.testingStatus.coveragePct}% coverage)
                  </p>
                </div>
              </div>
              <span className="text-xs text-cyan-400 font-bold">VERIFIED</span>
            </div>
          </div>
        )}

        {activeTab === "comments" && (
          <div className="space-y-6">
            <div className="space-y-4">
              {localComments.map((comment, index) => (
                <div key={index} className="p-4 bg-[#161b22] rounded-lg border border-[#30363d]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-cyan-400">{comment.author}</span>
                    <span className="text-[10px] text-[#8b949e]">{new Date(comment.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="text-xs text-[#c9d1d9]">{comment.text}</p>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[#30363d]">
              <textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Leave a review comment..."
                className="w-full bg-[#161b22] border border-[#30363d] rounded-lg p-3 text-xs text-white focus:outline-none focus:border-cyan-500 h-20 resize-none"
              />
              <button
                onClick={handleAddComment}
                className="mt-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 ml-auto"
              >
                <CornerDownLeft className="w-3.5 h-3.5" /> Post Comment
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
