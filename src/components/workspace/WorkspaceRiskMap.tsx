"use client";

import React, { useMemo, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import { useWorkspace } from "./WorkspaceContext";
import { useInViewPause } from "@/components/ui/motion-primitives";
import { ShieldAlert, AlertTriangle, Bug, ArrowRight, ShieldCheck } from "lucide-react";

const ReactFlow = dynamic(() => import("@xyflow/react").then((mod) => mod.ReactFlow), { ssr: false });
const Background = dynamic(() => import("@xyflow/react").then((mod) => mod.Background), { ssr: false });
const Controls = dynamic(() => import("@xyflow/react").then((mod) => mod.Controls), { ssr: false });
import "@xyflow/react/dist/style.css";

// Memoized interactive risk nodes synchronized with workspace selections
export const WorkspaceRiskMap: React.FC = () => {
  const { issues, selectFile, selectFinding, selectedFinding } = useWorkspace();
  const containerRef = useRef<HTMLDivElement>(null);
  const isInView = useInViewPause(containerRef);

  const { nodes, edges } = useMemo(() => {
    if (!issues || issues.length === 0) {
      return {
        nodes: [
          {
            id: "safe-node",
            position: { x: 250, y: 150 },
            data: { label: "🛡️ Repository Verified Secure - No Active Exploits Found" },
            style: {
              background: "#052e16",
              color: "#4ade80",
              border: "1px solid #16a34a",
              padding: "16px",
              borderRadius: "12px",
              fontFamily: "var(--font-mono)",
              fontSize: "13px",
              fontWeight: "bold",
            },
          },
        ],
        edges: [],
      };
    }

    const mapNodes: any[] = [];
    const mapEdges: any[] = [];

    // Root repository node
    mapNodes.push({
      id: "repo-root",
      position: { x: 300, y: 30 },
      data: { label: "📁 Active Workspace Repository" },
      style: {
        background: "hsl(var(--surface))",
        color: "hsl(var(--foreground))",
        border: "2px solid hsl(var(--border))",
        padding: "12px 20px",
        borderRadius: "10px",
        fontFamily: "var(--font-heading)",
        fontWeight: "bold",
        fontSize: "13px",
        boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
      },
    });

    // Group findings by file
    const fileGroups: { [file: string]: any[] } = {};
    issues.forEach((iss) => {
      const file = iss.deterministic?.file || iss.filePath || "unknown";
      if (!fileGroups[file]) fileGroups[file] = [];
      fileGroups[file].push(iss);
    });

    const fileKeys = Object.keys(fileGroups);
    const spacingX = 320;
    const startX = 300 - Math.floor((fileKeys.length - 1) / 2) * spacingX;

    fileKeys.forEach((file, fIdx) => {
      const fileNodeId = `file-${fIdx}`;
      const fileIssues = fileGroups[file];
      const hasCritical = fileIssues.some((i) => (i.metadata?.severity || i.finding?.severity) === "CRITICAL");
      const hasHigh = fileIssues.some((i) => (i.metadata?.severity || i.finding?.severity) === "HIGH");

      const borderColor = hasCritical ? "#ef4444" : hasHigh ? "#f59e0b" : "#3b82f6";
      const bgColor = hasCritical ? "rgba(239, 68, 68, 0.08)" : hasHigh ? "rgba(245, 158, 11, 0.08)" : "rgba(59, 130, 246, 0.08)";

      mapNodes.push({
        id: fileNodeId,
        position: { x: startX + fIdx * spacingX, y: 160 },
        data: {
          label: (
            <div className="flex flex-col gap-1 text-left">
              <span className="font-mono font-bold text-xs text-foreground truncate">📄 {file.split("/").pop()}</span>
              <span className="text-[10px] font-mono uppercase text-muted-foreground">{fileIssues.length} Vulnerabilities Detected</span>
            </div>
          ),
          filePath: file,
          firstIssue: fileIssues[0],
        },
        style: {
          background: bgColor,
          border: `2px solid ${borderColor}`,
          padding: "12px 14px",
          borderRadius: "10px",
          cursor: "pointer",
          width: 250,
          boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
          transition: "transform 0.2s ease",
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

        const leafColor = sev === "CRITICAL" ? "#ef4444" : sev === "HIGH" ? "#f59e0b" : "#3b82f6";
        const isSelected = (selectedFinding?.findingId || selectedFinding?.id) === (iss.findingId || iss.id);

        mapNodes.push({
          id: leafId,
          position: { x: startX + fIdx * spacingX + (iIdx % 2 === 0 ? -15 : 15), y: 290 + iIdx * 110 },
          data: {
            label: (
              <div className="flex flex-col gap-1 text-left">
                <div className="flex items-center justify-between">
                  <span style={{ color: leafColor }} className="font-mono text-[10px] font-bold uppercase">
                    {sev === "CRITICAL" ? "🔴 Critical" : sev === "HIGH" ? "🟠 High" : "🟡 Medium"}
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground">Line {line}</span>
                </div>
                <span className="text-xs font-semibold tracking-tight text-foreground truncate">{title}</span>
              </div>
            ),
            issue: iss,
          },
          style: {
            background: isSelected ? "hsl(var(--surface-active))" : "hsl(var(--background))",
            border: isSelected ? `2px solid #ffffff` : `1.5px solid ${leafColor}`,
            padding: "10px 12px",
            borderRadius: "8px",
            cursor: "pointer",
            width: 230,
            boxShadow: isSelected ? "0 0 16px rgba(255,255,255,0.25)" : "none",
            transform: isSelected ? "scale(1.04)" : "scale(1)",
            transition: "all 0.2s ease",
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
  }, [issues, selectedFinding]);

  // Handle click on node to instantly synchronize Monaco, AI Panel, and selection
  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: any) => {
      if (node.data?.issue) {
        // Clicked a finding node
        const iss = node.data.issue;
        const file = iss.deterministic?.file || iss.filePath;
        const line = iss.deterministic?.lineNumber || iss.lineNumber || 1;
        if (file) {
          selectFile(file, line, iss);
        } else {
          selectFinding(iss);
        }
      } else if (node.data?.filePath) {
        // Clicked a file group node
        const iss = node.data.firstIssue;
        const line = iss?.deterministic?.lineNumber || iss?.lineNumber || 1;
        selectFile(node.data.filePath, line, iss);
      }
    },
    [selectFile, selectFinding]
  );

  return (
    <div ref={containerRef} className="w-full h-full bg-background relative overflow-hidden">
      <div className="absolute top-4 left-4 z-10 bg-surface/90 backdrop-blur-md border border-border-subtle p-3 rounded-xl shadow-lg pointer-events-none">
        <h4 className="text-xs font-heading font-bold text-foreground flex items-center gap-1.5">
          <span>🎯 Interactive Risk Map Synchronization</span>
        </h4>
        <p className="text-[11px] text-muted-foreground mt-0.5 max-w-xs">
          Clicking any node instantly switches Monaco to the exact vulnerable file & line and opens the AI copilot explanation.
        </p>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodeClick={handleNodeClick}
        fitView
        minZoom={0.2}
        maxZoom={1.8}
        defaultEdgeOptions={{ type: "smoothstep" }}
      >
        {isInView && <Background color="hsl(var(--border-subtle))" gap={20} />}
        <Controls className="bg-surface border border-border rounded-lg shadow-md overflow-hidden" />
      </ReactFlow>
    </div>
  );
};
