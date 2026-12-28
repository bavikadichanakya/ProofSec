"use client";

import React, { useMemo, useCallback, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useWorkspace } from "./WorkspaceContext";
import { useInViewPause } from "@/components/ui/motion-primitives";
import { ArrowRight, Code2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const ReactFlow = dynamic(() => import("@xyflow/react").then((mod) => mod.ReactFlow), { ssr: false });
const Background = dynamic(() => import("@xyflow/react").then((mod) => mod.Background), { ssr: false });
const Controls = dynamic(() => import("@xyflow/react").then((mod) => mod.Controls), { ssr: false });
import "@xyflow/react/dist/style.css";

// Full-area interactive Risk Map with a slide-over side detail drawer
export const WorkspaceRiskMap: React.FC = () => {
  const { issues, selectFile, selectFinding, selectedFinding } = useWorkspace();
  const containerRef = useRef<HTMLDivElement>(null);
  const isInView = useInViewPause(containerRef);
  const [drawerIssue, setDrawerIssue] = useState<any | null>(null);

  const { nodes, edges } = useMemo(() => {
    if (!issues || issues.length === 0) {
      return {
        nodes: [
          {
            id: "safe-node",
            position: { x: 250, y: 150 },
            data: { label: "Repository Verified Secure — No Active Exploits Found" },
            style: {
              background: "var(--surface)",
              color: "var(--accent-verified)",
              border: "1.5px solid var(--accent-verified)",
              padding: "16px 20px",
              borderRadius: "12px",
              fontFamily: "var(--font-mono)",
              fontSize: "13px",
              fontWeight: 600,
              boxShadow: "0 4px 16px rgba(0,0,0,0.06)",
            },
          },
        ],
        edges: [],
      };
    }

    const mapNodes: any[] = [];
    const mapEdges: any[] = [];

    // Group findings by file
    const fileGroups: { [file: string]: any[] } = {};
    issues.forEach((iss) => {
      const file = iss.deterministic?.file || iss.filePath || "unknown";
      if (!fileGroups[file]) fileGroups[file] = [];
      fileGroups[file].push(iss);
    });

    const fileKeys = Object.keys(fileGroups);
    const spacingX = 320;
    const totalWidth = Math.max(1, fileKeys.length - 1) * spacingX;
    const rootX = Math.round(totalWidth / 2);

    // Root repository node
    mapNodes.push({
      id: "repo-root",
      position: { x: rootX, y: 20 },
      data: { label: "Active Workspace Repository" },
      style: {
        background: "var(--surface)",
        color: "var(--foreground)",
        border: "1.5px solid var(--border)",
        padding: "12px 22px",
        borderRadius: "12px",
        fontFamily: "var(--font-heading)",
        fontWeight: 700,
        fontSize: "13px",
        boxShadow: "0 4px 14px rgba(15, 23, 42, 0.08)",
      },
    });

    fileKeys.forEach((file, fIdx) => {
      const fileNodeId = `file-${fIdx}`;
      const fileIssues = fileGroups[file];
      const hasCritical = fileIssues.some((i) => (i.metadata?.severity || i.finding?.severity) === "CRITICAL");
      const hasHigh = fileIssues.some((i) => (i.metadata?.severity || i.finding?.severity) === "HIGH");

      const borderColor = hasCritical ? "#ef4444" : hasHigh ? "#f59e0b" : "#0284c7";
      const badgeBg = hasCritical ? "rgba(239, 68, 68, 0.1)" : hasHigh ? "rgba(245, 158, 11, 0.1)" : "rgba(2, 132, 199, 0.1)";

      mapNodes.push({
        id: fileNodeId,
        position: { x: fIdx * spacingX, y: 140 },
        data: {
          label: (
            <div className="flex flex-col gap-1 text-left">
              <span className="font-mono font-bold text-xs text-foreground truncate">{file.split("/").pop()}</span>
              <span className="text-[11px] font-mono text-muted-foreground">
                {fileIssues.length} finding{fileIssues.length !== 1 ? "s" : ""}
              </span>
            </div>
          ),
          filePath: file,
          firstIssue: fileIssues[0],
        },
        style: {
          background: "var(--surface)",
          border: `2px solid ${borderColor}`,
          padding: "12px 14px",
          borderRadius: "12px",
          cursor: "pointer",
          width: 260,
          boxShadow: `0 4px 14px ${badgeBg}`,
        },
      });

      mapEdges.push({
        id: `e-root-${fileNodeId}`,
        source: "repo-root",
        target: fileNodeId,
        animated: true,
        style: { stroke: borderColor, strokeWidth: 2 },
      });

      // Individual finding leaf nodes under each file
      fileIssues.forEach((iss, iIdx) => {
        const leafId = `leaf-${fIdx}-${iIdx}`;
        const sev = (iss.metadata?.severity || iss.finding?.severity || "MEDIUM").toUpperCase();
        const line = iss.deterministic?.lineNumber || iss.lineNumber || 1;
        const title = iss.metadata?.title || iss.finding?.title || "Security Vulnerability";
        const cwe = iss.metadata?.cwe || iss.finding?.cweId || "Unclassified";

        const leafColor = sev === "CRITICAL" ? "#ef4444" : sev === "HIGH" ? "#f59e0b" : "#0284c7";
        const activeTarget = drawerIssue || selectedFinding;
        const isSelected = (activeTarget?.findingId || activeTarget?.id) === (iss.findingId || iss.id);

        mapNodes.push({
          id: leafId,
          position: { x: fIdx * spacingX, y: 270 + iIdx * 116 },
          data: {
            label: (
              <div className="flex flex-col gap-1 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: leafColor }} className="font-mono text-[10px] font-bold uppercase">
                    {sev}
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {cwe} &bull; L{line}
                  </span>
                </div>
                <span className="text-xs font-semibold tracking-tight text-foreground line-clamp-2">{title}</span>
              </div>
            ),
            issue: iss,
          },
          style: {
            background: isSelected ? "var(--surface-active)" : "var(--surface)",
            border: isSelected ? `2px solid var(--accent-info)` : `1.5px solid ${leafColor}`,
            padding: "10px 12px",
            borderRadius: "10px",
            cursor: "pointer",
            width: 260,
            boxShadow: isSelected ? "0 6px 20px rgba(2, 132, 199, 0.22)" : "0 2px 8px rgba(15, 23, 42, 0.06)",
          },
        });

        mapEdges.push({
          id: `e-${fileNodeId}-${leafId}`,
          source: fileNodeId,
          target: leafId,
          style: { stroke: leafColor, strokeWidth: 1.5, strokeDasharray: isSelected ? "none" : "4" },
        });
      });
    });

    return { nodes: mapNodes, edges: mapEdges };
  }, [issues, selectedFinding, drawerIssue]);

  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: any) => {
      if (node.data?.issue) {
        setDrawerIssue(node.data.issue);
        selectFinding(node.data.issue);
      } else if (node.data?.firstIssue) {
        setDrawerIssue(node.data.firstIssue);
        selectFinding(node.data.firstIssue);
      }
    },
    [selectFinding]
  );

  const activeSev = (drawerIssue?.metadata?.severity || drawerIssue?.finding?.severity || "MEDIUM").toUpperCase();
  const activeTitle = drawerIssue?.metadata?.title || drawerIssue?.finding?.title || "Security Vulnerability";
  const activeCwe = drawerIssue?.metadata?.cwe || drawerIssue?.finding?.cweId || "Unclassified";
  const activeFile = drawerIssue?.deterministic?.file || drawerIssue?.filePath || "unknown";
  const activeLine = drawerIssue?.deterministic?.lineNumber || drawerIssue?.lineNumber || 1;
  const activeDesc = drawerIssue?.aiAnalysis?.semanticExplanation || drawerIssue?.finding?.description || "No detailed description provided.";
  const activeCode = drawerIssue?.evidence?.unsafeCode || drawerIssue?.deterministic?.trace?.[0]?.codeSnippet || "";
  const activeFix = drawerIssue?.aiAnalysis?.remediation?.secureReplacement || "";

  return (
    <div ref={containerRef} className="w-full h-full bg-background relative overflow-hidden flex">
      <div className="flex-1 h-full relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodeClick={handleNodeClick}
          fitView
          fitViewOptions={{ padding: 0.25 }}
          minZoom={0.25}
          maxZoom={1.8}
          defaultEdgeOptions={{ type: "smoothstep" }}
        >
          {isInView && <Background color="var(--border)" gap={24} />}
          <Controls className="bg-surface border border-border rounded-lg shadow-sm overflow-hidden" />
        </ReactFlow>
      </div>

      {/* Side Detail Drawer when a node is clicked */}
      {drawerIssue && (
        <aside className="w-[340px] max-w-[90vw] h-full bg-surface/95 backdrop-blur-md border-l border-border shadow-2xl flex flex-col shrink-0 z-20">
          <div className="h-10 px-3.5 border-b border-border flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                activeSev === "CRITICAL" ? "bg-red-500/15 text-red-600 dark:text-red-400" :
                activeSev === "HIGH" ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" :
                "bg-sky-500/15 text-sky-700 dark:text-sky-400"
              }`}>
                {activeSev}
              </span>
              <span className="font-mono text-[11px] text-muted-foreground truncate">{activeCwe}</span>
            </div>
            <button
              onClick={() => setDrawerIssue(null)}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-surface-hover"
              title="Close node details"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
            <div>
              <h4 className="font-heading font-bold text-sm text-foreground leading-snug">{activeTitle}</h4>
              <p className="font-mono text-[11px] text-muted-foreground mt-1 break-all">
                {activeFile}:L{activeLine}
              </p>
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground font-semibold">Description</div>
              <p className="text-foreground/90 leading-relaxed">{activeDesc}</p>
            </div>

            {activeCode && activeCode !== "N/A" && (
              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground font-semibold">Vulnerable Snippet</div>
                <pre className="p-2.5 rounded-lg bg-background border border-border font-mono text-[11px] text-foreground overflow-x-auto whitespace-pre-wrap break-words">
                  {activeCode}
                </pre>
              </div>
            )}

            {activeFix && activeFix !== "N/A" && (
              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-semibold">Recommended Fix</div>
                <pre className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 font-mono text-[11px] text-foreground overflow-x-auto whitespace-pre-wrap break-words">
                  {activeFix}
                </pre>
              </div>
            )}
          </div>

          <div className="p-3 border-t border-border shrink-0">
            <Button
              size="sm"
              className="w-full gap-1.5"
              onClick={() => selectFile(activeFile, activeLine, drawerIssue)}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Jump to Code in Editor</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </aside>
      )}
    </div>
  );
};
