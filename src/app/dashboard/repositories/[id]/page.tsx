"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { 
  GitBranch, Lock, Globe, Terminal, Clock, Settings, FileCode2, 
  Activity, Shield, Play, ChevronRight, Zap, RefreshCw, Archive, GitCommitVertical
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Routes } from "@/lib/routes";
import Editor from "@monaco-editor/react";
import { useReveal } from "@/lib/gsap/hooks";
import { RepositoryBrowser } from "@/components/repository/RepositoryBrowser";
import { ScanConfigurationModal } from "@/components/investigate/ScanConfigurationModal";

export default function RepositoryDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  
  const [repo, setRepo] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  
  const headerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useReveal(headerRef, { y: 20, opacity: 0, duration: 0.5 });
  useReveal(contentRef, { y: 20, opacity: 0, duration: 0.5, delay: 0.1 });

  useEffect(() => {
    async function loadRepo() {
      setIsLoading(true);
      try {
        const res = await fetch(`/api/repositories/${id}`);
        if (res.ok) {
          const data = await res.json();
          setRepo(data.repository);
          setHealth(data.health);
        }
      } catch (e) {
        console.error("Failed to load repo", e);
      }
      setIsLoading(false);
    }
    loadRepo();
  }, [id]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
        <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
        <p>Loading repository details...</p>
      </div>
    );
  }

  if (!repo) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Archive className="w-12 h-12 text-muted-foreground mb-4 opacity-50" />
        <h3 className="text-xl font-semibold tracking-tight">Repository Not Found</h3>
        <p className="text-muted-foreground max-w-md mt-2 mb-6">
          The repository you are looking for does not exist or you don't have access.
        </p>
        <Button onClick={() => router.push(Routes.dashboard())}>Back to Dashboard</Button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12">
      
      {/* 1. Header */}
      <div ref={headerRef} className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6 pb-6 border-b border-border-subtle">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-surface border border-border-subtle shadow-sm mt-1">
            <Terminal className="w-8 h-8 text-foreground" />
          </div>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-3xl font-heading font-bold tracking-tight text-foreground">{repo.name}</h1>
              {repo.isPrivate ? (
                <Badge variant="outline" className="font-mono uppercase text-[10px] tracking-wider"><Lock className="w-3 h-3 mr-1"/> Private</Badge>
              ) : (
                <Badge variant="outline" className="font-mono uppercase text-[10px] tracking-wider"><Globe className="w-3 h-3 mr-1"/> Public</Badge>
              )}
            </div>
            
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mt-2">
              <span className="flex items-center text-foreground font-medium">{repo.owner}</span>
              <span className="text-muted-foreground/30">•</span>
              {repo.language && (
                <>
                  <span className="flex items-center"><span className="w-2 h-2 rounded-full bg-primary/80 mr-1.5" />{repo.language}</span>
                  <span className="text-muted-foreground/30">•</span>
                </>
              )}
              <span className="flex items-center"><GitBranch className="w-3.5 h-3.5 mr-1" /> {repo.defaultBranch}</span>
              <span className="text-muted-foreground/30">•</span>
              <span className="flex items-center"><Clock className="w-3.5 h-3.5 mr-1" /> {formatDistanceToNow(new Date(repo.updatedAt), { addSuffix: true })}</span>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="text-right">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-1">Status</p>
            <div className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${repo.status === 'CONNECTED' || repo.status === 'READY' ? 'bg-green-500 animate-pulse' : 'bg-yellow-500'}`} />
              <span className="font-mono text-sm uppercase font-bold">{repo.status}</span>
            </div>
          </div>
          <div className="h-10 w-px bg-border-subtle" />
          <div className="text-right">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-1">Score</p>
            <span className={`text-3xl font-heading font-bold ${health?.score >= 90 ? 'text-[var(--accent-verified)]' : health?.score >= 70 ? 'text-[var(--accent-warning)]' : 'text-[var(--accent-critical)]'}`}>
              {health?.score || 100}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Tabs */}
      <div ref={contentRef}>
        <Tabs defaultValue="overview" className="w-full" onValueChange={setActiveTab}>
          <div className="border-b border-border-subtle">
            <TabsList className="bg-transparent h-12 p-0 gap-6">
              <TabsTrigger value="overview" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 border-primary rounded-none px-2 h-full text-[15px]"><Activity className="w-4 h-4 mr-2" /> Overview</TabsTrigger>
              <TabsTrigger value="branches" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 border-primary rounded-none px-2 h-full text-[15px]"><GitBranch className="w-4 h-4 mr-2" /> Branches</TabsTrigger>
              <TabsTrigger value="commits" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 border-primary rounded-none px-2 h-full text-[15px]"><GitCommitVertical className="w-4 h-4 mr-2" /> Commit History</TabsTrigger>
              <TabsTrigger value="files" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 border-primary rounded-none px-2 h-full text-[15px]"><FileCode2 className="w-4 h-4 mr-2" /> Files</TabsTrigger>
              <TabsTrigger value="settings" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 border-primary rounded-none px-2 h-full text-[15px]"><Settings className="w-4 h-4 mr-2" /> Settings</TabsTrigger>
            </TabsList>
          </div>
          
          <div className="pt-6">
            
            {/* OVERVIEW TAB */}
            <TabsContent value="overview" className="m-0 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-xl font-semibold tracking-tight">Repository Health</h2>
                <ScanConfigurationModal repoId={repo.id} repoName={repo.name} defaultBranch={repo.defaultBranch}>
                  <Button>
                    <Zap className="w-4 h-4 mr-2" /> New Investigation
                  </Button>
                </ScanConfigurationModal>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="border-border-subtle shadow-sm bg-surface/50">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Latest Scan</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-semibold tracking-tight">
                      {health?.lastScanAt ? formatDistanceToNow(new Date(health.lastScanAt), { addSuffix: true }) : "Never"}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {health?.target ? `Target: ${health.target}` : "No scan history available"}
                    </p>
                  </CardContent>
                </Card>
                <Card className="border-border-subtle shadow-sm bg-surface/50">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Vulnerabilities</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-semibold tracking-tight flex items-center gap-3">
                      <span className={`${health?.severities.critical > 0 ? 'text-[var(--accent-critical)]' : 'text-muted-foreground'}`}>{health?.severities.critical || 0}</span> Crit
                      <span className={`${health?.severities.high > 0 ? 'text-[var(--accent-warning)]' : 'text-muted-foreground'} ml-2`}>{health?.severities.high || 0}</span> High
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {health?.severities.medium || 0} Medium • {health?.severities.low || 0} Low
                    </p>
                  </CardContent>
                </Card>
                <Card className="border-border-subtle shadow-sm bg-surface/50">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Security Trend</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className={`text-2xl font-semibold tracking-tight capitalize ${
                      health?.trend === 'improving' ? 'text-[var(--accent-verified)]' : 
                      health?.trend === 'degrading' ? 'text-[var(--accent-critical)]' : 'text-muted-foreground'
                    }`}>
                      {health?.trend || "Stable"}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {health?.trendPoints > 0 ? `Score increased by ${health.trendPoints} points` : 
                       health?.trendPoints < 0 ? `Score decreased by ${Math.abs(health.trendPoints)} points` : 
                       "Score remains unchanged"}
                    </p>
                  </CardContent>
                </Card>
              </div>

              <h3 className="text-lg font-semibold tracking-tight mt-8 mb-4">Recent Findings</h3>
              <Card className="border-border-subtle">
                <div className="divide-y divide-border-subtle">
                  {health?.recentFindings && health.recentFindings.length > 0 ? (
                    health.recentFindings.map((finding: any) => (
                      <div key={finding.id} className="p-4 bg-surface hover:bg-surface-hover flex items-center justify-between cursor-pointer">
                        <div className="flex items-center gap-3">
                          <Badge variant="outline" className={`
                            ${finding.severity === 'CRITICAL' ? 'border-[var(--accent-critical)] text-[var(--accent-critical)] bg-[var(--accent-critical)]/10' : ''}
                            ${finding.severity === 'HIGH' ? 'border-[var(--accent-warning)] text-[var(--accent-warning)] bg-[var(--accent-warning)]/10' : ''}
                            ${finding.severity === 'MEDIUM' ? 'border-[var(--accent-info)] text-[var(--accent-info)] bg-[var(--accent-info)]/10' : ''}
                          `}>
                            {finding.severity}
                          </Badge>
                          <span className="font-medium">{finding.title}</span>
                        </div>
                        <span className="text-sm text-muted-foreground font-mono">{finding.filePath}</span>
                      </div>
                    ))
                  ) : (
                    <div className="p-8 text-center text-muted-foreground">
                      No open findings detected.
                    </div>
                  )}
                </div>
              </Card>
            </TabsContent>

            {/* BRANCHES TAB */}
            <TabsContent value="branches" className="m-0 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xl font-semibold tracking-tight">Active Branches</h2>
                <div className="relative w-64">
                  <Input placeholder="Search branches..." className="bg-background/50 h-9" />
                </div>
              </div>
              <Card className="border-border-subtle">
                <div className="divide-y divide-border-subtle">
                  {repo.branches && repo.branches.length > 0 ? repo.branches.map((b: any) => (
                    <div key={b.id} className="flex items-center justify-between p-4 bg-surface hover:bg-surface-hover">
                      <div className="flex items-center gap-3">
                        <GitBranch className="w-5 h-5 text-muted-foreground" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold font-mono tracking-tight">{b.name}</span>
                            {b.isDefault && <Badge variant="outline" className="text-[10px] uppercase font-bold tracking-wider">Default</Badge>}
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">Last synced {formatDistanceToNow(new Date(b.updatedAt), { addSuffix: true })}</p>
                        </div>
                      </div>
                      <ScanConfigurationModal repoId={repo.id} repoName={repo.name} defaultBranch={b.name}>
                        <Button variant="outline" size="sm">
                          <Play className="w-3 h-3 mr-2" /> Scan Branch
                        </Button>
                      </ScanConfigurationModal>
                    </div>
                  )) : (
                    <div className="p-8 text-center text-muted-foreground">
                      No branches synced yet. Trigger a scan to discover branches.
                    </div>
                  )}
                </div>
              </Card>
            </TabsContent>

            {/* COMMIT HISTORY TAB */}
            <TabsContent value="commits" className="m-0 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xl font-semibold tracking-tight">Commit History</h2>
                <Button variant="outline"><RefreshCw className="w-4 h-4 mr-2" /> Sync History</Button>
              </div>
              <Card className="border-border-subtle overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-surface-active/50 border-b border-border-subtle text-muted-foreground uppercase text-xs tracking-wider">
                      <tr>
                        <th className="px-4 py-3 font-medium">Commit</th>
                        <th className="px-4 py-3 font-medium">Branch</th>
                        <th className="px-4 py-3 font-medium">Author</th>
                        <th className="px-4 py-3 font-medium">Date</th>
                        <th className="px-4 py-3 font-medium text-right">Score</th>
                        <th className="px-4 py-3 font-medium text-right">Findings</th>
                        <th className="px-4 py-3 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {repo.commits && repo.commits.length > 0 ? repo.commits.map((commit: any) => {
                        const latestScan = commit.scans?.[0];
                        const score = latestScan?.securityScore;
                        const findingsCount = latestScan?.occurrences?.length || 0;
                        
                        return (
                          <tr key={commit.id} className="bg-surface hover:bg-surface-hover transition-colors group">
                            <td className="px-4 py-3 align-top">
                              <div className="flex flex-col">
                                <span className="font-mono text-foreground font-semibold flex items-center gap-1.5">
                                  <GitCommitVertical className="w-3.5 h-3.5 text-muted-foreground" />
                                  {commit.sha.substring(0, 7)}
                                </span>
                                <span className="text-xs text-muted-foreground mt-1 line-clamp-1 max-w-[250px]">{commit.message || "No commit message"}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 align-top">
                              <Badge variant="outline" className="font-mono text-[10px] uppercase">{commit.branch?.name || "unknown"}</Badge>
                            </td>
                            <td className="px-4 py-3 align-top text-muted-foreground">
                              {commit.author || "System"}
                            </td>
                            <td className="px-4 py-3 align-top text-muted-foreground">
                              {formatDistanceToNow(new Date(commit.createdAt), { addSuffix: true })}
                            </td>
                            <td className="px-4 py-3 align-top text-right">
                              {score ? (
                                <span className={`font-mono font-bold ${score >= 90 ? 'text-[var(--accent-verified)]' : score >= 70 ? 'text-[var(--accent-warning)]' : 'text-[var(--accent-critical)]'}`}>
                                  {score}
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 align-top text-right">
                              {latestScan ? (
                                <Badge variant="outline" className={findingsCount > 0 ? "border-[var(--accent-critical)] text-[var(--accent-critical)] bg-[var(--accent-critical)]/10" : "border-[var(--accent-verified)] text-[var(--accent-verified)] bg-[var(--accent-verified)]/10"}>
                                  {findingsCount} found
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground text-xs italic">Not scanned</span>
                              )}
                            </td>
                            <td className="px-4 py-3 align-top text-right">
                              {latestScan ? (
                                <Button 
                                  variant="ghost" 
                                  size="sm" 
                                  className="h-7 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                                  onClick={() => router.push(Routes.investigationResult(latestScan.id))}
                                >
                                  View Investigation <ChevronRight className="w-3 h-3 ml-1" />
                                </Button>
                              ) : (
                                <ScanConfigurationModal repoId={repo.id} repoName={repo.name} defaultBranch={commit.branch?.name} defaultCommit={commit.sha}>
                                  <Button variant="outline" size="sm" className="h-7 text-xs">
                                    <Play className="w-3 h-3 mr-1" /> Scan
                                  </Button>
                                </ScanConfigurationModal>
                              )}
                            </td>
                          </tr>
                        );
                      }) : (
                        <tr>
                          <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                            No commits found. Ensure the repository is fully synced.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </TabsContent>

            {/* FILES TAB */}
            <TabsContent value="files" className="m-0 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xl font-semibold tracking-tight">Repository Browser</h2>
                <Badge variant="outline" className="font-mono bg-surface-active">Read-only</Badge>
              </div>
              
              <RepositoryBrowser />
              
            </TabsContent>

            {/* SETTINGS TAB */}
            <TabsContent value="settings" className="m-0 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <h2 className="text-xl font-semibold tracking-tight mb-2">Repository Settings</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="border-border-subtle">
                  <CardHeader>
                    <CardTitle className="text-lg">Scan Configuration</CardTitle>
                    <CardDescription>Configure how this repository is analyzed.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label>Auto-Scan Pull Requests</Label>
                        <p className="text-xs text-muted-foreground">Automatically scan on new PRs.</p>
                      </div>
                      <Switch defaultChecked />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label>Auto-Scan Commits</Label>
                        <p className="text-xs text-muted-foreground">Scan every push to default branch.</p>
                      </div>
                      <Switch defaultChecked />
                    </div>
                    <div className="space-y-2">
                      <Label>Ignore Paths</Label>
                      <Input placeholder="e.g. node_modules, dist, tests" defaultValue="node_modules, dist" />
                      <p className="text-xs text-muted-foreground">Paths to exclude from analysis.</p>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border-subtle">
                  <CardHeader>
                    <CardTitle className="text-lg">GitHub Connection</CardTitle>
                    <CardDescription>Manage webhook and integration settings.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-2">
                      <Label>Default Branch</Label>
                      <Input value={repo.defaultBranch} readOnly className="bg-surface-active" />
                    </div>
                    <div className="space-y-2">
                      <Label>Installation ID</Label>
                      <Input value={repo.installationId || "Not connected to App"} readOnly className="bg-surface-active font-mono" />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
            
          </div>
        </Tabs>
      </div>
    </div>
  );
}
