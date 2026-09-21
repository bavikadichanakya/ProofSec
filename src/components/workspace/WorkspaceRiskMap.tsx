"use client";

import React, { useMemo, useCallback } from "react";
import dynamic from "next/dynamic";
import { useWorkspace } from "./WorkspaceContext";
import { ShieldAlert, AlertTriangle, Bug, ShieldCheck, FileCode } from "lucide-react";
import { Handle, Position } from "@xyflow/react";

const ReactFlow = dynamic(() => import("@xyflow/react").then((mod) => mod.ReactFlow), { ssr: false });
const Background = dynamic(() => import("@xyflow/react").then((mod) => mod.Background), { ssr: false });
const Controls = dynamic(() => import("@xyflow/react").then((mod) => mod.Controls), { ssr: false });
import "@xyflow/react/dist/style.css";

// Custom Nodes
const RepositoryNode = ({ data }: any) => (
  <div className="bg-surface border-2 border-border px-5 py-3 rounded-xl shadow-lg flex items-center gap-3">
    <div className="bg-primary/20 p-2 rounded-lg text-primary">
      <ShieldCheck className="w-5 h-5" />
    </div>
    <div className="flex flex-col">
      <span className="font-heading font-bold text-sm text-foreground">Active Workspace</span>
      <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider">Root Repository</span>
    </div>
    <Handle type="source" position={Position.Bottom} className="w-2 h-2 !bg-border-subtle" />
  </div>
);

const FileNode = ({ data }: any) => (
  <div className="bg-background/80 backdrop-blur border-2 px-4 py-3 rounded-xl shadow-md min-w-[200px]" style={{ borderColor: data.borderColor }}>
    <Handle type="target" position={Position.Top} className="w-2 h-2 !bg-border-subtle" />
    <div className="flex items-center gap-2 mb-1">
      <FileCode className="w-4 h-4 text-muted-foreground" />
      <span className="font-mono font-bold text-xs text-foreground truncate">{data.fileName}</span>
    </div>
    <div className="text-[10px] font-mono uppercase text-muted-foreground">
      {data.issueCount} Vulnerabilities
    </div>
    <Handle type="source" position={Position.Bottom} className="w-2 h-2 !bg-border-subtle" />
  </div>
);

const FindingNode = ({ data }: any) => (
  <div className={`bg-surface border-[1.5px] p-3 rounded-lg w-[260px] shadow-sm transition-all duration-300 ${data.isSelected ? 'shadow-[0_0_20px_rgba(255,255,255,0.15)] scale-[1.02] ring-2 ring-white border-white' : ''}`} style={{ borderColor: data.isSelected ? 'white' : data.leafColor }}>
    <Handle type="target" position={Position.Top} className="w-2 h-2 !bg-border-subtle" />
    <div className="flex flex-col gap-1.5 text-left">
      <div className="flex items-center justify-between">
        <span style={{ color: data.leafColor }} className="font-mono text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-sm bg-background/50">
          {data.severityLabel}
        </span>
        <span className="text-[10px] font-mono text-muted-foreground bg-surface-active px-1.5 py-0.5 rounded-sm">Line {data.line}</span>
      </div>
      <p className="text-xs font-sans font-medium leading-relaxed text-foreground/90 line-clamp-3 whitespace-normal break-words">
        {data.title}
      </p>
    </div>
  </div>
);

const nodeTypes = {
  repository: RepositoryNode,
  file: FileNode,
  finding: FindingNode,
};

export const WorkspaceRiskMap: React.FC = () => {
  const { issues, selectFile, selectFinding, selectedFinding } = useWorkspace();

  const { nodes, edges } = useMemo(() => {
    if (!issues || issues.length === 0) {
      return {
        nodes: [{
          id: "safe-node",
          type: "default",
          position: { x: 250, y: 150 },
          data: { label: "🛡️ Repository Verified Secure - No Active Exploits Found" },
          style: {
            background: "#052e16", color: "#4ade80", border: "1px solid #16a34a", padding: "16px", borderRadius: "12px", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "bold",
          },
        }],
        edges: [],
      };
    }

    const mapNodes: any[] = [];
    const mapEdges: any[] = [];

    // Root
    mapNodes.push({
      id: "repo-root",
      type: "repository",
      position: { x: 400, y: 40 },
      data: {},
    });

    // Group findings
    const fileGroups: { [file: string]: any[] } = {};
    issues.forEach((iss) => {
      const file = iss.deterministic?.file || iss.filePath || "unknown";
      if (!fileGroups[file]) fileGroups[file] = [];
      fileGroups[file].push(iss);
    });

    const fileKeys = Object.keys(fileGroups);
    const leafSpacingX = 290;
    const layoutData: any[] = [];
    let currentX = 0;

    // Calculate required widths and positions
    fileKeys.forEach((file) => {
      const fileIssues = fileGroups[file];
      const width = Math.max(1, fileIssues.length) * leafSpacingX;
      layoutData.push({
        file,
        issues: fileIssues,
        centerX: currentX + width / 2,
        startX: currentX + leafSpacingX / 2,
      });
      currentX += width + 80; // 80px gap between different file groups
    });

    const totalWidth = currentX - 80;
    const offsetX = -totalWidth / 2; // Center the entire graph around x=0

    // Root Node
    mapNodes.push({
      id: "repo-root",
      type: "repository",
      position: { x: offsetX + totalWidth / 2 - 125, y: 0 }, // 125 is approx half width of root node
      data: {},
    });

    layoutData.forEach((data, fIdx) => {
      const fileNodeId = `file-${fIdx}`;
      const hasCritical = data.issues.some((i: any) => (i.metadata?.severity || i.finding?.severity) === "CRITICAL");
      const hasHigh = data.issues.some((i: any) => (i.metadata?.severity || i.finding?.severity) === "HIGH");
      const borderColor = hasCritical ? "#ef4444" : hasHigh ? "#f59e0b" : "#3b82f6";

      // File Node
      mapNodes.push({
        id: fileNodeId,
        type: "file",
        position: { x: offsetX + data.centerX - 100, y: 150 }, // 100 is approx half width of file node
        data: {
          fileName: data.file.split("/").pop(),
          issueCount: data.issues.length,
          borderColor,
          filePath: data.file,
          firstIssue: data.issues[0],
        },
      });

      // Edge from Root to File
      mapEdges.push({
        id: `e-root-${fileNodeId}`,
        source: "repo-root",
        target: fileNodeId,
        type: "smoothstep",
        animated: true,
        style: { stroke: borderColor, strokeWidth: 2 },
      });

      // Finding Nodes (Fanned out horizontally)
      data.issues.forEach((iss: any, iIdx: number) => {
        const leafId = `leaf-${fIdx}-${iIdx}`;
        const sev = (iss.metadata?.severity || iss.finding?.severity || "MEDIUM").toUpperCase();
        const line = iss.deterministic?.lineNumber || iss.lineNumber || 1;
        const title = iss.metadata?.title || iss.finding?.title || "Security Vulnerability";
        const leafColor = sev === "CRITICAL" ? "#ef4444" : sev === "HIGH" ? "#f59e0b" : "#3b82f6";
        const isSelected = (selectedFinding?.findingId || selectedFinding?.id) === (iss.findingId || iss.id);

        mapNodes.push({
          id: leafId,
          type: "finding",
          position: { 
            x: offsetX + data.startX + (iIdx * leafSpacingX) - 130, // 130 is exactly half of w-[260px]
            y: 320 
          },
          data: {
            title, line, severityLabel: sev === "CRITICAL" ? "Critical" : sev === "HIGH" ? "High" : "Medium", leafColor, isSelected, issue: iss
          },
        });

        mapEdges.push({
          id: `e-${fileNodeId}-${leafId}`,
          source: fileNodeId,
          target: leafId,
          type: "smoothstep",
          style: { stroke: leafColor, strokeWidth: 1.5, strokeDasharray: isSelected ? "none" : "4" },
        });
      });
    });

    return { nodes: mapNodes, edges: mapEdges };
  }, [issues, selectedFinding]);

  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: any) => {
      if (node.data?.issue) {
        const iss = node.data.issue;
        const file = iss.deterministic?.file || iss.filePath;
        const line = iss.deterministic?.lineNumber || iss.lineNumber || 1;
        if (file) selectFile(file, line, iss);
        else selectFinding(iss);
      } else if (node.data?.filePath) {
        const iss = node.data.firstIssue;
        const line = iss?.deterministic?.lineNumber || iss?.lineNumber || 1;
        selectFile(node.data.filePath, line, iss);
      }
    },
    [selectFile, selectFinding]
  );

  return (
    <div className="w-full h-full bg-background relative overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={handleNodeClick}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.1}
        maxZoom={1.5}
        nodesDraggable={true}
        nodesConnectable={false}
      >
        <Background color="hsl(var(--border-subtle))" gap={24} size={2} />
        <Controls className="bg-surface border border-border rounded-lg shadow-md overflow-hidden fill-foreground text-foreground" />
      </ReactFlow>
    </div>
  );
};
