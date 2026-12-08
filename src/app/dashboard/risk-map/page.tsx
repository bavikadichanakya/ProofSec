"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Folder, File, ShieldAlert, AlertTriangle, ShieldCheck, Search, Filter, Bug } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const MOCK_FILE_TREE = [
  {
    name: "src",
    type: "folder",
    children: [
      {
        name: "app",
        type: "folder",
        children: [
          { name: "layout.tsx", type: "file", risk: "LOW", issues: 0 },
          { name: "page.tsx", type: "file", risk: "LOW", issues: 0 },
          {
            name: "api",
            type: "folder",
            children: [
              { name: "auth", type: "folder", children: [{ name: "route.ts", type: "file", risk: "CRITICAL", issues: 3 }] },
              { name: "users", type: "folder", children: [{ name: "route.ts", type: "file", risk: "HIGH", issues: 1 }] },
              { name: "posts", type: "folder", children: [{ name: "route.ts", type: "file", risk: "LOW", issues: 0 }] },
            ]
          }
        ]
      },
      {
        name: "components",
        type: "folder",
        children: [
          { name: "ui", type: "folder", children: [{ name: "button.tsx", type: "file", risk: "LOW", issues: 0 }] },
          { name: "auth-form.tsx", type: "file", risk: "MEDIUM", issues: 2 },
          { name: "navbar.tsx", type: "file", risk: "LOW", issues: 0 }
        ]
      },
      {
        name: "lib",
        type: "folder",
        children: [
          { name: "utils.ts", type: "file", risk: "LOW", issues: 0 },
          { name: "db.ts", type: "file", risk: "HIGH", issues: 2 },
        ]
      }
    ]
  },
  { name: "package.json", type: "file", risk: "MEDIUM", issues: 1 },
  { name: ".env.example", type: "file", risk: "LOW", issues: 0 },
  { name: "prisma", type: "folder", children: [{ name: "schema.prisma", type: "file", risk: "LOW", issues: 0 }] }
];

const getBadgeVariant = (risk: string) => {
  switch (risk) {
    case "CRITICAL": return "critical";
    case "HIGH": return "warning";
    case "MEDIUM": return "info";
    default: return "verified";
  }
};

const getRiskIcon = (risk: string) => {
  switch (risk) {
    case "CRITICAL": return <ShieldAlert className="w-4 h-4 text-[var(--accent-critical)]" />;
    case "HIGH": return <AlertTriangle className="w-4 h-4 text-[var(--accent-warning)]" />;
    case "MEDIUM": return <Bug className="w-4 h-4 text-[var(--accent-info)]" />;
    default: return <ShieldCheck className="w-4 h-4 text-[var(--accent-verified)]" />;
  }
};

const TreeNode = ({ node, depth = 0 }: { node: any, depth?: number }) => {
  const [isOpen, setIsOpen] = useState(true);

  if (node.type === "file") {
    return (
      <div 
        className="flex items-center justify-between py-2 px-3 hover:bg-surface-hover rounded-lg group transition-colors duration-[var(--animate-duration-hover)] border border-transparent hover:border-border-subtle"
        style={{ marginLeft: `${depth * 20}px` }}
      >
        <div className="flex items-center gap-2">
          <File className="w-4 h-4 text-muted-foreground" />
          <span className="text-[13px] font-mono text-foreground">{node.name}</span>
        </div>
        <div className="flex items-center gap-4 opacity-80 group-hover:opacity-100 transition-opacity">
          {node.issues > 0 && <span className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{node.issues} issues</span>}
          <Badge variant={getBadgeVariant(node.risk)} className="w-24 justify-center text-[10px] py-0.5">
            {getRiskIcon(node.risk)} <span className="ml-1.5">{node.risk}</span>
          </Badge>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div 
        className="flex items-center gap-2 py-2 px-3 hover:bg-surface-active rounded-lg cursor-pointer text-muted-foreground hover:text-foreground transition-colors duration-[var(--animate-duration-hover)]"
        style={{ marginLeft: `${depth * 20}px` }}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Folder className={`w-4 h-4 transition-colors ${isOpen ? 'text-foreground' : 'text-muted-foreground'}`} />
        <span className={`text-[13px] font-mono transition-colors ${isOpen ? 'text-foreground font-semibold' : 'font-medium'}`}>{node.name}</span>
      </div>
      <div className={`overflow-hidden transition-all duration-[var(--animate-duration-panel)] ease-[var(--animate-ease-spring)] ${isOpen ? 'opacity-100 max-h-[2000px]' : 'opacity-0 max-h-0'}`}>
        {node.children?.map((child: any, idx: number) => (
          <TreeNode key={idx} node={child} depth={depth + 1} />
        ))}
      </div>
    </div>
  );
};

export default function RiskMapPage() {
  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-heading font-semibold tracking-tight text-foreground mb-2">Repository Risk Map</h1>
          <p className="text-[15px] text-muted-foreground">Visualize vulnerability distribution across your codebase.</p>
        </div>
        <div className="flex gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Search files..." 
              className="pl-9 pr-4 py-2 bg-surface-active border border-border-subtle rounded-lg text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-foreground w-64 transition-shadow"
            />
          </div>
          <button className="flex items-center gap-2 px-4 py-2 bg-surface border border-border-subtle rounded-lg text-sm text-foreground hover:bg-surface-hover transition-colors shadow-sm">
            <Filter className="w-4 h-4" /> Filter
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card 
          className="border-[var(--accent-critical)]/20 shadow-sm hover:-translate-y-0.5 transition-transform"
          style={{ backgroundColor: 'color-mix(in srgb, var(--accent-critical) 5%, transparent)' }}
        >
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-[var(--accent-critical)] uppercase tracking-widest mb-1.5">Critical Files</p>
              <p className="text-3xl font-heading font-semibold text-foreground">1</p>
            </div>
            <ShieldAlert className="w-8 h-8 text-[var(--accent-critical)] opacity-50" />
          </CardContent>
        </Card>
        <Card 
          className="border-[var(--accent-warning)]/20 shadow-sm hover:-translate-y-0.5 transition-transform"
          style={{ backgroundColor: 'color-mix(in srgb, var(--accent-warning) 5%, transparent)' }}
        >
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-[var(--accent-warning)] uppercase tracking-widest mb-1.5">High Risk Files</p>
              <p className="text-3xl font-heading font-semibold text-foreground">2</p>
            </div>
            <AlertTriangle className="w-8 h-8 text-[var(--accent-warning)] opacity-50" />
          </CardContent>
        </Card>
        <Card 
          className="border-[var(--accent-info)]/20 shadow-sm hover:-translate-y-0.5 transition-transform"
          style={{ backgroundColor: 'color-mix(in srgb, var(--accent-info) 5%, transparent)' }}
        >
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-[var(--accent-info)] uppercase tracking-widest mb-1.5">Medium Risk</p>
              <p className="text-3xl font-heading font-semibold text-foreground">2</p>
            </div>
            <Bug className="w-8 h-8 text-[var(--accent-info)] opacity-50" />
          </CardContent>
        </Card>
        <Card 
          className="border-[var(--accent-verified)]/20 shadow-sm hover:-translate-y-0.5 transition-transform"
          style={{ backgroundColor: 'color-mix(in srgb, var(--accent-verified) 5%, transparent)' }}
        >
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-[var(--accent-verified)] uppercase tracking-widest mb-1.5">Secure Files</p>
              <p className="text-3xl font-heading font-semibold text-foreground">9</p>
            </div>
            <ShieldCheck className="w-8 h-8 text-[var(--accent-verified)] opacity-50" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>File Explorer</CardTitle>
          <CardDescription>Drill down into specific directories to locate risky code.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="bg-surface border border-border-subtle rounded-xl p-3 max-h-[600px] overflow-auto shadow-inner">
            {MOCK_FILE_TREE.map((node, idx) => (
              <TreeNode key={idx} node={node} />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
