"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Shield, Search, ChevronRight, Play, Trash2, Clock, Terminal, RotateCcw } from "lucide-react";
import { formatDistanceToNow, formatDistance } from "date-fns";
import { Routes } from "@/lib/routes";
import { ScanConfigurationModal } from "@/components/investigate/ScanConfigurationModal";

export default function InvestigationsPage() {
  const router = useRouter();
  const [investigations, setInvestigations] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchInvestigations = useCallback(async (currentSearch: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/investigations?search=${encodeURIComponent(currentSearch)}&status=${statusFilter}&page=${page}`);
      if (res.ok) {
        const data = await res.json();
        setInvestigations(data.investigations);
        setPagination(data.pagination);
      }
    } catch (e) {
      console.error(e);
    }
    setIsLoading(false);
  }, [statusFilter, page]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setSearch(searchInput);
    }, 400); // 400ms debounce
    return () => clearTimeout(handler);
  }, [searchInput]);

  useEffect(() => {
    fetchInvestigations(search);
  }, [fetchInvestigations, search]);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this investigation?")) return;
    setDeletingId(id);
    try {
      await fetch(`/api/investigations/${id}`, { method: "DELETE" });
      await fetchInvestigations(search); // refresh
    } catch (e) {
      console.error(e);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-heading font-bold tracking-tight flex items-center gap-3">
            <Shield className="w-8 h-8 text-primary" />
            Investigation History
          </h1>
          <p className="text-muted-foreground mt-1">Immutable record of all security scans across your repositories.</p>
        </div>
      </div>

      <Card className="border-border-subtle bg-surface/50">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row justify-between gap-4">
            <div className="flex items-center gap-4 flex-1">
              <div className="relative w-full max-w-sm">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input 
                  placeholder="Search repository or commit..." 
                  className="pl-9 bg-background/50 h-9 text-xs"
                  value={searchInput}
                  onChange={(e) => { setSearchInput(e.target.value); setPage(1); }}
                />
              </div>
              <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v || "all"); setPage(1); }}>
                <SelectTrigger className="w-[180px] bg-background/50 h-9 text-xs">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">All Statuses</SelectItem>
                  <SelectItem value="completed" className="text-xs">Completed</SelectItem>
                  <SelectItem value="failed" className="text-xs">Failed</SelectItem>
                  <SelectItem value="running" className="text-xs">Running</SelectItem>
                  <SelectItem value="queued" className="text-xs">Queued</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" size="sm" onClick={() => fetchInvestigations(search)} disabled={isLoading}>
              <RotateCcw className={`w-3.5 h-3.5 mr-2 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
            </Button>
          </div>
        </CardHeader>
        
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-surface-active/50 border-y border-border-subtle text-muted-foreground uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-4 py-2.5">Repository</th>
                <th className="px-4 py-2.5">Target</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Findings</th>
                <th className="px-4 py-2.5 text-right">Score</th>
                <th className="px-4 py-2.5">Execution</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {isLoading && investigations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-5 h-5 border-2 border-primary/20 border-t-primary rounded-full animate-spin mb-3" />
                      Loading investigations...
                    </div>
                  </td>
                </tr>
              ) : investigations.length > 0 ? investigations.map((inv) => {
                const findingsCount = inv.occurrences?.length || 0;
                let duration = "Unknown";
                if (inv.completedAt && inv.createdAt) {
                  duration = formatDistance(new Date(inv.createdAt), new Date(inv.completedAt));
                }
                
                return (
                  <tr key={inv.id} className="bg-surface hover:bg-surface-hover transition-colors group">
                    <td className="px-4 py-2.5 align-middle">
                      <div className="flex flex-col">
                        <span className="font-semibold text-foreground cursor-pointer hover:text-primary transition-colors" onClick={() => router.push(Routes.repository(inv.repository.id))}>
                          {inv.repository.name}
                        </span>
                        <span className="text-xs text-muted-foreground mt-0.5">{inv.repository.owner}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 align-middle">
                      <div className="flex flex-col gap-1">
                        <Badge variant="outline" className="w-fit font-mono text-[9px] uppercase bg-surface-active/50">{inv.commit.branch?.name || "unknown"}</Badge>
                        <span className="font-mono text-[10px] text-muted-foreground flex items-center">
                          <Terminal className="w-2.5 h-2.5 mr-1" />
                          {inv.commit.sha.substring(0, 7)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 align-middle">
                      <Badge variant="outline" className={`font-mono text-[9px] uppercase tracking-wider
                        ${inv.status === 'COMPLETED' ? 'border-green-500/30 text-green-500 bg-green-500/10' : ''}
                        ${inv.status === 'FAILED' ? 'border-red-500/30 text-red-500 bg-red-500/10' : ''}
                        ${inv.status === 'RUNNING' ? 'border-blue-500/30 text-blue-500 bg-blue-500/10 animate-pulse' : ''}
                      `}>
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 align-middle">
                      {inv.status === 'COMPLETED' ? (
                        <Badge variant="outline" className={`px-1.5 py-0 text-[10px] ${findingsCount > 0 ? "border-[var(--accent-critical)] text-[var(--accent-critical)] bg-[var(--accent-critical)]/10" : "border-[var(--accent-verified)] text-[var(--accent-verified)] bg-[var(--accent-verified)]/10"}`}>
                          {findingsCount} open
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 align-middle text-right">
                      {inv.securityScore !== null ? (
                        <span className={`font-heading font-bold text-sm ${inv.securityScore >= 90 ? 'text-[var(--accent-verified)]' : inv.securityScore >= 70 ? 'text-[var(--accent-warning)]' : 'text-[var(--accent-critical)]'}`}>
                          {inv.securityScore}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 align-middle">
                      <div className="flex flex-col text-[10px] text-muted-foreground">
                        <span className="flex items-center mb-0.5"><Clock className="w-2.5 h-2.5 mr-1" /> {formatDistanceToNow(new Date(inv.createdAt), { addSuffix: true })}</span>
                        <span>Dur: {duration}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 align-middle text-right">
                      <div className="flex items-center justify-end gap-1">
                        {inv.status === 'COMPLETED' && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-7 w-7 text-muted-foreground hover:text-primary"
                            onClick={() => router.push(Routes.investigationResult(inv.id))}
                            title="Open Investigation"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        <ScanConfigurationModal repoId={inv.repository.id} repoName={inv.repository.name} defaultBranch={inv.commit.branch?.name} defaultCommit={inv.commit.sha}>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-blue-400" title="Replay Scan">
                            <Play className="w-3.5 h-3.5" />
                          </Button>
                        </ScanConfigurationModal>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-7 w-7 text-muted-foreground hover:text-red-400"
                          onClick={() => handleDelete(inv.id)}
                          title="Delete Record"
                          disabled={deletingId === inv.id}
                        >
                          {deletingId === inv.id ? (
                            <div className="w-3.5 h-3.5 border-2 border-red-400/30 border-t-red-400 rounded-full animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              }) : (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                    No investigations found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="p-4 border-t border-border-subtle flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              Showing page {page} of {pagination.pages}
            </span>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                disabled={page === 1}
                onClick={() => setPage(p => p - 1)}
              >
                Previous
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                disabled={page === pagination.pages}
                onClick={() => setPage(p => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
