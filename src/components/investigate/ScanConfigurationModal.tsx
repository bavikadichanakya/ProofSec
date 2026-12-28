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
      
      <DialogContent className="sm:max-w-[560px] max-h-[88dvh] flex flex-col overflow-hidden p-0 gap-0 bg-surface/95 border-border-subtle shadow-2xl">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border-subtle shrink-0">
          <DialogTitle className="flex items-center gap-2 text-lg font-heading tracking-tight pr-8">
            <Shield className="w-4 h-4 text-primary shrink-0" />
            Configure Investigation
          </DialogTitle>
          <DialogDescription className="text-xs">
            Customize the security pipeline parameters for <span className="font-mono text-foreground font-semibold bg-surface-active px-1.5 py-0.5 rounded">{repoName}</span>.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          
          {/* Target Section */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Branch</Label>
              <Input 
                value={branch} 
                onChange={(e) => setBranch(e.target.value)} 
                className="bg-background/60 font-mono text-xs h-9" 
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Commit (Optional)</Label>
              <Input 
                value={commit} 
                onChange={(e) => setCommit(e.target.value)} 
                className="bg-background/60 font-mono text-xs h-9" 
              />
            </div>
          </div>

          <div className="h-px bg-border-subtle" />

          {/* Engines Section */}
          <div className="space-y-2.5">
            <Label className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Enabled Engines</Label>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex items-start space-x-2.5 p-2.5 rounded-xl border border-border-subtle bg-surface-active/30">
                <Switch 
                  id="engine-semgrep" 
                  checked={engines.semgrep}
                  onCheckedChange={(c) => setEngines(prev => ({...prev, semgrep: c}))}
                />
                <div className="space-y-0.5 leading-none">
                  <Label htmlFor="engine-semgrep" className="flex items-center gap-1.5 cursor-pointer text-xs">
                    <Terminal className="w-3.5 h-3.5" /> Semgrep
                  </Label>
                  <p className="text-[11px] text-muted-foreground leading-snug">Static application security testing</p>
                </div>
              </div>

              <div className="flex items-start space-x-2.5 p-2.5 rounded-xl border border-border-subtle bg-surface-active/30">
                <Switch 
                  id="engine-ai" 
                  checked={engines.ai}
                  onCheckedChange={(c) => setEngines(prev => ({...prev, ai: c}))}
                />
                <div className="space-y-0.5 leading-none">
                  <Label htmlFor="engine-ai" className="flex items-center gap-1.5 cursor-pointer text-xs">
                    <BrainCircuit className="w-3.5 h-3.5 text-purple-400" /> AI Validator
                  </Label>
                  <p className="text-[11px] text-muted-foreground leading-snug">False positive filtering &amp; context</p>
                </div>
              </div>

              <div className="flex items-start space-x-2.5 p-2.5 rounded-xl border border-border-subtle bg-surface-active/30">
                <Switch 
                  id="engine-secrets" 
                  checked={engines.secrets}
                  onCheckedChange={(c) => setEngines(prev => ({...prev, secrets: c}))}
                />
                <div className="space-y-0.5 leading-none">
                  <Label htmlFor="engine-secrets" className="flex items-center gap-1.5 cursor-pointer text-xs">
                    <Fingerprint className="w-3.5 h-3.5 text-yellow-400" /> Secrets Scanner
                  </Label>
                  <p className="text-[11px] text-muted-foreground leading-snug">Detect hardcoded credentials</p>
                </div>
              </div>

              <div className="flex items-start space-x-2.5 p-2.5 rounded-xl border border-border-subtle bg-surface-active/30 opacity-60">
                <Switch 
                  id="engine-codeql" 
                  checked={engines.codeql}
                  disabled
                />
                <div className="space-y-0.5 leading-none">
                  <Label htmlFor="engine-codeql" className="flex items-center gap-1.5 cursor-not-allowed text-xs">
                    <Bug className="w-3.5 h-3.5" /> CodeQL <span className="text-[9px] uppercase tracking-wider text-muted-foreground ml-1">(Future)</span>
                  </Label>
                  <p className="text-[11px] text-muted-foreground leading-snug">Deep semantic analysis</p>
                </div>
              </div>
            </div>
          </div>

          <div className="h-px bg-border-subtle" />

          {/* Configuration Section */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Ruleset</Label>
              <Select value={ruleset} onValueChange={(v) => setRuleset(v || "standard")}>
                <SelectTrigger className="bg-background/60 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="standard">Standard (OWASP Top 10)</SelectItem>
                  <SelectItem value="strict">Strict (All Rules)</SelectItem>
                  <SelectItem value="custom">Custom Configuration</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-1.5">
              <Label className="text-xs">Analysis Depth</Label>
              <Select value={depth} onValueChange={(v) => setDepth(v || "full")}>
                <SelectTrigger className="bg-background/60 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fast">Incremental (Changed Files)</SelectItem>
                  <SelectItem value="full">Deep Scan (Full Repository)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Ignored Paths</Label>
            <Input 
              value={ignoredPaths} 
              onChange={(e) => setIgnoredPaths(e.target.value)} 
              className="bg-background/60 text-xs h-9 font-mono" 
            />
            <p className="text-[11px] text-muted-foreground">Comma-separated list of directories to exclude.</p>
          </div>

        </div>
        
        <DialogFooter className="border-t border-border-subtle px-5 py-3.5 shrink-0 bg-background/40">
          <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="button" onClick={handleStartInvestigation} disabled={isSubmitting} className="shadow-md">
            {isSubmitting ? (
              <div className="w-4 h-4 border-2 border-background/30 border-t-background rounded-full animate-spin mr-2" />
            ) : (
              <Zap className="w-4 h-4 mr-2 text-[var(--accent-info)]" /> 
            )}
            {isSubmitting ? "Queueing Scan..." : "Start Investigation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
