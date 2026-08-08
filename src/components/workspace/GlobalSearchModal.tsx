"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useWorkspace } from "./WorkspaceContext";
import { 
  Search, 
  X, 
  FileCode, 
  Folder, 
  Bug, 
  ShieldAlert, 
  AlertTriangle, 
  GitCommit, 
  Layers, 
  ArrowUpRight,
  Sparkles
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export const GlobalSearchModal: React.FC = () => {
  const { 
    isSearchModalOpen, 
    setIsSearchModalOpen, 
    issues, 
    fileTree, 
    selectFile, 
    investigation 
  } = useWorkspace();

  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input when modal opens
  useEffect(() => {
    if (isSearchModalOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    } else {
      setQuery("");
    }
  }, [isSearchModalOpen]);

  // Keyboard shortcuts (Esc to close)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isSearchModalOpen) {
        setIsSearchModalOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsSearchModalOpen((prev: boolean) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSearchModalOpen, setIsSearchModalOpen]);

  // Search matches across files, folders, findings, CWEs, commits, and repositories
  const results = useMemo(() => {
    if (!query.trim()) return [];

    const q = query.toLowerCase();
    const matches: any[] = [];

    // 1. Search Findings & CWEs
    issues.forEach((iss: any) => {
      const title = (iss.metadata?.title || iss.finding?.title || "").toLowerCase();
      const cwe = (iss.metadata?.cwe || iss.finding?.cweId || "").toLowerCase();
      const desc = (iss.aiAnalysis?.semanticExplanation || iss.finding?.description || "").toLowerCase();
      const file = (iss.deterministic?.file || iss.filePath || "").toLowerCase();

      if (title.includes(q) || cwe.includes(q) || desc.includes(q) || file.includes(q)) {
        matches.push({
          type: "finding",
          title: iss.metadata?.title || iss.finding?.title || "Vulnerability",
          subtitle: `${iss.metadata?.cwe || iss.finding?.cweId} in ${iss.deterministic?.file} (Line ${iss.deterministic?.lineNumber})`,
          severity: (iss.metadata?.severity || iss.finding?.severity || "MEDIUM").toUpperCase(),
          data: iss,
        });
      }
    });

    // 2. Search Files and Folders recursively in fileTree
    const searchTree = (nodes: any[]) => {
      nodes.forEach((node) => {
        if (node.name.toLowerCase().includes(q) || node.path.toLowerCase().includes(q)) {
          matches.push({
            type: node.type === "file" ? "file" : "folder",
            title: node.name,
            subtitle: node.path,
            count: node.totalIssues || 0,
            data: node,
          });
        }
        if (node.children) searchTree(node.children);
      });
    };
    searchTree(fileTree);

    // 3. Search Repository info
    if (investigation?.repository?.name?.toLowerCase().includes(q) || "repository workspace".includes(q)) {
      matches.push({
        type: "repository",
        title: investigation?.repository?.name || "Target Repository",
        subtitle: `Branch: ${investigation?.branch?.name || 'main'} | Commit: ${investigation?.commit?.sha?.substring(0,7) || 'latest'}`,
        data: investigation?.repository
      });
    }

    return matches.slice(0, 20); // Cap at 20 relevant results
  }, [query, issues, fileTree, investigation]);

  const handleSelect = (item: any) => {
    if (item.type === "finding") {
      const file = item.data.deterministic?.file || item.data.filePath;
      const line = item.data.deterministic?.lineNumber || item.data.lineNumber || 1;
      if (file) {
        selectFile(file, line, item.data);
      }
    } else if (item.type === "file") {
      selectFile(item.data.path, undefined, item.data.issues?.[0]);
    }
    setIsSearchModalOpen(false);
  };

  if (!isSearchModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 bg-black/60 backdrop-blur-xs animate-in fade-in-50 duration-150 select-none">
      <div className="w-full max-w-2xl bg-surface border border-border rounded-xl shadow-2xl overflow-hidden flex flex-col mx-4">
        {/* Input Header */}
        <div className="p-3 border-b border-border-subtle flex items-center gap-3 bg-background">
          <Search className="w-5 h-5 text-[var(--accent-info)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search files, folders, findings, CWEs, commits, functions... (Ctrl+K)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-foreground text-sm font-mono placeholder:text-muted-foreground/60 focus:outline-none"
          />
          {query && (
            <button onClick={() => setQuery("")} className="p-1 text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          )}
          <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-surface-active text-muted-foreground rounded border border-border-subtle">
            ESC to cancel
          </span>
        </div>

        {/* Search Results */}
        <div className="max-h-[380px] overflow-y-auto p-2 scrollbar-thin space-y-1">
          {query.trim() === "" ? (
            <div className="p-8 text-center text-xs font-mono text-muted-foreground flex flex-col items-center gap-2">
              <Sparkles className="w-5 h-5 text-[var(--accent-info)]" />
              <span>Type to search instantly across all files, code structures, vulnerabilities, and commit checkpoints.</span>
            </div>
          ) : results.length === 0 ? (
            <div className="p-8 text-center text-xs font-mono text-muted-foreground">
              No matches discovered for &quot;<span className="text-foreground font-bold">{query}</span>&quot; in this investigation workspace.
            </div>
          ) : (
            results.map((item, idx) => (
              <div
                key={idx}
                onClick={() => handleSelect(item)}
                className="p-2.5 rounded-lg bg-surface hover:bg-surface-active border border-transparent hover:border-border cursor-pointer flex items-center justify-between gap-3 transition-all"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.type === "finding" ? (
                    item.severity === "CRITICAL" ? <ShieldAlert className="w-4 h-4 text-[var(--accent-critical)] shrink-0" /> :
                    item.severity === "HIGH" ? <AlertTriangle className="w-4 h-4 text-[var(--accent-warning)] shrink-0" /> :
                    <Bug className="w-4 h-4 text-[var(--accent-info)] shrink-0" />
                  ) : item.type === "file" ? (
                    <FileCode className="w-4 h-4 text-[var(--accent-info)] shrink-0" />
                  ) : item.type === "folder" ? (
                    <Folder className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <Layers className="w-4 h-4 text-purple-400 shrink-0" />
                  )}

                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-semibold text-foreground truncate">{item.title}</span>
                    <span className="text-[11px] font-mono text-muted-foreground truncate">{item.subtitle}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.type === "finding" && (
                    <Badge variant={item.severity === "CRITICAL" ? "critical" : item.severity === "HIGH" ? "warning" : "info"} className="text-[9px] uppercase font-mono py-0 px-1.5">
                      {item.severity}
                    </Badge>
                  )}
                  {item.type === "file" && item.count > 0 && (
                    <span className="text-[10px] font-mono bg-red-500/20 text-red-400 px-1.5 py-0.2 rounded font-bold border border-red-500/30">
                      🔴 {item.count}
                    </span>
                  )}
                  <span className="p-1 text-muted-foreground hover:text-foreground">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
