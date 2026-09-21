"use client";

import React, { useState, memo, useMemo } from "react";
import { useWorkspace, FileNode } from "./WorkspaceContext";
import { 
  Folder, 
  FolderOpen, 
  FileCode, 
  Search, 
  Filter, 
  ChevronRight, 
  ChevronDown, 
  PanelLeftClose, 
  PanelLeft, 
  ShieldAlert, 
  AlertTriangle, 
  Bug, 
  ArrowUpRight, 
  Layers,
  Info
} from "lucide-react";

// Memoized Tree Node Rendering showing ONLY the single highest severity badge per file
const TreeNode = memo(({ node, depth = 0, searchQuery, severityFilter }: { node: FileNode; depth?: number; searchQuery: string; severityFilter: string }) => {
  const { selectedFile, selectFile } = useWorkspace();
  const [isOpen, setIsOpen] = useState(true);

  const isSelected = selectedFile === node.path;

  // Check if node matches current filter criteria
  const matchesFilter = useMemo(() => {
    if (severityFilter === "ALL") return true;
    if (severityFilter === "CRITICAL" && node.critical > 0) return true;
    if (severityFilter === "HIGH" && node.high > 0) return true;
    if (severityFilter === "MEDIUM" && node.medium > 0) return true;
    if (severityFilter === "LOW" && node.low > 0) return true;
    if (node.type === "folder") return true;
    return false;
  }, [severityFilter, node]);

  const matchesSearch = useMemo(() => {
    if (!searchQuery) return true;
    return node.path.toLowerCase().includes(searchQuery.toLowerCase()) || node.name.toLowerCase().includes(searchQuery.toLowerCase());
  }, [searchQuery, node.path, node.name]);

  if (!matchesFilter && node.type === "file") return null;
  if (!matchesSearch && node.type === "file") return null;

  if (node.type === "file") {
    return (
      <div
        onClick={() => selectFile(node.path, undefined, node.issues[0])}
        style={{ paddingLeft: `${depth * 12 + 8}px`, paddingRight: '8px' }}
        className={`flex items-center justify-between py-1 px-2 rounded-md cursor-pointer font-mono text-[11px] transition-all duration-150 group select-none w-max min-w-full ${
          isSelected 
            ? "bg-surface-active text-foreground font-semibold shadow-2xs border-l-2 border-[var(--accent-info)]" 
            : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
        }`}
      >
        <div className="flex items-center gap-1.5 whitespace-nowrap mr-4">
          <FileCode className={`w-3 h-3 shrink-0 transition-colors ${isSelected ? "text-[var(--accent-info)]" : "text-muted-foreground group-hover:text-foreground"}`} />
          <span className="tracking-tight">{node.name}</span>
        </div>

        {/* PROGRESSIVE DISCLOSURE: Display only the SINGLE highest severity badge to eliminate visual noise */}
        <div className="flex items-center shrink-0">
          {node.critical > 0 ? (
            <span className="flex items-center gap-0.5 bg-[var(--accent-critical)]/15 text-[var(--accent-critical)] font-sans text-[10px] font-bold px-1.5 py-0.5 rounded shadow-2xs border border-[var(--accent-critical)]/20" title={`${node.critical} Critical Vulnerabilities`}>
              🔴 {node.critical}
            </span>
          ) : node.high > 0 ? (
            <span className="flex items-center gap-0.5 bg-[var(--accent-warning)]/15 text-[var(--accent-warning)] font-sans text-[10px] font-bold px-1.5 py-0.5 rounded shadow-2xs border border-[var(--accent-warning)]/20" title={`${node.high} High Vulnerabilities`}>
              🟠 {node.high}
            </span>
          ) : node.medium > 0 ? (
            <span className="flex items-center gap-0.5 bg-[var(--accent-info)]/15 text-[var(--accent-info)] font-sans text-[10px] font-bold px-1.5 py-0.5 rounded shadow-2xs border border-[var(--accent-info)]/20" title={`${node.medium} Medium Vulnerabilities`}>
              🟡 {node.medium}
            </span>
          ) : node.low > 0 ? (
            <span className="flex items-center gap-0.5 bg-emerald-500/15 text-emerald-400 font-sans text-[10px] font-bold px-1.5 py-0.5 rounded shadow-2xs border border-emerald-500/20" title={`${node.low} Low Vulnerabilities`}>
              🟢 {node.low}
            </span>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="my-0.5 w-max min-w-full">
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{ paddingLeft: `${depth * 12 + 4}px`, paddingRight: '8px' }}
        className="flex items-center justify-between py-1 px-2 rounded-md cursor-pointer text-muted-foreground hover:text-foreground hover:bg-surface-hover/60 transition-colors font-mono text-[11px] select-none group w-full"
      >
        <div className="flex items-center gap-1.5 whitespace-nowrap mr-4">
          {isOpen ? <ChevronDown className="w-3 h-3 text-muted-foreground/70 shrink-0" /> : <ChevronRight className="w-3 h-3 text-muted-foreground/70 shrink-0" />}
          {isOpen ? <FolderOpen className="w-3 h-3 text-amber-400/90 shrink-0" /> : <Folder className="w-3 h-3 text-amber-400/80 shrink-0" />}
          <span className="font-sans font-medium text-[11px] tracking-tight">{node.name}</span>
        </div>

        {!isOpen && node.totalIssues > 0 && (
          <span className="text-[10px] font-sans font-semibold text-muted-foreground bg-surface px-1.5 py-0.5 rounded-full border border-border-subtle">
            {node.totalIssues}
          </span>
        )}
      </div>

      {isOpen && node.children && (
        <div className="flex flex-col border-l border-border-subtle/40 ml-4 pl-0.5">
          {node.children.map((child, idx) => (
            <TreeNode key={`${child.path}-${idx}`} node={child} depth={depth + 1} searchQuery={searchQuery} severityFilter={severityFilter} />
          ))}
        </div>
      )}
    </div>
  );
});
TreeNode.displayName = "TreeNode";

export const RepositoryExplorer: React.FC = () => {
  const { 
    fileTree, 
    selectedFile, 
    selectedFileNode, 
    selectedIssue,
    selectFile, 
    isLeftPanelOpen, 
    setIsLeftPanelOpen,
    investigation 
  } = useWorkspace();

  const [searchQuery, setSearchQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState<string>("ALL");
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);

  if (!isLeftPanelOpen) {
    return (
      <aside className="w-full h-full bg-surface border-r border-border-subtle flex flex-col items-center py-3 gap-3 shrink-0 transition-all duration-200 z-10">
        <button 
          onClick={() => setIsLeftPanelOpen(true)} 
          className="p-2.5 rounded-lg hover:bg-surface-hover hover:text-foreground text-muted-foreground transition-colors shadow-2xs"
          title="Expand Repository Explorer"
        >
          <PanelLeft className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside className="w-full bg-surface flex flex-col h-full shrink-0 select-none overflow-hidden transition-all duration-200 z-10">
      {/* Workspace Pane Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border-subtle bg-surface-active/20 shrink-0">
        <div className="flex items-center gap-1.5 truncate">
          <Layers className="w-3.5 h-3.5 text-[var(--accent-info)] shrink-0" />
          <span className="text-[11px] font-heading font-bold uppercase tracking-wider text-foreground truncate">
            Explorer
          </span>
        </div>
        <button 
          onClick={() => setIsLeftPanelOpen(false)} 
          className="p-1 text-muted-foreground hover:text-foreground hover:bg-surface-hover rounded transition-colors"
          title="Collapse Explorer"
        >
          <PanelLeftClose className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Lightweight Search & Filter Toolbar */}
      <div className="p-2 border-b border-border-subtle flex items-center gap-1.5 bg-surface/50 shrink-0">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/80" />
          <input
            type="text"
            placeholder="Filter files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-background border border-border-subtle rounded-md pl-8 pr-2.5 py-1 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-[var(--accent-info)] transition-colors font-mono"
          />
        </div>
        
        <div className="relative">
          <button
            onClick={() => setShowFilterDropdown(!showFilterDropdown)}
            className={`p-1.5 border border-border-subtle rounded-md transition-colors flex items-center gap-1 text-xs font-medium ${
              severityFilter !== "ALL" ? "bg-surface-active text-foreground border-[var(--accent-info)]/50" : "bg-background text-muted-foreground hover:text-foreground"
            }`}
            title="Filter repository tree by finding severity"
          >
            <Filter className="w-3.5 h-3.5" />
          </button>

          {showFilterDropdown && (
            <div className="absolute right-0 top-full mt-1 w-36 bg-surface border border-border shadow-2xl rounded-lg py-1 z-50 animate-in fade-in-50 zoom-in-95 duration-150">
              <span className="block px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border-subtle mb-1">Severity Filter</span>
              {["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW"].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => { setSeverityFilter(lvl); setShowFilterDropdown(false); }}
                  className={`w-full text-left px-3 py-1.5 text-xs font-medium transition-colors flex items-center justify-between ${
                    severityFilter === lvl ? "bg-surface-active text-foreground font-bold" : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                  }`}
                >
                  <span>{lvl.charAt(0) + lvl.slice(1).toLowerCase()}</span>
                  {severityFilter === lvl && <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-info)]" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* File Tree Viewport (Upper Section) */}
      <div className="flex-1 overflow-auto p-2 scrollbar-thin scrollbar-thumb-border-subtle hover:scrollbar-thumb-border space-y-0.5">
        {fileTree.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted-foreground font-mono">
            No repository files loaded.
          </div>
        ) : (
          fileTree.map((node, idx) => (
            <TreeNode key={`${node.path}-${idx}`} node={node} searchQuery={searchQuery} severityFilter={severityFilter} />
          ))
        )}
      </div>

      {/* Selected File Details Pane (Lower Section) - Ultra Compact */}
      {selectedFileNode ? (
        <div className="bg-background border-t border-border flex flex-col shrink-0 shadow-inner max-h-[160px]">
          {/* Header */}
          <div className="px-2 py-1.5 bg-surface border-b border-border-subtle flex items-center justify-between shrink-0">
            <span className="font-mono text-[10px] font-bold text-foreground truncate max-w-[200px]" title={selectedFileNode.path}>
              📄 {selectedFileNode.name}
            </span>
            <span className="text-[9px] font-mono font-bold uppercase px-1 py-0.5 rounded bg-surface-hover text-muted-foreground">
              {selectedFileNode.totalIssues} {selectedFileNode.totalIssues === 1 ? "issue" : "issues"}
            </span>
          </div>

          {/* Vulnerability Jump List */}
          <div className="flex-1 overflow-y-auto p-1 space-y-0.5 scrollbar-thin">
            {selectedFileNode.issues.length === 0 ? (
              <div className="flex items-center justify-center py-2 text-[10px] text-emerald-400 font-mono gap-1">
                <span>🛡️ Clean file</span>
              </div>
            ) : (
              selectedFileNode.issues.map((iss: any, idx: number) => {
                const isIssueSelected = (selectedIssue?.findingId || selectedIssue?.id) === (iss.findingId || iss.id);
                const sev = (iss.metadata?.severity || iss.finding?.severity || "INFO").toUpperCase();
                const lineNo = iss.deterministic?.lineNumber || iss.lineNumber || 1;
                
                return (
                  <div
                    key={idx}
                    onClick={() => selectFile(selectedFile!, lineNo, iss)}
                    className={`px-2 py-1 rounded flex items-center justify-between gap-1.5 cursor-pointer transition-all ${
                      isIssueSelected 
                        ? "bg-[var(--accent-info)]/10 text-foreground" 
                        : "hover:bg-surface hover:text-foreground text-muted-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 overflow-hidden min-w-0">
                      <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        sev === "CRITICAL" ? "bg-[var(--accent-critical)]" :
                        sev === "HIGH" ? "bg-[var(--accent-warning)]" :
                        "bg-[var(--accent-info)]"
                      }`} />
                      <span className="text-[10px] font-mono text-muted-foreground shrink-0">L{lineNo}</span>
                      <span className="text-[10px] font-sans truncate font-medium text-foreground/80">
                        {iss.metadata?.title || iss.finding?.title || "Vulnerability"}
                      </span>
                    </div>

                    <ArrowUpRight className="w-3 h-3 shrink-0 opacity-50 group-hover:opacity-100" />
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* Contextual Empty State */
        <div className="p-2 border-t border-border-subtle bg-surface/50 text-center text-muted-foreground text-[10px] font-mono flex items-center justify-center shrink-0 h-10">
          <span>Select file to inspect</span>
        </div>
      )}
    </aside>
  );
};
