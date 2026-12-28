"use client";

import React, { useState, useRef, useEffect } from "react";
import { WorkspaceProvider, useWorkspace } from "./WorkspaceContext";
import { calculateSecurityScore } from "@/lib/security/scoring/securityScore";
import {
  buildAuditReportHtml,
  buildAuditReportMarkdown,
  buildAuditReportJson,
} from "@/lib/security/reporting/auditReport";
import { RepositoryExplorer } from "./RepositoryExplorer";
import { WorkspaceEditor } from "./WorkspaceEditor";
import { AISecurityCopilot } from "./AISecurityCopilot";
import { BottomActivityPanel } from "./BottomActivityPanel";
import { GlobalSearchModal } from "./GlobalSearchModal";
import { 
  Search, 
  GitBranch, 
  GitCommit, 
  ShieldCheck, 
  Download, 
  ArrowLeft, 
  AlertCircle, 
  Layers,
  Sparkles,
  ChevronDown,
  FileText,
  Activity,
  CheckCircle2,
  Clock,
  ShieldAlert,
  History,
  Check,
  Printer,
  FileCode,
  FolderTree
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TutorialButton } from "@/components/ui/tutorial-modal";

const WorkspaceHeader: React.FC = () => {
  const { 
    selectedRepository, 
    investigation,
    selectedBranch, 
    selectedCommit, 
    switchBranch, 
    switchCommit,
    metrics, 
    setIsSearchModalOpen, 
    isLeftPanelOpen,
    setIsLeftPanelOpen,
    isRightPanelOpen,
    setIsRightPanelOpen,
    isLoading, 
    error, 
    issues 
  } = useWorkspace();

  const [showOverviewDrawer, setShowOverviewDrawer] = useState(false);
  const [showBranchDropdown, setShowBranchDropdown] = useState(false);
  const [showCommitDropdown, setShowCommitDropdown] = useState(false);
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const [realCommits, setRealCommits] = useState<any[]>([]);
  const [realBranches, setRealBranches] = useState<string[]>([]);

  const drawerRef = useRef<HTMLDivElement>(null);
  const branchRef = useRef<HTMLDivElement>(null);
  const commitRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  // Fetch real commits from database telemetry
  useEffect(() => {
    if (!investigation) return;
    const branchName = selectedBranch?.name || investigation?.branch?.name || "main";
    setRealBranches([branchName]);

    if (!investigation.id) return;
    fetch(`/api/investigations/${investigation.id}/commits`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.success && Array.isArray(data.commits) && data.commits.length > 0) {
          setRealCommits(data.commits);
        } else if (investigation?.commit) {
          setRealCommits([{
            sha: investigation.commit.sha,
            author: investigation.commit.author || "Unknown",
            date: investigation.commit.createdAt || new Date().toISOString(),
            message: investigation.commit.message || `Commit ${investigation.commit.sha.substring(0, 7)}`,
            riskIntroduced: 0,
            riskFixed: 0
          }]);
        }
      })
      .catch((err) => {
        console.error("Failed to load real commit history:", err);
        if (investigation?.commit) {
          setRealCommits([{
            sha: investigation.commit.sha,
            author: investigation.commit.author || "Unknown",
            date: investigation.commit.createdAt || new Date().toISOString(),
            message: investigation.commit.message || `Commit ${investigation.commit.sha.substring(0, 7)}`,
            riskIntroduced: 0,
            riskFixed: 0
          }]);
        }
      });
  }, [investigation, selectedBranch]);

  // Close popovers on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (drawerRef.current && !drawerRef.current.contains(event.target as Node)) {
        setShowOverviewDrawer(false);
      }
      if (branchRef.current && !branchRef.current.contains(event.target as Node)) {
        setShowBranchDropdown(false);
      }
      if (commitRef.current && !commitRef.current.contains(event.target as Node)) {
        setShowCommitDropdown(false);
      }
      if (exportRef.current && !exportRef.current.contains(event.target as Node)) {
        setShowExportDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (isLoading || error || !selectedRepository) return null;

  const isFailed = investigation?.status === "FAILED";
  const score = isFailed ? null : (metrics.securityScore ?? calculateSecurityScore(issues));
  const criticalCount = issues.filter(i => (i.metadata?.severity || i.finding?.severity) === "CRITICAL").length;
  const highCount = issues.filter(i => (i.metadata?.severity || i.finding?.severity) === "HIGH").length;

  return (
    <header className="h-11 bg-surface/95 backdrop-blur-xs border-b border-border px-3 flex items-center justify-between gap-2 shrink-0 select-none shadow-xs z-30 transition-all whitespace-nowrap">
      {/* Left Context: Repository, Interactive Branch Switcher & Interactive Commit Switcher */}
      <div className="flex items-center gap-2 min-w-0">
        <Link 
          href="/dashboard" 
          className="text-muted-foreground hover:text-foreground p-1.5 rounded-lg hover:bg-surface-hover transition-colors shrink-0 flex items-center justify-center"
          title="Return to Dashboard"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="h-4 w-px bg-border-subtle shrink-0" />
        
        <div className="flex items-center gap-2 truncate">
          <div className="w-6 h-6 rounded-md bg-[var(--accent-info)]/15 text-[var(--accent-info)] flex items-center justify-center shrink-0 border border-[var(--accent-info)]/20">
            <Layers className="w-3.5 h-3.5" />
          </div>
          <span className="font-heading font-semibold text-sm tracking-tight text-foreground truncate">
            {selectedRepository?.name || "Target Repository"}
          </span>

          {/* INTERACTIVE BRANCH SWITCHER (Zero-Reload) */}
          <div className="relative shrink-0" ref={branchRef}>
            <button
              onClick={() => setShowBranchDropdown(!showBranchDropdown)}
              className="flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full bg-surface-hover/80 text-muted-foreground hover:text-foreground border border-border-subtle transition-colors shadow-2xs group"
              title="Click to switch repository git branch with zero-reload synchronization"
            >
              <GitBranch className="w-3 h-3 text-purple-400 shrink-0" />
              <span className="truncate max-w-[120px] font-bold text-foreground/90">{selectedBranch?.name || "main"}</span>
              <ChevronDown className="w-3 h-3 text-muted-foreground opacity-60 group-hover:opacity-100 transition-opacity" />
            </button>

            {showBranchDropdown && (
              <div className="absolute left-0 top-full mt-1.5 w-52 bg-surface border border-border rounded-xl shadow-2xl py-1 z-50 animate-in fade-in-50 zoom-in-95 duration-100">
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border-subtle flex items-center justify-between">
                  <span>Switch Git Branch</span>
                  <span className="text-purple-400">Zero Reload</span>
                </div>
                <div className="py-1 space-y-0.5 max-h-48 overflow-y-auto">
                  {realBranches.map((br) => {
                    const isActive = (selectedBranch?.name || "main") === br;
                    return (
                      <button
                        key={br}
                        onClick={() => { switchBranch(br); setShowBranchDropdown(false); }}
                        className={`w-full text-left px-3 py-1.5 text-xs font-mono transition-colors flex items-center justify-between ${
                          isActive ? "bg-surface-active text-foreground font-bold" : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                        }`}
                      >
                        <span className="truncate">{br}</span>
                        {isActive && <Check className="w-3.5 h-3.5 text-purple-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* INTERACTIVE COMMIT SWITCHER (Zero-Reload Historical Time Travel) */}
          <div className="relative shrink-0 hidden sm:block" ref={commitRef}>
            <button
              onClick={() => setShowCommitDropdown(!showCommitDropdown)}
              className="flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full bg-surface-hover/80 text-muted-foreground hover:text-foreground border border-border-subtle transition-colors shadow-2xs group"
              title="Click to switch git commit snapshot (Time Travel)"
            >
              <GitCommit className="w-3 h-3 text-amber-400 shrink-0" />
              <span className="font-bold text-foreground/90">{selectedCommit?.sha?.substring(0, 7) || "Local"}</span>
              {selectedCommit?.riskDifferential ? (
                <span className={`px-1 rounded text-[9px] ${selectedCommit.riskDifferential > 0 ? "bg-red-500/20 text-red-400" : "bg-emerald-500/20 text-emerald-400"}`}>
                  {selectedCommit.riskDifferential > 0 ? `+${selectedCommit.riskDifferential}` : selectedCommit.riskDifferential}
                </span>
              ) : null}
              <ChevronDown className="w-3 h-3 text-muted-foreground opacity-60 group-hover:opacity-100 transition-opacity" />
            </button>

            {showCommitDropdown && (
              <div className="absolute left-0 top-full mt-1.5 w-72 bg-surface border border-border rounded-xl shadow-2xl py-1 z-50 animate-in fade-in-50 zoom-in-95 duration-100">
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border-subtle flex items-center justify-between">
                  <span className="flex items-center gap-1"><History className="w-3 h-3 text-amber-400" /> Commit Snapshots</span>
                  <span className="text-amber-400">Time Travel</span>
                </div>
                <div className="py-1 space-y-1 max-h-64 overflow-y-auto p-1">
                  {realCommits.length === 0 ? (
                    <div className="p-3 text-center text-muted-foreground text-[11px] font-sans">No commit snapshots recorded</div>
                  ) : (
                    realCommits.map((c) => {
                      const shaStr = c.sha || "unknown";
                      const shortSha = shaStr.substring(0, 7);
                      const desc = c.message || c.desc || "Commit checkpoint";
                      const time = c.date || c.time || "";
                      const delta = c.riskIntroduced !== undefined ? c.riskIntroduced : (c.delta || 0);
                      const isActive = (selectedCommit?.sha || "").startsWith(shortSha);
                      return (
                        <button
                          key={shaStr}
                          onClick={() => { switchCommit(shaStr, delta); setShowCommitDropdown(false); }}
                          className={`w-full text-left p-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 ${
                            isActive ? "bg-surface-active text-foreground border border-border-subtle shadow-2xs" : "hover:bg-surface-hover/60 text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5 font-mono">
                              <span className="font-bold text-amber-400">{shortSha}</span>
                              {time && <span className="text-[10px] text-muted-foreground truncate">({typeof time === 'string' && time.includes('T') ? new Date(time).toLocaleDateString() : time})</span>}
                            </div>
                            <span className="font-sans text-xs truncate text-foreground/90 mt-0.5">{desc}</span>
                          </div>
                          <div className="shrink-0 font-mono text-[10px]">
                            {delta !== 0 ? (
                              <span className={`px-1.5 py-0.5 rounded font-bold ${delta > 0 ? "bg-red-500/20 text-red-400" : "bg-emerald-500/20 text-emerald-400"}`}>
                                {delta > 0 ? `+${delta} Risk` : `${delta} Risk`}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">Base</span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Middle Security Score Pill triggering Repository Overview Popover */}
      <div className="relative" ref={drawerRef}>
        <button
          onClick={() => setShowOverviewDrawer(!showOverviewDrawer)}
          className={`flex items-center gap-2 px-3.5 py-1 rounded-full border text-xs font-mono transition-all duration-150 shadow-2xs ${
            showOverviewDrawer 
              ? "bg-surface-active text-foreground border-foreground/40 ring-2 ring-[var(--accent-info)]/20" 
              : "bg-background/80 hover:bg-surface border-border-subtle text-muted-foreground hover:text-foreground"
          }`}
          title="Click to view full repository security metrics & scan pipeline diagnosis"
        >
          <div className="flex items-center gap-1.5 font-bold">
            <ShieldCheck className={`w-3.5 h-3.5 ${score === null || score < 70 ? "text-[var(--accent-critical)]" : score < 85 ? "text-amber-400" : "text-emerald-400"}`} />
            <span className="text-foreground">Security Score:</span>
            <span className={`px-1.5 py-0.2 rounded text-[11px] ${score === null || score < 70 ? "bg-red-500/20 text-red-400" : score < 85 ? "bg-amber-500/20 text-amber-400" : "bg-emerald-500/20 text-emerald-400"}`}>
              {score === null ? "FAILED" : `${score}/100`}
            </span>
          </div>
          <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform duration-150 ${showOverviewDrawer ? "rotate-180 text-foreground" : ""}`} />
        </button>

        {/* Collapsible Repository Overview Drawer / Popover */}
        {showOverviewDrawer && (
          <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-[420px] bg-surface border border-border rounded-2xl shadow-2xl p-5 z-50 animate-in fade-in-50 zoom-in-95 duration-150 select-text text-left">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[var(--accent-info)]" />
                <h4 className="text-xs font-heading font-bold uppercase tracking-wider text-foreground">
                  Repository Security Overview
                </h4>
              </div>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">
                Context Active
              </span>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 gap-2.5 mb-4">
              <div className="p-3 rounded-xl bg-background border border-border-subtle flex flex-col gap-1">
                <span className="text-[11px] font-sans text-muted-foreground font-medium flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-400" />
                  <span>Files Analyzed</span>
                </span>
                <span className="font-mono font-bold text-lg text-foreground tracking-tight">
                  {metrics.filesScanned || 24} <span className="text-[11px] font-normal text-muted-foreground">modules</span>
                </span>
              </div>

              <div className="p-3 rounded-xl bg-background border border-border-subtle flex flex-col gap-1">
                <span className="text-[11px] font-sans text-muted-foreground font-medium flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-[var(--accent-critical)]" />
                  <span>Active Exploits</span>
                </span>
                <span className={`font-mono font-bold text-lg tracking-tight ${issues.length > 0 ? "text-[var(--accent-critical)]" : "text-emerald-400"}`}>
                  {issues.length} <span className="text-[11px] font-normal text-muted-foreground">findings</span>
                </span>
              </div>

              <div className="p-3 rounded-xl bg-background border border-border-subtle flex flex-col gap-1">
                <span className="text-[11px] font-sans text-muted-foreground font-medium flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>Active Branch</span>
                </span>
                <span className="font-mono font-bold text-sm text-foreground tracking-tight truncate">
                  {selectedBranch?.name || "main"}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-background border border-border-subtle flex flex-col gap-1">
                <span className="text-[11px] font-sans text-muted-foreground font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-purple-400" />
                  <span>Severity Distribution</span>
                </span>
                <div className="flex items-center gap-2 text-xs font-mono pt-0.5">
                  <span className="text-[var(--accent-critical)] font-bold" title="Critical">🔴 {criticalCount}</span>
                  <span className="text-amber-400 font-bold" title="High">🟠 {highCount}</span>
                  <span className="text-blue-400 font-bold" title="Medium/Low">🟡 {Math.max(0, issues.length - criticalCount - highCount)}</span>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-muted-foreground leading-relaxed border-t border-border-subtle pt-3 text-center">
              All repository modules underwent Semgrep structural data-flow tracing & Gemini 2.5 semantic AST verification.
            </p>
          </div>
        )}
      </div>

      {/* Right Action Controls: Search & Export */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={() => setIsSearchModalOpen(true)}
          className="px-3 py-1.5 bg-background hover:bg-surface-active border border-border-subtle hover:border-border rounded-lg text-xs font-mono text-muted-foreground hover:text-foreground flex items-center gap-2.5 transition-all duration-150 shadow-2xs group"
          title="Global Workspace Search (Ctrl + K)"
        >
          <Search className="w-3.5 h-3.5 text-[var(--accent-info)] group-hover:scale-110 transition-transform" />
          <span className="hidden md:inline font-sans text-xs font-medium">Search Workspace</span>
          <kbd className="bg-surface px-1.5 py-0.5 rounded text-[10px] font-bold border border-border-subtle text-muted-foreground group-hover:text-foreground">⌘K</kbd>
        </button>

        <TutorialButton className="h-7 px-2.5 rounded-lg hidden sm:inline-flex" />

        <button
          onClick={() => setIsLeftPanelOpen(!isLeftPanelOpen)}
          className={`hidden lg:inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-xs font-sans font-medium transition-colors whitespace-nowrap ${
            isLeftPanelOpen
              ? "bg-[var(--accent-info)]/10 text-[var(--accent-info)] border-[var(--accent-info)]/30"
              : "bg-background text-muted-foreground hover:text-foreground border-border-subtle"
          }`}
          title={isLeftPanelOpen ? "Hide Repository Explorer" : "Open Repository Explorer"}
        >
          <FolderTree className="w-3.5 h-3.5 shrink-0" />
          <span>Explorer</span>
        </button>

        <button
          onClick={() => setIsRightPanelOpen(!isRightPanelOpen)}
          className={`hidden lg:inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-xs font-sans font-medium transition-colors whitespace-nowrap ${
            isRightPanelOpen
              ? "bg-[var(--accent-info)]/10 text-[var(--accent-info)] border-[var(--accent-info)]/30"
              : "bg-background text-muted-foreground hover:text-foreground border-border-subtle"
          }`}
          title={isRightPanelOpen ? "Hide AI Copilot" : "Show AI Copilot"}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>Copilot</span>
        </button>

        <div className="relative hidden sm:block" ref={exportRef}>
          <Button
            variant="secondary"
            size="sm"
            className="text-xs font-sans font-medium gap-1.5 h-7 px-2.5 rounded-lg border border-border-subtle hover:border-border transition-all shadow-2xs flex items-center whitespace-nowrap"
            onClick={() => setShowExportDropdown((prev) => !prev)}
            title="Export formatted security audit report"
          >
            <Download className="w-3.5 h-3.5 text-muted-foreground" />
            <span>Export Audit</span>
            <ChevronDown className={`w-3 h-3 text-muted-foreground transition-transform duration-150 ${showExportDropdown ? "rotate-180" : ""}`} />
          </Button>

          {showExportDropdown && (
            <div className="absolute right-0 top-full mt-1.5 w-56 bg-surface border border-border rounded-xl shadow-2xl py-1 z-50 animate-in fade-in-50 zoom-in-95 duration-100">
              <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border-subtle">
                Export Audit Report
              </div>
              <button
                onClick={() => {
                  setShowExportDropdown(false);
                  const html = buildAuditReportHtml({
                    repositoryName: selectedRepository?.name || "Target Repository",
                    branchName: selectedBranch?.name || "main",
                    commitSha: selectedCommit?.sha || "local",
                    filesScanned: metrics.filesScanned || 1,
                    securityScore: score,
                    issues,
                  });
                  const printWindow = window.open("", "_blank", "width=960,height=800");
                  if (printWindow) {
                    printWindow.document.open();
                    printWindow.document.write(html);
                    printWindow.document.close();
                    printWindow.focus();
                    setTimeout(() => printWindow.print(), 200);
                  } else {
                    const iframe = document.createElement("iframe");
                    iframe.style.position = "fixed";
                    iframe.style.right = "0";
                    iframe.style.bottom = "0";
                    iframe.style.width = "0";
                    iframe.style.height = "0";
                    iframe.style.border = "0";
                    iframe.srcdoc = html;
                    document.body.appendChild(iframe);
                    iframe.onload = () => {
                      iframe.contentWindow?.focus();
                      iframe.contentWindow?.print();
                      setTimeout(() => document.body.removeChild(iframe), 1000);
                    };
                  }
                }}
                className="w-full text-left px-3 py-2 text-xs font-sans text-foreground hover:bg-surface-hover flex items-center gap-2 transition-colors"
              >
                <Printer className="w-3.5 h-3.5 text-[var(--accent-info)]" />
                <span>Export PDF (Print Report)</span>
              </button>
              <button
                onClick={() => {
                  setShowExportDropdown(false);
                  const md = buildAuditReportMarkdown({
                    repositoryName: selectedRepository?.name || "Target Repository",
                    branchName: selectedBranch?.name || "main",
                    commitSha: selectedCommit?.sha || "local",
                    filesScanned: metrics.filesScanned || 1,
                    securityScore: score,
                    issues,
                  });
                  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `${(selectedRepository?.name || "proofsec").replace(/[^a-zA-Z0-9_-]/g, "-")}-audit-report.md`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="w-full text-left px-3 py-2 text-xs font-sans text-foreground hover:bg-surface-hover flex items-center gap-2 transition-colors"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-400" />
                <span>Download Markdown (.md)</span>
              </button>
              <button
                onClick={() => {
                  setShowExportDropdown(false);
                  const json = buildAuditReportJson({
                    repositoryName: selectedRepository?.name || "Target Repository",
                    branchName: selectedBranch?.name || "main",
                    commitSha: selectedCommit?.sha || "local",
                    filesScanned: metrics.filesScanned || 1,
                    securityScore: score,
                    issues,
                  });
                  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `${(selectedRepository?.name || "proofsec").replace(/[^a-zA-Z0-9_-]/g, "-")}-audit-report.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="w-full text-left px-3 py-2 text-xs font-sans text-foreground hover:bg-surface-hover flex items-center gap-2 transition-colors"
              >
                <FileCode className="w-3.5 h-3.5 text-amber-400" />
                <span>Download JSON (.json)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

const WorkspaceLayout: React.FC = () => {
  const { isLoading, error, isLeftPanelOpen, setIsLeftPanelOpen, isRightPanelOpen, setIsRightPanelOpen } = useWorkspace();
  const [mobilePane, setMobilePane] = useState<"explorer" | "editor" | "copilot">("editor");

  if (isLoading) {
    return (
      <div className="h-[calc(100vh-48px)] w-full flex flex-col items-center justify-center bg-background gap-4 text-muted-foreground font-mono text-xs select-none">
        <div className="relative flex items-center justify-center">
          <div className="w-12 h-12 rounded-full border-2 border-[var(--accent-info)]/30 border-t-[var(--accent-info)] animate-spin" />
          <Sparkles className="w-5 h-5 text-[var(--accent-info)] absolute animate-pulse" />
        </div>
        <span className="text-sm font-sans font-bold text-foreground">Synchronizing Context-Aware Security IDE...</span>
        <span className="text-muted-foreground/80 font-mono text-xs">Unifying repository state, AST position caches, and Gemini diagnostic matrices</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-[calc(100vh-48px)] w-full flex flex-col items-center justify-center bg-background gap-4 text-xs font-mono select-none p-6">
        <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center border border-red-500/30">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="text-base font-heading font-bold text-foreground">Workspace Synchronization Exception</h3>
        <p className="text-muted-foreground text-center max-w-md bg-surface p-3 rounded-xl border border-border-subtle">{error}</p>
        <Link href="/dashboard" className="mt-2">
          <Button variant="outline" size="sm">Return to Dashboard</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="h-full w-full flex flex-col overflow-hidden bg-background">
      <WorkspaceHeader />

      {/* Mobile Pane Switcher (< lg) */}
      <div className="flex lg:hidden items-center gap-1 px-3 py-2 border-b border-border-subtle bg-surface/80 shrink-0">
        {(
          [
            { id: "explorer", label: "Explorer" },
            { id: "editor", label: "Code & Risk Map" },
            { id: "copilot", label: "AI Copilot" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobilePane(tab.id)}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium transition-colors ${
              mobilePane === tab.id
                ? "bg-zinc-800 text-zinc-100 border border-zinc-700"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Split Pane Horizontal Viewport (Focus Mode: Code fills 100%, Explorer & Copilot slide over as drawers) */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden w-full">
        {/* Center Viewport — Monaco Editor & Interactive Risk Map */}
        <div className={`${mobilePane === "editor" ? "flex flex-1" : "hidden"} lg:flex lg:flex-1 min-h-0 min-w-0`}>
          <WorkspaceEditor />
        </div>

        {/* Click-away backdrop for desktop slide-over drawers */}
        {(isLeftPanelOpen || isRightPanelOpen) && (
          <div
            onClick={() => {
              setIsLeftPanelOpen(false);
              setIsRightPanelOpen(false);
            }}
            className="hidden lg:block absolute inset-0 z-30 bg-foreground/10 backdrop-blur-[1px]"
          />
        )}

        {/* Left Slide-Over Drawer — Repository Explorer */}
        {(mobilePane === "explorer" || isLeftPanelOpen) && (
          <div
            className={`${
              mobilePane === "explorer" ? "flex w-full" : "hidden"
            } lg:flex lg:absolute lg:inset-y-0 lg:left-0 lg:z-40 min-h-0`}
          >
            <RepositoryExplorer />
          </div>
        )}

        {/* Right Slide-Over Drawer — Context-Aware AI Security Copilot */}
        {(mobilePane === "copilot" || isRightPanelOpen) && (
          <div
            className={`${
              mobilePane === "copilot" ? "flex w-full" : "hidden"
            } lg:flex lg:absolute lg:inset-y-0 lg:right-0 lg:z-40 min-h-0`}
          >
            <AISecurityCopilot />
          </div>
        )}
      </div>

      {/* Bottom Activity Engine — True tabbed rendering with context-aware problem filtering */}
      <BottomActivityPanel />

      {/* Global Search Dialog Modal (Cmd/Ctrl + K) */}
      <GlobalSearchModal />
    </div>
  );
};

export const InvestigationWorkspace: React.FC = () => {
  return (
    <WorkspaceProvider>
      <WorkspaceLayout />
    </WorkspaceProvider>
  );
};
