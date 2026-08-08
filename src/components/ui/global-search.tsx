"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Search, FolderGit2, File, ShieldAlert, Search as SearchIcon, GitBranch, GitCommit, Bot } from "lucide-react";

export function GlobalSearch() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="p-0 overflow-hidden max-w-2xl bg-surface/95 backdrop-blur-md border border-border-subtle shadow-2xl">
        <div className="flex items-center px-4 py-3 border-b border-border-subtle bg-background/50">
          <Search className="w-5 h-5 text-muted-foreground mr-3" />
          <input 
            className="flex-1 bg-transparent border-none outline-none text-foreground placeholder:text-muted-foreground/70" 
            placeholder="Search is not available yet..."
            disabled
          />
          <kbd className="ml-2 pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border border-border-subtle bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
            <span className="text-xs">ESC</span>
          </kbd>
        </div>
        
        <div className="p-6 text-center space-y-6">
          <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
            <SearchIcon className="w-6 h-6 text-primary" />
          </div>
          
          <div>
            <h3 className="text-lg font-semibold text-foreground">Global Search</h3>
            <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">
              Search is not available yet. It will allow searching across:
            </p>
          </div>
          
          <div className="grid grid-cols-2 gap-3 max-w-md mx-auto text-left">
            <div className="flex items-center gap-2 text-sm text-muted-foreground p-2 rounded-md bg-background/50 border border-border-subtle">
              <FolderGit2 className="w-4 h-4" /> Repositories
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground p-2 rounded-md bg-background/50 border border-border-subtle">
              <File className="w-4 h-4" /> Files
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground p-2 rounded-md bg-background/50 border border-border-subtle">
              <ShieldAlert className="w-4 h-4" /> Findings
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground p-2 rounded-md bg-background/50 border border-border-subtle">
              <SearchIcon className="w-4 h-4" /> Investigations
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground p-2 rounded-md bg-background/50 border border-border-subtle">
              <GitBranch className="w-4 h-4" /> Branches
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground p-2 rounded-md bg-background/50 border border-border-subtle">
              <GitCommit className="w-4 h-4" /> Commits
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground p-2 rounded-md bg-background/50 border border-border-subtle col-span-2">
              <Bot className="w-4 h-4" /> AI Conversations
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
