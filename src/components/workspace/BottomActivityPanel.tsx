"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useWorkspace } from "./WorkspaceContext";
import { 
  AlertTriangle, 
  Terminal, 
  Activity, 
  GitCommit, 
  ShieldCheck, 
  ChevronUp, 
  ChevronDown, 
  FileCode, 
  CheckCircle2, 
  Clock, 
  Search, 
  GitPullRequest, 
  GitBranch, 
  Send,
  Sparkles,
  Info,
  Filter,
  X,
  History,
  AlertCircle
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type PanelTab = "problems" | "timeline" | "pipeline" | "git" | "console";

export const BottomActivityPanel: React.FC = () => {
  const { 
    investigation,
    issues, 
    stages, 
    timeline, 
    selectedFinding, 
    selectFinding,
    selectedFile,
    selectFile,
    selectedCommit,
    switchCommit,
    selectedPipelineStage,
    setSelectedPipelineStage,
    isBottomPanelOpen, 
    setIsBottomPanelOpen 
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<PanelTab>("problems");
  const [severityFilter, setSeverityFilter] = useState<string>("ALL");
  const [filterBySelectedFile, setFilterBySelectedFile] = useState<boolean>(false);
  const [gitCommitHistory, setGitCommitHistory] = useState<any[]>([]);

  useEffect(() => {
    if (!investigation?.id) return;
    fetch(`/api/investigations/${investigation.id}/commits`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.success && Array.isArray(data.commits) && data.commits.length > 0) {
          setGitCommitHistory(data.commits);
        } else if (investigation?.commit) {
          setGitCommitHistory([{
            sha: investigation.commit.sha,
            author: investigation.commit.author || "Unknown",
            date: investigation.commit.createdAt || new Date().toISOString(),
            message: investigation.commit.message || `Commit ${investigation.commit.sha.substring(0, 7)}`,
            riskDifferential: 0
          }]);
        }
      })
      .catch((err) => {
        console.error("Failed to load real commit history:", err);
        if (investigation?.commit) {
          setGitCommitHistory([{
            sha: investigation.commit.sha,
            author: investigation.commit.author || "Unknown",
            date: investigation.commit.createdAt || new Date().toISOString(),
            message: investigation.commit.message || `Commit ${investigation.commit.sha.substring(0, 7)}`,
            riskDifferential: 0
          }]);
        }
      });
  }, [investigation]);

  // Automatically filter Problems table by selectedFile and severity
  const filteredIssues = useMemo(() => {
    return issues.filter((iss: any) => {
      const sev = iss.metadata?.severity || iss.finding?.severity || "HIGH";
      if (severityFilter !== "ALL" && sev !== severityFilter) return false;
      
      if (filterBySelectedFile && selectedFile) {
        const filePath = iss.deterministic?.file || iss.filePath;
        return filePath === selectedFile;
      }
      return true;
    });
  }, [issues, severityFilter, filterBySelectedFile, selectedFile]);

  // Render authentic pipeline stage executions from database records
  const standardizedStages = useMemo(() => {
    if (!stages || !Array.isArray(stages) || stages.length === 0) {
      return [];
    }
    return stages.map((stg: any, idx: number) => {
      const startMs = stg.startedAt ? new Date(stg.startedAt).getTime() : 0;
      const endMs = stg.finishedAt ? new Date(stg.finishedAt).getTime() : startMs;
      const durationMs = endMs > startMs ? endMs - startMs : 0;
      const durationFormatted = durationMs ? `${(durationMs / 1000).toFixed(1)}s` : "-";
      
      return {
        id: stg.id || `stage-${idx}`,
        name: stg.stageName || stg.name || `Stage ${idx + 1}`,
        status: stg.status || "COMPLETED",
        duration: durationFormatted,
        warnings: stg.warningCount || 0,
        errors: stg.errorCount || (stg.status === "FAILED" ? 1 : 0),
        logText: stg.logs || stg.errorMessage || "Stage execution completed successfully.",
        affectedFindingsCount: 0
      };
    });
  }, [stages]);

  if (!isBottomPanelOpen) {
    return (
      <footer className="h-8 bg-surface border-t border-border px-4 flex items-center justify-between text-xs font-mono text-muted-foreground shrink-0 select-none z-20 shadow-xs">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => { setActiveTab("problems"); setIsBottomPanelOpen(true); }}
            className="flex items-center gap-1.5 hover:text-foreground transition-colors"
            title="Click to expand Problems Table"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--accent-critical)]" />
            <span>Problems ({issues.length})</span>
          </button>
          <span className="text-border">|</span>
          <button 
            onClick={() => { setActiveTab("timeline"); setIsBottomPanelOpen(true); }}
            className="flex items-center gap-1.5 hover:text-foreground transition-colors"
          >
            <Activity className="w-3.5 h-3.5 text-blue-400" />
            <span>Pipeline: {standardizedStages.length} Stages Recorded</span>
          </button>
        </div>
        <button 
          onClick={() => setIsBottomPanelOpen(true)}
          className="flex items-center gap-1 hover:text-foreground transition-colors font-sans text-xs font-bold"
          title="Toggle bottom activity console"
        >
          <span>Expand Activity Engine</span>
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
      </footer>
    );
  }

  const [panelHeight, setPanelHeight] = useState<number>(208);

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = panelHeight;
    const onMove = (moveEvent: MouseEvent) => {
      const next = Math.max(130, Math.min(460, startHeight + (startY - moveEvent.clientY)));
      setPanelHeight(next);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <footer
      style={{ height: panelHeight }}
      className="bg-surface border-t border-border flex flex-col shrink-0 select-none overflow-hidden z-20 shadow-xl"
    >
      {/* Draggable Resize Handle */}
      <div
        onMouseDown={handleResizeStart}
        className="h-1 w-full cursor-ns-resize hover:bg-[var(--accent-info)]/50 transition-colors shrink-0"
        title="Drag to resize bottom panel"
      />
      {/* Panel Navigation Tabs */}
      <div className="h-9 bg-background border-b border-border-subtle px-2.5 flex items-center justify-between gap-2 shrink-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex items-center gap-1 whitespace-nowrap">
          <button
            onClick={() => setActiveTab("problems")}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-t-md font-sans text-xs font-semibold transition-all border-b-2 whitespace-nowrap ${
              activeTab === "problems"
                ? "bg-surface text-foreground border-b-[var(--accent-info)] shadow-2xs"
                : "text-muted-foreground border-b-transparent hover:text-foreground hover:bg-surface-hover/50"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--accent-critical)] shrink-0" />
            <span>Problems</span>
            <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-mono h-4 bg-background">
              {filteredIssues.length}
            </Badge>
          </button>

          <button
            onClick={() => setActiveTab("timeline")}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-t-md font-sans text-xs font-semibold transition-all border-b-2 whitespace-nowrap ${
              activeTab === "timeline"
                ? "bg-surface text-foreground border-b-[var(--accent-info)] shadow-2xs"
                : "text-muted-foreground border-b-transparent hover:text-foreground hover:bg-surface-hover/50"
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <span>Timeline</span>
          </button>

          <button
            onClick={() => setActiveTab("pipeline")}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-t-md font-sans text-xs font-semibold transition-all border-b-2 whitespace-nowrap ${
              activeTab === "pipeline"
                ? "bg-surface text-foreground border-b-[var(--accent-info)] shadow-2xs"
                : "text-muted-foreground border-b-transparent hover:text-foreground hover:bg-surface-hover/50"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Diagnostics</span>
            <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-mono h-4 bg-background text-emerald-400 border-emerald-500/30">
              {standardizedStages.length}
            </Badge>
          </button>

          <button
            onClick={() => setActiveTab("git")}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-t-md font-sans text-xs font-semibold transition-all border-b-2 whitespace-nowrap ${
              activeTab === "git"
                ? "bg-surface text-foreground border-b-[var(--accent-info)] shadow-2xs"
                : "text-muted-foreground border-b-transparent hover:text-foreground hover:bg-surface-hover/50"
            }`}
          >
            <GitCommit className="w-3.5 h-3.5 text-purple-400 shrink-0" />
            <span>Git</span>
          </button>

          <button
            onClick={() => setActiveTab("console")}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-t-md font-sans text-xs font-semibold transition-all border-b-2 whitespace-nowrap ${
              activeTab === "console"
                ? "bg-surface text-foreground border-b-[var(--accent-info)] shadow-2xs"
                : "text-muted-foreground border-b-transparent hover:text-foreground hover:bg-surface-hover/50"
            }`}
          >
            <Terminal className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Logs</span>
          </button>
        </div>

        {/* Right Tab Bar Actions: Filters & Minimize */}
        <div className="flex items-center gap-3">
          {activeTab === "problems" && (
            <div className="flex items-center gap-2">
              {/* Context-Aware File Filter Toggle */}
              {selectedFile && (
                <button
                  onClick={() => setFilterBySelectedFile(!filterBySelectedFile)}
                  className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono border transition-all ${
                    filterBySelectedFile 
                      ? "bg-[var(--accent-info)]/15 text-[var(--accent-info)] border-[var(--accent-info)]/30 font-bold"
                      : "bg-surface-hover text-muted-foreground border-border-subtle hover:text-foreground"
                  }`}
                  title="Toggle automatic filtering of problems by active Monaco file"
                >
                  <Filter className="w-3 h-3" />
                  <span className="truncate max-w-[150px]">File: {selectedFile.split("/").pop()}</span>
                  {filterBySelectedFile ? <X className="w-3 h-3 ml-0.5 hover:text-foreground" /> : null}
                </button>
              )}

              {/* Severity Filter */}
              <select
                aria-label="Filter problems by security severity rating"
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="bg-surface hover:bg-surface-active text-muted-foreground text-xs font-mono rounded-lg border border-border-subtle px-2 py-0.5 focus:outline-hidden focus:ring-1 focus:ring-[var(--accent-info)]"
              >
                <option value="ALL">Severity: All ({issues.length})</option>
                <option value="CRITICAL">Critical Only</option>
                <option value="HIGH">High Only</option>
              </select>
            </div>
          )}

          <button 
            onClick={() => setIsBottomPanelOpen(false)}
            className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-surface-hover transition-colors"
            title="Minimize bottom panel"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Strict Lazy-Loaded Active Viewport */}
      <div className="flex-1 overflow-y-auto w-full p-2.5 bg-surface/50">
        {/* TAB 1: PROBLEMS TABLE (Context-Filtered) */}
        {activeTab === "problems" && (
          filteredIssues.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground font-mono text-xs gap-2 select-none">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
              <span>No security findings match the current filter selection.</span>
              {filterBySelectedFile && selectedFile && (
                <Button variant="outline" size="sm" onClick={() => setFilterBySelectedFile(false)} className="h-7 text-xs mt-1">
                  Show All Repository Findings ({issues.length})
                </Button>
              )}
            </div>
          ) : (
            <div className="border border-border-subtle rounded-xl overflow-hidden bg-background shadow-xs">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className="bg-surface text-muted-foreground border-b border-border-subtle text-[11px] font-sans font-bold uppercase tracking-wider">
                    <th className="py-2 px-3.5 w-24">Severity</th>
                    <th className="py-2 px-3">Vulnerability Title</th>
                    <th className="py-2 px-3 w-56">Location</th>
                    <th className="py-2 px-3 w-32">CWE / CVSS</th>
                    <th className="py-2 px-3 w-40 text-right">Context Sync</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle font-sans">
                  {filteredIssues.map((iss: any, idx: number) => {
                    const isSelected = (selectedFinding?.findingId || selectedFinding?.id) === (iss.findingId || iss.id);
                    const sev = iss.metadata?.severity || iss.finding?.severity || "HIGH";
                    const title = iss.metadata?.title || iss.finding?.title || "Untrusted Parameter Propagation";
                    const file = iss.deterministic?.file || iss.filePath || "/src/auth/login.ts";
                    const line = iss.deterministic?.lineNumber || iss.lineNumber || 12;
                    const cwe = iss.metadata?.cwe || iss.finding?.cweId || "Unclassified";
                    const shortTitle = title.split(/\r?\n/)[0].split(/(?<=\.)\s+/)[0].trim() || title;

                    return (
                      <tr
                        key={idx}
                        onClick={() => selectFinding(iss)}
                        className={`cursor-pointer transition-colors group ${
                          isSelected 
                            ? "bg-[var(--accent-info)]/10 text-foreground font-semibold" 
                            : "hover:bg-surface-hover/80 text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <td className="py-1.5 px-3">
                          <span className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold inline-block ${
                            sev === "CRITICAL" ? "bg-red-500/20 text-red-400 border border-red-500/30" :
                            sev === "HIGH" ? "bg-amber-500/20 text-amber-400 border border-amber-500/30" :
                            "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                          }`}>
                            {sev}
                          </span>
                        </td>
                        <td className="py-1.5 px-3 font-medium tracking-tight text-foreground group-hover:text-[var(--accent-info)] transition-colors max-w-[360px]">
                          <span className="line-clamp-1" title={title}>{shortTitle}</span>
                        </td>
                        <td className="py-1.5 px-3 font-mono text-xs text-muted-foreground flex items-center gap-1.5">
                          <FileCode className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground shrink-0" />
                          <span className="truncate max-w-[180px]" title={file}>{file.split("/").pop()}</span>
                          <span className="text-[11px] text-amber-400 font-bold">:L{line}</span>
                        </td>
                        <td className="py-1.5 px-3 font-mono text-xs">
                          <span className="text-muted-foreground">{cwe}</span>
                        </td>
                        <td className="py-1.5 px-3 text-right">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                            isSelected ? "bg-[var(--accent-info)] text-background" : "bg-surface text-muted-foreground group-hover:text-foreground group-hover:bg-surface-active"
                          }`}>
                            {isSelected ? "Focus Active" : "Inspect →"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* TAB 2 & 3: TIMELINE / PIPELINE DIAGNOSTICS (Interactive Stages) */}
        {(activeTab === "timeline" || activeTab === "pipeline") && (
          <div className="h-full flex flex-col md:flex-row gap-4">
            {/* Stage Selector Column */}
            <div className="w-full md:w-80 border border-border-subtle rounded-xl p-2.5 bg-background overflow-y-auto flex flex-col gap-1.5 shrink-0">
              <div className="text-[11px] font-mono font-bold text-muted-foreground uppercase tracking-wider px-2 py-1 border-b border-border-subtle flex items-center justify-between">
                <span>Security Pipeline Stages</span>
                <Badge variant="outline" className="text-[10px]">{standardizedStages.length} Steps</Badge>
              </div>
              {standardizedStages.length === 0 ? (
                <div className="p-3 text-center text-muted-foreground text-[11px] font-sans">No pipeline stage telemetry recorded</div>
              ) : (
                standardizedStages.map((st: any, idx: number) => {
                  const isSelected = (selectedPipelineStage?.id === st.id) || (!selectedPipelineStage && idx === 0);
                  return (
                    <button
                      key={st.id}
                      onClick={() => setSelectedPipelineStage(st)}
                      className={`w-full text-left p-2 rounded-lg text-xs font-mono transition-all flex items-center justify-between border ${
                        isSelected ? "bg-[var(--accent-info)]/15 border-[var(--accent-info)]/40 text-foreground font-bold shadow-2xs" : "bg-surface hover:bg-surface-hover border-border-subtle text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${isSelected ? "text-[var(--accent-info)]" : "text-emerald-400"}`} />
                        <span className="truncate">{st.name}</span>
                      </div>
                      <span className="text-[10px] text-muted-foreground shrink-0 ml-2">{st.duration}</span>
                    </button>
                  );
                })
              )}
            </div>

            {/* Selected Stage Deep Diagnostic Card */}
            <div className="flex-1 border border-border-subtle rounded-xl p-4 bg-background flex flex-col justify-between overflow-y-auto">
              <div>
                <div className="flex items-center justify-between border-b border-border-subtle pb-2.5 mb-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span className="font-heading font-bold text-sm text-foreground uppercase tracking-wider">
                      {selectedPipelineStage?.name || standardizedStages[0]?.name || "Stage Diagnostics"}
                    </span>
                  </div>
                  <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-mono">
                    COMPLETED ({selectedPipelineStage?.duration || standardizedStages[0]?.duration || "-"})
                  </Badge>
                </div>

                <div className="space-y-3 font-mono text-xs">
                  <div>
                    <span className="text-[11px] text-muted-foreground block uppercase font-bold mb-1">Stage Execution Output:</span>
                    <p className="p-3 rounded-lg bg-surface text-foreground font-sans leading-relaxed border border-border-subtle">
                      {selectedPipelineStage?.logText || standardizedStages[0]?.logText || "No stage logs available."}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-1">
                    <div className="p-2.5 rounded-lg bg-surface border border-border-subtle flex items-center justify-between">
                      <span className="text-muted-foreground">Warnings:</span>
                      <span className="font-bold text-amber-400">{selectedPipelineStage?.warnings ?? standardizedStages[0]?.warnings ?? 0}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-surface border border-border-subtle flex items-center justify-between">
                      <span className="text-muted-foreground">Errors:</span>
                      <span className="font-bold text-red-400">{selectedPipelineStage?.errors ?? 0}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-surface border border-border-subtle flex items-center justify-between">
                      <span className="text-muted-foreground">Affected Findings:</span>
                      <span className="font-bold text-blue-400">{selectedPipelineStage?.affectedFindingsCount ?? issues.length}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-border-subtle flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Execution context synchronized with zero state duplication.</span>
                <Button variant="ghost" size="sm" onClick={() => setActiveTab("problems")} className="h-7 text-xs font-mono">
                  Inspect Associated Findings →
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: GIT ACTIVITY SUITE (With Zero-Reload Commit Time Travel) */}
        {activeTab === "git" && (
          <div className="h-full flex flex-col md:flex-row gap-4">
            {/* Left: Commit Lineage & Time Travel */}
            <div className="flex-1 border border-border-subtle rounded-xl p-4 bg-background overflow-y-auto flex flex-col gap-2.5">
              <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-purple-400" />
                  <span className="font-heading font-bold text-xs uppercase tracking-wider text-foreground">
                    Commit Lineage (Click to Time Travel)
                  </span>
                </div>
                <Badge variant="outline" className="text-[10px] font-mono text-purple-400 border-purple-500/30">Zero Reload</Badge>
              </div>

              <div className="space-y-2">
                {gitCommitHistory.length === 0 ? (
                  <div className="p-4 text-center text-muted-foreground text-xs font-sans">No commit history records available for this investigation.</div>
                ) : (
                  gitCommitHistory.map((c) => {
                    const shaStr = c.sha || "unknown";
                    const shortSha = shaStr.substring(0, 7);
                    const isActive = (selectedCommit?.sha || "").startsWith(shortSha);
                    const riskDelta = c.riskIntroduced !== undefined ? c.riskIntroduced : (c.riskDifferential || 0);
                    return (
                      <button
                        key={shaStr}
                        onClick={() => switchCommit(shaStr, riskDelta)}
                        className={`w-full text-left p-3 rounded-xl transition-all flex items-center justify-between gap-3 border ${
                          isActive ? "bg-[var(--accent-info)]/10 border-[var(--accent-info)]/40 shadow-xs" : "bg-surface hover:bg-surface-hover/80 border-border-subtle"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-mono text-xs font-bold ${
                            isActive ? "bg-[var(--accent-info)] text-background" : "bg-surface-active text-muted-foreground"
                          }`}>
                            {shortSha.substring(0, 4)}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-foreground">{shaStr}</span>
                              <span className="text-[11px] text-muted-foreground">• {c.author || "Unknown"} ({typeof c.date === 'string' && c.date.includes('T') ? new Date(c.date).toLocaleDateString() : (c.date || "-")})</span>
                            </div>
                            <span className="font-sans text-xs text-muted-foreground truncate mt-0.5">{c.message || `Commit ${shortSha}`}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
                          {riskDelta ? (
                            riskDelta > 0 ? (
                              <Badge variant="critical" className="text-[10px]">+{riskDelta} Risk Introduced</Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] bg-emerald-500/20 text-emerald-400 border-emerald-500/30">{riskDelta} Risk Fixed</Badge>
                            )
                          ) : (
                            <Badge variant="outline" className="text-[10px]">Baseline Audit</Badge>
                          )}
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${isActive ? "bg-[var(--accent-info)] text-background" : "bg-surface text-muted-foreground"}`}>
                            {isActive ? "Active Snapshot" : "Checkout →"}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Phase 2 Disabled Git Control Suite */}
            <div className="w-full md:w-72 border border-border-subtle rounded-xl p-4 bg-background flex flex-col justify-between shrink-0">
              <div>
                <div className="flex items-center justify-between border-b border-border-subtle pb-2 mb-3">
                  <span className="font-heading font-bold text-xs uppercase tracking-wider text-foreground flex items-center gap-1.5">
                    <GitPullRequest className="w-4 h-4 text-blue-400" />
                    <span>Git Operations</span>
                  </span>
                  <Badge variant="outline" className="text-[10px] font-mono text-amber-400 border-amber-500/30">Phase 2</Badge>
                </div>

                <p className="text-[11px] font-sans text-muted-foreground mb-4 leading-relaxed">
                  Prepare fixes, generate patch branches, and open automated Pull Requests directly from the investigation workspace.
                </p>

                <div className="space-y-2 font-mono text-xs">
                  <Button variant="outline" className="w-full justify-between h-9 text-muted-foreground cursor-not-allowed border-border-subtle" disabled title="Coming Soon in Phase 2">
                    <span className="flex items-center gap-2"><GitBranch className="w-3.5 h-3.5 text-purple-400" /> Create Patch Branch</span>
                    <span className="text-[10px] bg-surface px-1 rounded text-amber-400/80">Coming Soon</span>
                  </Button>

                  <Button variant="outline" className="w-full justify-between h-9 text-muted-foreground cursor-not-allowed border-border-subtle" disabled title="Coming Soon in Phase 2">
                    <span className="flex items-center gap-2"><GitCommit className="w-3.5 h-3.5 text-emerald-400" /> Stage & Commit Fix</span>
                    <span className="text-[10px] bg-surface px-1 rounded text-amber-400/80">Coming Soon</span>
                  </Button>

                  <Button variant="outline" className="w-full justify-between h-9 text-muted-foreground cursor-not-allowed border-border-subtle" disabled title="Coming Soon in Phase 2">
                    <span className="flex items-center gap-2"><GitPullRequest className="w-3.5 h-3.5 text-blue-400" /> Open Pull Request</span>
                    <span className="text-[10px] bg-surface px-1 rounded text-amber-400/80">Coming Soon</span>
                  </Button>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[11px] font-mono flex items-start gap-2 mt-3">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Write operations remain intentionally disabled during Phase 1 investigation review.</span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: CONSOLE EXECUTOR */}
        {activeTab === "console" && (
          <div className="h-full bg-background border border-border-subtle rounded-xl p-3 font-mono text-xs overflow-y-auto text-muted-foreground space-y-1.5 select-text">
            <div className="text-emerald-400">[SYSTEM] Workspace context provider active. Single Source of Truth architecture running for investigation {investigation?.id || 'target'}.</div>
            {stages && stages.length > 0 ? (
              stages.map((s: any, i: number) => (
                <div key={i} className={s.status === "FAILED" ? "text-red-400" : "text-foreground"}>
                  [{s.stageName || s.name || `STAGE ${i+1}`} {s.finishedAt ? new Date(s.finishedAt).toLocaleTimeString() : ""}] {s.logs || s.errorMessage || `Completed status: ${s.status}`}
                </div>
              ))
            ) : (
              <div className="text-muted-foreground">[SYSTEM] Awaiting live pipeline execution output logs...</div>
            )}
            <div className="text-blue-400">[IDE] Context synchronization active. Zero-reload historical inspection ready.</div>
          </div>
        )}
      </div>
    </footer>
  );
};
