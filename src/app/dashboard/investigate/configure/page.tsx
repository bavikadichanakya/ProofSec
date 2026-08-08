"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Play, GitBranch, GitCommit, FileCode2, Shield, Loader2, GitPullRequestDraft } from "lucide-react";
import { Routes } from "@/lib/routes";
import { useRouter, useSearchParams } from "next/navigation";
import { useReveal } from "@/lib/gsap/hooks";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/toast";

export default function ConfigureInvestigationPage() {
  const searchParams = useSearchParams();
  const owner = searchParams.get("owner");
  const repo = searchParams.get("repo");
  
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [commits, setCommits] = useState<any[]>([]);
  const [selectedCommit, setSelectedCommit] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingCommits, setIsLoadingCommits] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  
  const router = useRouter();
  const { toast } = useToast();
  const headerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useReveal(headerRef, { y: 20, opacity: 0, duration: 0.5 });
  useReveal(cardRef, { y: 30, opacity: 0, duration: 0.6, delay: 0.1 });

  const supabase = createClient();

  useEffect(() => {
    if (!owner || !repo) {
      router.push(Routes.investigate());
      return;
    }

    async function loadRepoData() {
      setIsLoading(true);
      
      try {
        // Fetch branches
        const branchRes = await fetch(`/api/github/branches?owner=${owner}&repo=${repo}`);
        if (branchRes.ok) {
          const branchData = await branchRes.json();
          setBranches(branchData);
          
          // Try to select default branch (main/master) or fallback to first
          const defaultBranch = branchData.find((b: any) => b.name === 'main' || b.name === 'master');
          if (defaultBranch) {
            setSelectedBranch(defaultBranch.name);
          } else if (branchData.length > 0) {
            setSelectedBranch(branchData[0].name);
          }
        }
      } catch (e) {
        console.error("Failed to fetch repo data", e);
      }
      
      setIsLoading(false);
    }
    
    loadRepoData();
  }, [owner, repo, router]);

  useEffect(() => {
    async function loadCommits() {
      if (!selectedBranch || !owner || !repo) return;
      setIsLoadingCommits(true);
      try {
        const res = await fetch(`/api/github/commits?owner=${owner}&repo=${repo}&sha=${selectedBranch}`);
        if (res.ok) {
          const commitData = await res.json();
          setCommits(commitData);
          if (commitData.length > 0) {
             setSelectedCommit(commitData[0].sha);
          }
        }
      } catch (e) {
         console.error("Failed to fetch commits", e);
      }
      setIsLoadingCommits(false);
    }
    loadCommits();
  }, [selectedBranch, owner, repo]);

  const handleStartInvestigation = async () => {
    setIsStarting(true);
    
    try {
      const res = await fetch("/api/investigations/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner,
          repo,
          branch: selectedBranch,
          commitSha: selectedCommit
        })
      });
      
      if (res.ok || res.status === 202) {
        const data = await res.json();
        router.push(Routes.investigatePipeline(data.repositoryId || repoId || owner, selectedBranch, data.investigationId));
      } else {
        const err = await res.json();
        toast({ variant: "error", title: "Failed to start investigation", description: err.error || err.details || "Unknown error" });
        setIsStarting(false);
      }
    } catch (e: any) {
      console.error(e);
      toast({ variant: "error", title: "Investigation Error", description: e.message || "Failed to start investigation." });
      setIsStarting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div ref={headerRef} className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()} className="mr-2">
          ←
        </Button>
        <div>
          <h1 className="text-3xl font-heading font-semibold tracking-tight text-foreground flex items-center gap-2">
            Configure Investigation
          </h1>
          <p className="text-muted-foreground mt-1 text-[15px]">
            Targeting <span className="font-semibold text-foreground">{owner}/{repo}</span>
          </p>
        </div>
      </div>

      <div ref={cardRef}>
        <Card className="border-border-subtle shadow-md">
          <CardHeader className="bg-surface/50 border-b border-border-subtle">
            <CardTitle>Scan Parameters</CardTitle>
            <CardDescription>Select the branch, commit, and engines for this scan.</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-8">
            
            {isLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Branch Selection */}
                  <div className="space-y-3">
                    <label className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2">
                      <GitBranch className="w-4 h-4 text-muted-foreground" /> Target Branch
                    </label>
                      <select 
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        value={selectedBranch}
                        onChange={(e) => setSelectedBranch(e.target.value)}
                        disabled={branches.length === 0}
                      >
                        {branches.length === 0 ? (
                          <option value="" className="text-foreground bg-background">No branches found</option>
                        ) : (
                          branches.map(b => (
                            <option key={b.name} value={b.name} className="text-foreground bg-background">{b.name}</option>
                          ))
                        )}
                      </select>
                  </div>

                  {/* Commit Selection */}
                  <div className="space-y-3">
                    <label className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2">
                      <GitCommit className="w-4 h-4 text-muted-foreground" /> Target Commit
                    </label>
                      <select 
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        value={selectedCommit}
                        onChange={(e) => setSelectedCommit(e.target.value)}
                        disabled={isLoadingCommits || commits.length === 0}
                      >
                        {isLoadingCommits ? (
                          <option value="" className="text-foreground bg-background">Loading commits...</option>
                        ) : commits.length === 0 ? (
                          <option value="" className="text-foreground bg-background">No commits found</option>
                        ) : (
                          commits.map(c => (
                            <option key={c.sha} value={c.sha} className="text-foreground bg-background">
                              {c.sha.substring(0, 7)} - {c.commit?.message?.substring(0, 40) || 'No message'}{c.commit?.message?.length > 40 ? '...' : ''}
                            </option>
                          ))
                        )}
                      </select>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2 border-b border-border-subtle pb-2">
                    <Shield className="w-4 h-4 text-muted-foreground" /> Security Engines
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="flex items-start space-x-3 p-4 rounded-lg border border-border bg-surface-active/50">
                      <input type="checkbox" id="semgrep" defaultChecked className="mt-1 w-4 h-4 rounded text-primary focus:ring-primary bg-background border-border" />
                      <div>
                        <label htmlFor="semgrep" className="font-medium text-sm text-foreground">Semgrep (SAST)</label>
                        <p className="text-xs text-muted-foreground mt-0.5">Static analysis for security vulnerabilities and logic flaws.</p>
                      </div>
                    </div>
                    
                    <div className="flex items-start space-x-3 p-4 rounded-lg border border-border bg-surface-active/50">
                      <input type="checkbox" id="ai" defaultChecked className="mt-1 w-4 h-4 rounded text-primary focus:ring-primary bg-background border-border" />
                      <div>
                        <label htmlFor="ai" className="font-medium text-sm text-foreground">ProofSec XAI Engine</label>
                        <p className="text-xs text-muted-foreground mt-0.5">Explainable AI validation and false positive reduction.</p>
                      </div>
                    </div>

                    <div className="flex items-start space-x-3 p-4 rounded-lg border border-border bg-surface-active/50">
                      <input type="checkbox" id="secrets" defaultChecked className="mt-1 w-4 h-4 rounded text-primary focus:ring-primary bg-background border-border" />
                      <div>
                        <label htmlFor="secrets" className="font-medium text-sm text-foreground">Secrets Scanner</label>
                        <p className="text-xs text-muted-foreground mt-0.5">Detects exposed API keys, passwords, and tokens.</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-4 border-t border-border-subtle">
                  <Button 
                    size="lg" 
                    onClick={handleStartInvestigation}
                    disabled={isStarting || !selectedBranch || !selectedCommit || isLoadingCommits}
                    className="shadow-md hover:-translate-y-0.5 transition-transform font-semibold px-8"
                  >
                    {isStarting ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Queueing Scan...
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 mr-2" /> Start Investigation
                      </>
                    )}
                  </Button>
                </div>
              </>
            )}
            
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
