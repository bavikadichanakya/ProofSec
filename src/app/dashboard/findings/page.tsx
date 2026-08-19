"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShieldAlert, Search, Shield, ChevronRight, FolderGit2, AlertTriangle, Bug, ShieldCheck, RefreshCw } from "lucide-react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { Routes } from "@/lib/routes";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";

const getRiskIcon = (risk: string) => {
  switch (risk) {
    case "CRITICAL": return <ShieldAlert className="w-4 h-4 text-[var(--accent-critical)]" />;
    case "HIGH": return <AlertTriangle className="w-4 h-4 text-[var(--accent-warning)]" />;
    case "MEDIUM": return <Bug className="w-4 h-4 text-[var(--accent-info)]" />;
    default: return <ShieldCheck className="w-4 h-4 text-[var(--accent-verified)]" />;
  }
};

const getBadgeVariant = (risk: string) => {
  switch (risk) {
    case "CRITICAL": return "critical";
    case "HIGH": return "warning";
    case "MEDIUM": return "info";
    default: return "verified";
  }
};

export default function FindingsPage() {
  const [findings, setFindings] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const { toast } = useToast();

  const fetchFindings = useCallback(async (currentSearch: string, currentSeverity: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/findings?search=${encodeURIComponent(currentSearch)}&severity=${currentSeverity}`);
      if (res.ok) {
        const data = await res.json();
        setFindings(data.findings || []);
      } else {
        toast({ title: "Error", description: "Failed to load findings.", variant: "error" });
      }
    } catch (e) {
      console.error(e);
      toast({ title: "Error", description: "Failed to load findings.", variant: "error" });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setSearch(searchInput);
    }, 400); // 400ms debounce
    return () => clearTimeout(handler);
  }, [searchInput]);

  useEffect(() => {
    fetchFindings(search, severityFilter);
  }, [fetchFindings, search, severityFilter]);

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-heading font-bold tracking-tight flex items-center gap-3">
            <ShieldAlert className="w-8 h-8 text-primary" />
            Vulnerability Findings
          </h1>
          <p className="text-muted-foreground mt-1">Global view of all discovered vulnerabilities across your repositories.</p>
        </div>
        <Button variant="outline" onClick={() => fetchFindings(search, severityFilter)} disabled={isLoading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <Card className="border-border-subtle bg-surface/50">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row justify-between gap-4">
            <div className="flex items-center gap-4 flex-1">
              <div className="relative w-full max-w-sm">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input 
                  placeholder="Search vulnerabilities, CWEs..." 
                  className="pl-9 bg-background/50 h-9 text-xs"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>
              <Select value={severityFilter} onValueChange={(v) => setSeverityFilter(v || "all")}>
                <SelectTrigger className="w-[180px] bg-background/50 h-9 text-xs">
                  <SelectValue placeholder="Filter by severity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">All Severities</SelectItem>
                  <SelectItem value="critical" className="text-xs">Critical</SelectItem>
                  <SelectItem value="high" className="text-xs">High</SelectItem>
                  <SelectItem value="medium" className="text-xs">Medium</SelectItem>
                  <SelectItem value="low" className="text-xs">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center items-center py-20">
              <div className="animate-pulse flex flex-col items-center gap-4">
                <RefreshCw className="w-8 h-8 animate-spin text-muted-foreground" />
                <span className="text-muted-foreground">Loading vulnerabilities...</span>
              </div>
            </div>
          ) : findings.length === 0 ? (
            <EmptyState 
              icon={<ShieldAlert className="w-12 h-12 text-muted-foreground/50" />}
              title="No findings discovered"
              description={search ? "No vulnerabilities match your search and filter criteria." : "Great job! No vulnerabilities have been found in your repositories."}
              action={
                <Link href={Routes.investigate()}>
                  <Button>Start New Investigation</Button>
                </Link>
              }
            />
          ) : (
            <div className="grid gap-3">
              {findings.map((finding) => (
                <div key={finding.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl border border-border-subtle bg-background/50 hover:bg-surface-hover hover:border-primary/30 transition-all group shadow-sm">
                  <div className="flex items-start gap-3">
                    <div className="mt-1">
                      {getRiskIcon(finding.severity)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <Link 
                          href={finding.investigationId ? Routes.investigationResult(finding.investigationId) : "#"} 
                          className="font-semibold text-sm hover:text-primary transition-colors tracking-tight"
                        >
                          {finding.title}
                        </Link>
                        {finding.cweId && (
                          <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-surface border border-border-subtle text-muted-foreground uppercase">
                            {finding.cweId}
                          </span>
                        )}
                      </div>
                      
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground mt-1">
                        <Badge variant={getBadgeVariant(finding.severity)} className="text-[9px] py-0 leading-none h-4 uppercase">
                          {finding.severity}
                        </Badge>
                        
                        {finding.repository && (
                          <span className="flex items-center gap-1 font-medium">
                            <FolderGit2 className="w-3 h-3" />
                            {finding.repository.owner}/{finding.repository.name}
                          </span>
                        )}
                        
                        <span className="flex items-center gap-1">
                          <Shield className="w-3 h-3" />
                          Found {formatDistanceToNow(new Date(finding.createdAt))} ago
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="mt-4 sm:mt-0 flex items-center shrink-0">
                    {finding.investigationId ? (
                      <Link href={Routes.investigationResult(finding.investigationId)}>
                        <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100 transition-opacity text-primary">
                          Investigate <ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                      </Link>
                    ) : (
                      <span className="text-xs text-muted-foreground">Orphaned Finding</span>
                    )}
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
