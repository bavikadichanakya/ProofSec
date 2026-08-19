"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { FolderGit2, Search, Plus, RefreshCw, GitBranch, Clock, ArrowRight, Activity, AlertTriangle } from "lucide-react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { Routes } from "@/lib/routes";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";

export default function RepositoriesPage() {
  const [repositories, setRepositories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const { toast } = useToast();

  const fetchRepositories = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/repositories");
      if (res.ok) {
        const data = await res.json();
        setRepositories(data.repositories || []);
      } else {
        toast({ title: "Error", description: "Failed to load repositories", variant: "error" });
      }
    } catch (e) {
      console.error(e);
      toast({ title: "Error", description: "Failed to load repositories", variant: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRepositories();
  }, []);

  const filteredRepos = repositories.filter(repo => 
    repo.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    repo.owner?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-heading font-bold tracking-tight flex items-center gap-3">
            <FolderGit2 className="w-8 h-8 text-primary" />
            Repositories
          </h1>
          <p className="text-muted-foreground mt-1">Manage connected repositories and monitor their security health.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchRepositories} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Link href={Routes.investigate()}>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Import Repository
            </Button>
          </Link>
        </div>
      </div>

      <Card className="border-border-subtle bg-surface/50">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row justify-between gap-4">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input 
                placeholder="Search repositories..." 
                className="pl-9 bg-background/50 h-9 text-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center items-center py-20">
              <div className="animate-pulse flex flex-col items-center gap-4">
                <RefreshCw className="w-8 h-8 animate-spin text-muted-foreground" />
                <span className="text-muted-foreground">Loading repositories...</span>
              </div>
            </div>
          ) : filteredRepos.length === 0 ? (
            <EmptyState 
              icon={<FolderGit2 className="w-12 h-12 text-muted-foreground/50" />}
              title="No repositories found"
              description={searchQuery ? "No repositories match your search criteria." : "You haven't connected any repositories yet."}
              action={
                !searchQuery ? (
                  <Link href={Routes.investigate()}>
                    <Button>
                      <Plus className="w-4 h-4 mr-2" />
                      Import First Repository
                    </Button>
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-4">
              {filteredRepos.map((repo) => (
                <div key={repo.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl border border-border-subtle bg-background/50 hover:bg-surface-hover hover:border-primary/30 transition-all group shadow-sm">
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <FolderGit2 className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <Link href={Routes.repository(repo.id)} className="font-semibold text-sm hover:text-primary transition-colors flex items-center gap-2 tracking-tight">
                        {repo.owner}/{repo.name}
                      </Link>
                      <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-muted-foreground mt-0.5">
                        <span className="flex items-center gap-1 font-mono">
                          <GitBranch className="w-3 h-3" />
                          {repo.defaultBranch || "main"}
                        </span>
                        {repo.lastScanAt && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDistanceToNow(new Date(repo.lastScanAt))} ago
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Activity className="w-3 h-3" />
                          {repo.isPrivate ? "Private" : "Public"}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="mt-3 sm:mt-0 flex items-center gap-3 sm:justify-end">
                    <div className="flex items-center gap-2 mr-2">
                      <Badge variant="outline" className="bg-surface font-mono text-xs px-2">
                        {repo.findingsCount || 0} Findings
                      </Badge>
                      {(repo.criticalFindings > 0 || repo.highFindings > 0) && (
                        <Badge variant="critical" className="flex items-center gap-1 px-2">
                          <AlertTriangle className="w-3 h-3" />
                          Needs Attention
                        </Badge>
                      )}
                    </div>
                    <Link href={Routes.repository(repo.id)}>
                      <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100 transition-opacity">
                        View Details <ArrowRight className="w-4 h-4 ml-1" />
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
