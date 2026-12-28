"use client";

import { useState, useMemo, useCallback } from "react";
import { ChevronRight, ChevronDown, File, Folder, Search, FileCode2, Terminal, Code2, Database } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import Editor from "@monaco-editor/react";
import { useTheme } from "next-themes";

// --- Types ---
type FileNode = {
  id: string;
  name: string;
  type: "file" | "directory";
  path: string;
  children?: FileNode[];
  language?: string;
  content?: string;
};

// --- Mock Data Generator ---
const mockTree: FileNode = {
  id: "root",
  name: "proofsec-xai",
  type: "directory",
  path: "/",
  children: [
    {
      id: "src", name: "src", type: "directory", path: "/src",
      children: [
        {
          id: "api", name: "api", type: "directory", path: "/src/api",
          children: [
            { id: "auth.ts", name: "auth.ts", type: "file", path: "/src/api/auth.ts", language: "typescript", content: "// src/api/auth.ts\nexport function login() {\n  // Vulnerable SQL Injection\n  db.execute(`SELECT * FROM users WHERE email='${email}'`);\n}" },
            { id: "users.go", name: "users.go", type: "file", path: "/src/api/users.go", language: "go", content: "package api\n\nfunc GetUsers() {\n\t// Go implementation\n}" },
            { id: "DataService.java", name: "DataService.java", type: "file", path: "/src/api/DataService.java", language: "java", content: "package com.proofsec.api;\n\npublic class DataService {\n    public void fetchData() {}\n}" },
          ]
        },
        {
          id: "components", name: "components", type: "directory", path: "/src/components",
          children: [
            { id: "Button.tsx", name: "Button.tsx", type: "file", path: "/src/components/Button.tsx", language: "typescript", content: "export const Button = () => <button>Click me</button>;" },
            { id: "utils.py", name: "utils.py", type: "file", path: "/src/components/utils.py", language: "python", content: "def sanitize_input(data):\n    return data" },
          ]
        },
        { id: "main.rs", name: "main.rs", type: "file", path: "/src/main.rs", language: "rust", content: "fn main() {\n    println!(\"Hello World\");\n}" },
        { id: "core.cpp", name: "core.cpp", type: "file", path: "/src/core.cpp", language: "cpp", content: "#include <iostream>\n\nint main() {\n    return 0;\n}" },
        { id: "LegacyService.cs", name: "LegacyService.cs", type: "file", path: "/src/LegacyService.cs", language: "csharp", content: "namespace ProofSec {\n    public class LegacyService {}\n}" },
        { id: "index.php", name: "index.php", type: "file", path: "/src/index.php", language: "php", content: "<?php\necho 'ProofSec';\n?>" },
      ]
    },
    { id: "package.json", name: "package.json", type: "file", path: "/package.json", language: "json", content: "{\n  \"name\": \"proofsec-xai\",\n  \"version\": \"1.0.0\"\n}" },
    { id: "docker-compose.yml", name: "docker-compose.yml", type: "file", path: "/docker-compose.yml", language: "yaml", content: "version: '3'\nservices:\n  db:\n    image: postgres" },
    { id: "README.md", name: "README.md", type: "file", path: "/README.md", language: "markdown", content: "# ProofSec XAI\n\nSecurity Investigation OS." },
  ]
};

// Flatten tree for virtualization / simple rendering
type FlattenedNode = {
  node: FileNode;
  depth: number;
  isExpanded: boolean;
  isVisible: boolean;
};

export function RepositoryBrowser() {
  const { resolvedTheme } = useTheme();
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(["root", "src", "api"]));
  const [selectedFile, setSelectedFile] = useState<FileNode | null>(null);

  // Flatten the tree
  const flattenedTree = useMemo(() => {
    const result: FlattenedNode[] = [];
    
    function traverse(node: FileNode, depth: number, isVisible: boolean) {
      const isExpanded = expandedFolders.has(node.id);
      
      // Filter logic: if there is a search query, only show matching nodes or their parents
      const matchesSearch = searchQuery === "" || node.name.toLowerCase().includes(searchQuery.toLowerCase());
      
      // We push the node if we are not searching, OR if we are searching and it matches
      result.push({
        node,
        depth,
        isExpanded,
        isVisible: isVisible && (searchQuery === "" || true) // Simplified visibility, search expands all
      });

      if (node.children) {
        node.children.forEach(child => {
          // If searching, force expand everything and show if it matches.
          const childVisible = searchQuery !== "" ? true : (isVisible && isExpanded);
          traverse(child, depth + 1, childVisible);
        });
      }
    }

    traverse(mockTree, 0, true);
    
    if (searchQuery !== "") {
      // Filter the flattened result to only those matching or parents of matching
      const matchedPaths = new Set(result.filter(n => n.node.name.toLowerCase().includes(searchQuery.toLowerCase())).map(n => n.node.path));
      return result.filter(n => {
        if (n.node.name.toLowerCase().includes(searchQuery.toLowerCase())) return true;
        // Keep directories that contain matched paths
        return Array.from(matchedPaths).some(p => p.startsWith(n.node.path + "/"));
      });
    }

    return result.filter(n => n.isVisible);
  }, [expandedFolders, searchQuery]);

  const toggleFolder = useCallback((id: string) => {
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const getFileIcon = (fileName: string) => {
    if (fileName.endsWith('.ts') || fileName.endsWith('.tsx') || fileName.endsWith('.js')) return <Code2 className="w-4 h-4 text-blue-400" />;
    if (fileName.endsWith('.java') || fileName.endsWith('.cs') || fileName.endsWith('.cpp')) return <FileCode2 className="w-4 h-4 text-purple-400" />;
    if (fileName.endsWith('.py') || fileName.endsWith('.go') || fileName.endsWith('.rs')) return <Terminal className="w-4 h-4 text-green-400" />;
    if (fileName.endsWith('.json') || fileName.endsWith('.yml') || fileName.endsWith('.yaml')) return <Database className="w-4 h-4 text-yellow-400" />;
    return <File className="w-4 h-4 text-muted-foreground" />;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 h-[700px]">
      
      {/* Sidebar: File Tree */}
      <Card className="col-span-1 border-border-subtle overflow-hidden bg-surface/50 flex flex-col">
        <div className="p-3 border-b border-border-subtle bg-surface-active/50">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input 
              placeholder="Search files..." 
              className="h-8 pl-8 text-xs bg-background/50"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 custom-scrollbar">
          {flattenedTree.map(({ node, depth, isExpanded }) => (
            <div 
              key={node.id}
              className={`flex items-center gap-1.5 px-2 py-1.5 rounded cursor-pointer text-sm select-none transition-colors ${selectedFile?.id === node.id ? 'bg-[var(--accent-info)]/10 text-[var(--accent-info)] border border-[var(--accent-info)]/20' : 'hover:bg-surface-active text-foreground'}`}
              style={{ paddingLeft: `${depth * 12 + 8}px` }}
              onClick={() => {
                if (node.type === "directory") {
                  toggleFolder(node.id);
                } else {
                  setSelectedFile(node);
                }
              }}
            >
              <div className="w-4 h-4 flex items-center justify-center text-muted-foreground">
                {node.type === "directory" ? (
                  isExpanded || searchQuery !== "" ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />
                ) : (
                  getFileIcon(node.name)
                )}
              </div>
              <span className="truncate flex-1">{node.name}</span>
            </div>
          ))}
          {flattenedTree.length === 0 && (
            <div className="p-4 text-center text-xs text-muted-foreground">
              No files match your search.
            </div>
          )}
        </div>
      </Card>

      {/* Main Content: Monaco Editor */}
      <Card className="col-span-1 md:col-span-3 border-border-subtle overflow-hidden flex flex-col bg-[#1e1e1e]">
        {selectedFile ? (
          <>
            <div className="flex items-center justify-between px-4 py-2 border-b border-[#333] bg-[#252526]">
              <div className="flex items-center gap-2">
                {getFileIcon(selectedFile.name)}
                <span className="text-sm font-mono text-[#ccc]">{selectedFile.path}</span>
              </div>
              <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-[#1e1e1e] text-[#888] border-[#333]">Read Only</Badge>
            </div>
            <div className="flex-1 relative">
              <Editor
                height="100%"
                language={selectedFile.language || "plaintext"}
                theme={resolvedTheme === "dark" ? "vs-dark" : "light"}
                value={selectedFile.content || "// File content empty or lazy loaded"}
                options={{
                  readOnly: true,
                  minimap: { enabled: false },
                  fontSize: 14,
                  fontFamily: 'var(--font-geist-mono), monospace',
                  scrollBeyondLastLine: false,
                  smoothScrolling: true,
                  padding: { top: 16 }
                }}
              />
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-[#666]">
            <Code2 className="w-12 h-12 mb-4 opacity-50" />
            <p className="text-sm">Select a file to view its contents.</p>
          </div>
        )}
      </Card>

    </div>
  );
}
