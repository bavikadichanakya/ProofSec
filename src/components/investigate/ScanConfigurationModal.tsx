"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { X, Play, Settings, RefreshCw, GitBranch, ChevronDown, Shield, Terminal, Zap, Fingerprint, Bug, BrainCircuit } from "lucide-react";
import { Routes } from "@/lib/routes";

interface ScanConfigurationModalProps {
  children?: React.ReactElement;
  repoName: string;
  repoId: string;
  defaultBranch?: string;
  defaultCommit?: string;
}

export function ScanConfigurationModal({ children, repoName, repoId, defaultBranch = "main", defaultCommit = "HEAD" }: ScanConfigurationModalProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [branch, setBranch] = useState(defaultBranch);
  const [commit, setCommit] = useState(defaultCommit);
  const [ruleset, setRuleset] = useState("standard");
  const [ignoredPaths, setIgnoredPaths] = useState("node_modules, dist, .git");
  const [depth, setDepth] = useState("full");
  
  // Engines
  const [engines, setEngines] = useState({
    semgrep: true,
    ai: true,
    secrets: true,
    codeql: false // Future
  });

  const handleStartInvestigation = async (e: React.MouseEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      let owner = "";
      let repo = repoName;
      if (repoName.includes("/")) {
        const parts = repoName.split("/");
        owner = parts[0];
        repo = parts[1];
      }

      const res = await fetch("/api/investigations/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoId,
          owner,
          repo,
          branch,
          commitSha: commit || "HEAD"
        })
      });

      let invId: string | undefined = undefined;
      if (res.ok || res.status === 202) {
        const data = await res.json();
        invId = data.investigationId;
      } else {
        console.warn("API investigation creation returned non-200, continuing with UI pipeline monitoring...");
      }
      
      setOpen(false);
      router.push(Routes.investigatePipeline(repoId, branch, invId));
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={children || (
          <Button>
            <Zap className="w-4 h-4 mr-2" /> Start Investigation
          </Button>
        )}
      />
      
      <DialogContent className="sm:max-w-[420px] bg-surface/95 backdrop-blur-xl border-border-subtle shadow-2xl p-4">
        <DialogHeader className="mb-1">
          <DialogTitle className="flex items-center gap-2 text-[15px] font-heading tracking-tight">
            <Shield className="w-3.5 h-3.5 text-primary" />
            Configure Investigation
          </DialogTitle>
          <DialogDescription className="text-[11px]">
            Parameters for <span className="font-mono text-foreground font-semibold bg-surface-active px-1 py-0.5 rounded border border-border-subtle">{repoName}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          
          {/* Target Section */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">Branch</Label>
              <Input 
                value={branch} 
                onChange={(e) => setBranch(e.target.value)} 
                className="bg-background/50 font-mono text-[11px] h-7 px-2" 
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">Commit</Label>
              <Input 
                value={commit} 
                onChange={(e) => setCommit(e.target.value)} 
                className="bg-background/50 font-mono text-[11px] h-7 px-2" 
                placeholder="HEAD"
              />
            </div>
          </div>

          <div className="h-px bg-border-subtle my-0.5" />

          {/* Engines Section */}
          <div className="space-y-2">
            <Label className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">Analysis Engines</Label>
            
            <div className="grid grid-cols-2 gap-2">
              <div 
                className={`flex items-center space-x-2 p-1.5 rounded-md border cursor-pointer transition-colors ${engines.semgrep ? 'border-primary/50 bg-primary/5' : 'border-border-subtle bg-surface-active/30'}`}
                onClick={() => setEngines(prev => ({...prev, semgrep: !prev.semgrep}))}
              >
                <div className={`w-3 h-3 rounded-sm flex items-center justify-center border ${engines.semgrep ? 'bg-primary border-primary' : 'border-muted-foreground/30'}`}>
                  {engines.semgrep && <div className="w-1.5 h-1.5 bg-background rounded-sm" />}
                </div>
                <div className="flex-1 leading-none">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
                    <Terminal className="w-2.5 h-2.5" /> Semgrep
                  </div>
                </div>
              </div>

              <div 
                className={`flex items-center space-x-2 p-1.5 rounded-md border cursor-pointer transition-colors ${engines.ai ? 'border-purple-400/50 bg-purple-400/5' : 'border-border-subtle bg-surface-active/30'}`}
                onClick={() => setEngines(prev => ({...prev, ai: !prev.ai}))}
              >
                <div className={`w-3 h-3 rounded-sm flex items-center justify-center border ${engines.ai ? 'bg-purple-400 border-purple-400' : 'border-muted-foreground/30'}`}>
                  {engines.ai && <div className="w-1.5 h-1.5 bg-background rounded-sm" />}
                </div>
                <div className="flex-1 leading-none">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
                    <BrainCircuit className="w-2.5 h-2.5 text-purple-400" /> AI Filter
                  </div>
                </div>
              </div>

              <div 
                className={`flex items-center space-x-2 p-1.5 rounded-md border cursor-pointer transition-colors ${engines.secrets ? 'border-yellow-400/50 bg-yellow-400/5' : 'border-border-subtle bg-surface-active/30'}`}
                onClick={() => setEngines(prev => ({...prev, secrets: !prev.secrets}))}
              >
                <div className={`w-3 h-3 rounded-sm flex items-center justify-center border ${engines.secrets ? 'bg-yellow-400 border-yellow-400' : 'border-muted-foreground/30'}`}>
                  {engines.secrets && <div className="w-1.5 h-1.5 bg-background rounded-sm" />}
                </div>
                <div className="flex-1 leading-none">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
                    <Fingerprint className="w-2.5 h-2.5 text-yellow-400" /> Secrets
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2 p-1.5 rounded-md border border-border-subtle bg-surface-active/10 opacity-50 cursor-not-allowed">
                <div className="w-3 h-3 rounded-sm border border-muted-foreground/30" />
                <div className="flex-1 leading-none">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                    <Bug className="w-2.5 h-2.5" /> CodeQL <span className="text-[8px]">(Soon)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="h-px bg-border-subtle my-0.5" />

          {/* Configuration Section */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">Ruleset</Label>
              <Select value={ruleset} onValueChange={(v) => setRuleset(v || "standard")}>
                <SelectTrigger className="bg-background/50 h-7 text-[11px] px-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="standard" className="text-[11px]">Standard (OWASP 10)</SelectItem>
                  <SelectItem value="strict" className="text-[11px]">Strict (All Rules)</SelectItem>
                  <SelectItem value="custom" className="text-[11px]">Custom Config</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-1">
              <Label className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">Depth</Label>
              <Select value={depth} onValueChange={(v) => setDepth(v || "full")}>
                <SelectTrigger className="bg-background/50 h-7 text-[11px] px-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fast" className="text-[11px]">Incremental</SelectItem>
                  <SelectItem value="full" className="text-[11px]">Deep Scan</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">Ignored Paths</Label>
            <Input 
              value={ignoredPaths} 
              onChange={(e) => setIgnoredPaths(e.target.value)} 
              className="bg-background/50 text-[11px] h-7 px-2 font-mono" 
            />
          </div>

        </div>
        
        <DialogFooter className="border-t border-border-subtle pt-3 mt-1">
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting} className="text-xs">
            Cancel
          </Button>
          <Button type="button" size="sm" onClick={handleStartInvestigation} disabled={isSubmitting} className="shadow-md text-xs font-semibold">
            {isSubmitting ? (
              <div className="w-3.5 h-3.5 border-2 border-background/30 border-t-background rounded-full animate-spin mr-2" />
            ) : (
              <Zap className="w-3.5 h-3.5 mr-2 text-white" /> 
            )}
            {isSubmitting ? "Queueing..." : "Start Investigation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
