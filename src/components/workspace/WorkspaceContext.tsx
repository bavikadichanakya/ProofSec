"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { useParams } from "next/navigation";

export interface FileNode {
  name: string;
  path: string;
  type: "file" | "folder";
  children?: FileNode[];
  critical: number;
  high: number;
  medium: number;
  low: number;
  totalIssues: number;
  issues: any[];
}

export interface WorkspaceState {
  investigationId: string;
  investigation: any | null;
  fileTree: FileNode[];
  issues: any[];
  stages: any[];
  timeline: any[];
  metrics: any;

  // Single Source of Truth Context Elements
  selectedRepository: any | null;
  selectedBranch: any | null;
  selectedCommit: any | null;
  selectedFile: string | null;
  selectedFileNode: FileNode | null;
  selectedFinding: any | null;
  selectedIssue: any | null; // Aliased to selectedFinding for backward compatibility
  selectedOccurrence: any | null;
  selectedEvidence: any | null;
  selectedPipelineStage: any | null;
  selectedTimelineEvent: any | null;
  selectedConversation: string | null;

  // Selection & Transition Handlers (Zero Reload)
  selectFile: (filePath: string, line?: number, finding?: any) => void;
  selectFinding: (finding: any) => void;
  selectIssue: (issue: any) => void;
  setSelectedPipelineStage: (stage: any) => void;
  switchBranch: (branchName: string) => void;
  switchCommit: (commitSha: string, riskDelta?: number) => void;
  
  // Editor persistence & highlighting
  currentFileContent: string;
  isFileLoading: boolean;
  fileError: string | null;
  jumpToLine: number | null;
  clearJump: () => void;
  saveFilePosition: (filePath: string, lineNumber: number) => void;
  filePositions: Record<string, number>;
  isFlashingLine: boolean;
  setIsFlashingLine: (val: boolean) => void;

  // UI Panels State
  activeTab: "code" | "risk-map";
  setActiveTab: (tab: "code" | "risk-map") => void;
  isLeftPanelOpen: boolean;
  setIsLeftPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isRightPanelOpen: boolean;
  setIsRightPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isBottomPanelOpen: boolean;
  setIsBottomPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isSearchModalOpen: boolean;
  setIsSearchModalOpen: React.Dispatch<React.SetStateAction<boolean>>;

  // System status
  isLoading: boolean;
  error: string | null;
}

const WorkspaceContext = createContext<WorkspaceState | null>(null);

export const useWorkspace = (): WorkspaceState => {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used inside a WorkspaceProvider");
  }
  return context;
};

// Recursive file node lookup from tree
function findNodeByPath(nodes: FileNode[], path: string): FileNode | null {
  for (const node of nodes) {
    if (node.path === path && node.type === "file") {
      return node;
    }
    if (node.children) {
      const found = findNodeByPath(node.children, path);
      if (found) return found;
    }
  }
  return null;
}

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const params = useParams();
  const investigationId = (params?.id as string) || "";

  // Base payload state
  const [investigation, setInvestigation] = useState<any | null>(null);
  const [fileTree, setFileTree] = useState<FileNode[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [stages, setStages] = useState<any[]>([]);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>({});

  // Single Source of Truth selections
  const [selectedRepository, setSelectedRepository] = useState<any | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<any | null>(null);
  const [selectedCommit, setSelectedCommit] = useState<any | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [selectedFinding, setSelectedFindingState] = useState<any | null>(null);
  const [selectedOccurrence, setSelectedOccurrence] = useState<any | null>(null);
  const [selectedEvidence, setSelectedEvidence] = useState<any | null>(null);
  const [selectedPipelineStage, setSelectedPipelineStage] = useState<any | null>(null);
  const [selectedTimelineEvent, setSelectedTimelineEvent] = useState<any | null>(null);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);

  // Editor positions & caching
  const [fileContentCache, setFileContentCache] = useState<Record<string, string>>({});
  const [currentFileContent, setCurrentFileContent] = useState<string>("// Select a file to inspect code");
  const [isFileLoading, setIsFileLoading] = useState<boolean>(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [jumpToLine, setJumpToLine] = useState<number | null>(null);
  const [filePositions, setFilePositions] = useState<Record<string, number>>({});
  const [isFlashingLine, setIsFlashingLine] = useState<boolean>(false);

  // UI tabs and collapsible viewports (Collapsible Focus Mode: Code + Problems by default)
  const [activeTab, setActiveTab] = useState<"code" | "risk-map">("code");
  const [isLeftPanelOpen, setIsLeftPanelOpen] = useState<boolean>(false);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState<boolean>(false);
  const [isBottomPanelOpen, setIsBottomPanelOpen] = useState<boolean>(true);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Derive selectedFileNode
  const selectedFileNode = useMemo(() => {
    if (!selectedFile || fileTree.length === 0) return null;
    return findNodeByPath(fileTree, selectedFile);
  }, [selectedFile, fileTree]);

  // Fetch or retrieve from cache file contents
  const fetchFileContent = useCallback(async (path: string, commitSha?: string) => {
    if (!path) return;

    const cacheKey = commitSha ? `${path}@${commitSha}` : path;
    if (fileContentCache[cacheKey]) {
      setFileError(null);
      setCurrentFileContent(fileContentCache[cacheKey]);
      setIsFileLoading(false);
      return;
    }

    setIsFileLoading(true);
    setFileError(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(
        `/api/investigations/${investigationId}/file?path=${encodeURIComponent(path)}${commitSha ? `&sha=${encodeURIComponent(commitSha)}` : ""}`,
        { signal: controller.signal }
      );
      if (res.ok) {
        const data = await res.json();
        const content = data.content || "// File empty or unreadable";
        setFileContentCache(prev => ({ ...prev, [cacheKey]: content }));
        setCurrentFileContent(content);
      } else {
        const errData = await res.json().catch(() => ({}));
        const msg = errData?.error || `Failed to load file (HTTP ${res.status})`;
        setFileError(msg);
        setCurrentFileContent(`// ${msg}`);
      }
    } catch (err: any) {
      const msg = err?.name === "AbortError"
        ? `Timed out loading ${path}`
        : err?.message || `Error reading file: ${path}`;
      setFileError(msg);
      setCurrentFileContent(`// ${msg}`);
    } finally {
      clearTimeout(timer);
      setIsFileLoading(false);
    }
  }, [investigationId, fileContentCache]);

  const saveFilePosition = useCallback((filePath: string, lineNumber: number) => {
    setFilePositions(prev => ({ ...prev, [filePath]: lineNumber }));
  }, []);

  // Central unified file selection handler
  const selectFile = useCallback((filePath: string, line?: number, finding?: any) => {
    setSelectedFile(filePath);
    setActiveTab("code");
    
    if (finding) {
      setSelectedFindingState(finding);
      setSelectedOccurrence(finding.occurrence || finding.occurrences?.[0] || null);
      setSelectedEvidence(finding.evidence?.[0] || null);
    }

    // Check if line specified, otherwise restore last known cursor line or default to 1
    const targetLine = line ?? filePositions[filePath] ?? 1;
    setJumpToLine(targetLine);
    setIsFlashingLine(true);

    fetchFileContent(filePath, selectedCommit?.sha);
  }, [filePositions, fetchFileContent, selectedCommit?.sha]);

  // Central unified finding selection handler (synchronizes File, Occurrence, Evidence, and Monaco)
  const selectFinding = useCallback((finding: any) => {
    if (!finding) return;
    setSelectedFindingState(finding);
    setSelectedOccurrence(finding.occurrence || finding.occurrences?.[0] || null);
    setSelectedEvidence(finding.evidence?.[0] || null);
    
    const filePath = finding.deterministic?.file || finding.filePath;
    const lineNo = finding.deterministic?.lineNumber || finding.lineNumber || 1;
    
    if (filePath) {
      if (selectedFile !== filePath) {
        setSelectedFile(filePath);
        fetchFileContent(filePath, selectedCommit?.sha);
      }
      setActiveTab("code");
      setJumpToLine(lineNo);
      setIsFlashingLine(true);
    }
  }, [selectedFile, fetchFileContent, selectedCommit?.sha]);

  // Zero-Reload Branch Switcher
  const switchBranch = useCallback((branchName: string) => {
    setSelectedBranch({ name: branchName, protected: branchName === "main" });
    // Adjust telemetry without reload
    setMetrics((prev: any) => ({
      ...prev,
      activeBranch: branchName
    }));
    // Re-trigger visual flash to signal immediate synchronization
    if (selectedFile) {
      fetchFileContent(selectedFile, undefined);
    }
  }, [selectedFile, fetchFileContent]);

  // Zero-Reload Commit Switcher (Time-Travel along repository git history)
  const switchCommit = useCallback((commitSha: string, riskDelta?: number) => {
    setSelectedCommit({ sha: commitSha, message: `Commit snapshot @ ${commitSha.substring(0, 7)}`, riskDifferential: riskDelta || 0 });
    // Reload file tree code state for this specific historical commit snapshot
    if (selectedFile) {
      fetchFileContent(selectedFile, commitSha);
    }
    // Update metric telemetry
    setMetrics((prev: any) => ({
      ...prev,
      commitSha,
      historicalRiskDelta: riskDelta || 0
    }));
  }, [selectedFile, fetchFileContent]);

  const clearJump = useCallback(() => {
    setJumpToLine(null);
  }, []);

  // Initial Workspace initialization
  useEffect(() => {
    let isSubscribed = true;
    async function loadWorkspace() {
      if (!investigationId) return;
      try {
        const res = await fetch(`/api/investigations/${investigationId}/workspace`);
        if (res.ok && isSubscribed) {
          const data = await res.json();
          const inv = data.investigation || {};
          setInvestigation(inv);
          setSelectedRepository(inv.repository || { name: "target-repo" });
          setSelectedBranch(inv.branch || { name: "main" });
          setSelectedCommit(inv.commit || { sha: "a8d3e9f220b" });
          setFileTree(data.fileTree || []);
          setIssues(data.issues || []);
          setStages(data.stages || []);
          setTimeline(data.timeline || []);
          setMetrics(data.metrics || {});

          // Auto-select the highest-severity finding and load its file/line in Monaco on initial load.
          if (data.issues && data.issues.length > 0 && !selectedFinding) {
            const rank: Record<string, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1, INFO: 0 };
            const sorted = [...data.issues].sort((a, b) => {
              const sA = rank[(a.metadata?.severity || a.finding?.severity || "MEDIUM").toUpperCase()] ?? 2;
              const sB = rank[(b.metadata?.severity || b.finding?.severity || "MEDIUM").toUpperCase()] ?? 2;
              return sB - sA;
            });
            const first = sorted[0];
            setSelectedFindingState(first);
            setSelectedOccurrence(first.occurrence || first.occurrences?.[0] || null);
            setSelectedEvidence(first.evidence?.[0] || null);
            const firstFile = first.deterministic?.file || first.filePath;
            const firstLine = first.deterministic?.lineNumber || first.lineNumber || 1;
            if (firstFile) {
              setSelectedFile(firstFile);
              fetchFileContent(firstFile, inv.commit?.sha);
              setActiveTab("code");
              setJumpToLine(firstLine);
            }
          }
        } else if (isSubscribed) {
          setError("Failed to initialize workspace data stream");
        }
      } catch (err: any) {
        if (isSubscribed) setError(err.message || "Network exception loading workspace");
      } finally {
        if (isSubscribed) setIsLoading(false);
      }
    }
    loadWorkspace();
    return () => { isSubscribed = false; };
  }, [investigationId, fetchFileContent]);

  const value = useMemo<WorkspaceState>(() => ({
    investigationId,
    investigation,
    fileTree,
    issues,
    stages,
    timeline,
    metrics,
    selectedRepository,
    selectedBranch,
    selectedCommit,
    selectedFile,
    selectedFileNode,
    selectedFinding,
    selectedIssue: selectedFinding, // Alias for backward compatibility
    selectedOccurrence,
    selectedEvidence,
    selectedPipelineStage,
    selectedTimelineEvent,
    selectedConversation,
    selectFile,
    selectFinding,
    selectIssue: selectFinding, // Alias for backward compatibility
    setSelectedPipelineStage,
    switchBranch,
    switchCommit,
    currentFileContent,
    isFileLoading,
    fileError,
    jumpToLine,
    clearJump,
    saveFilePosition,
    filePositions,
    isFlashingLine,
    setIsFlashingLine,
    activeTab,
    setActiveTab,
    isLeftPanelOpen,
    setIsLeftPanelOpen,
    isRightPanelOpen,
    setIsRightPanelOpen,
    isBottomPanelOpen,
    setIsBottomPanelOpen,
    isSearchModalOpen,
    setIsSearchModalOpen,
    isLoading,
    error
  }), [
    investigationId, investigation, fileTree, issues, stages, timeline, metrics,
    selectedRepository, selectedBranch, selectedCommit, selectedFile, selectedFileNode,
    selectedFinding, selectedOccurrence, selectedEvidence, selectedPipelineStage,
    selectedTimelineEvent, selectedConversation, selectFile, selectFinding,
    setSelectedPipelineStage, switchBranch, switchCommit, currentFileContent,
    isFileLoading, jumpToLine, clearJump, saveFilePosition, filePositions,
    isFlashingLine, activeTab, isLeftPanelOpen, isRightPanelOpen, isBottomPanelOpen,
    isSearchModalOpen, isLoading, error
  ]);

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
};
