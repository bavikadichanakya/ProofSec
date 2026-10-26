"use client";

import { useRef, useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldAlert, CheckCircle2, FileCode2, ArrowRight, Shield, Globe, Lock, GitBranch, Clock, Terminal, Plus, FolderGit2, Link as LinkIcon, UploadCloud, ChevronRight, Activity, Zap } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { useReveal, useGSAPTimeline } from "@/lib/gsap/hooks";
import { EmptyState } from "@/components/ui/empty-state";
import { createClient } from "@/lib/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { ScanConfigurationModal } from "@/components/investigate/ScanConfigurationModal";
import { Routes } from "@/lib/routes";

export default function DashboardPage() {
  const headerRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  
  const [profile, setProfile] = useState<any>(null);
  const [repositories, setRepositories] = useState<any[]>([]);
  const [investigations, setInvestigations] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const supabase = createClient();

  useReveal(headerRef, { y: 20, opacity: 0, duration: 0.5 });
  useReveal(actionsRef, { y: 20, opacity: 0, delay: 0.1, duration: 0.5 });
  useReveal(contentRef, { y: 20, opacity: 0, delay: 0.2, duration: 0.5 });

  useEffect(() => {
    async function loadDashboardData() {
      setIsLoading(true);
      
      // Load user profile
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setProfile({
          name: session.user.user_metadata.full_name || session.user.email?.split('@')[0],
          avatar: session.user.user_metadata.avatar_url,
          email: session.user.email
        });
      }

      // Fetch connected repositories and investigations
      try {
        const [repoRes, invRes] = await Promise.all([
          fetch("/api/repositories"),
          fetch("/api/investigations?limit=5")
        ]);
        
        if (repoRes.ok) {
          const data = await repoRes.json();
          setRepositories(data.repositories || []);
        }
        
        if (invRes.ok) {
          const data = await invRes.json();
          setInvestigations(data.investigations || []);
        }
      } catch (e) {
        console.error("Failed to fetch dashboard data", e);
      }
      
      setIsLoading(false);
    }
    
    loadDashboardData();
  }, [supabase.auth]);

  return (
    <div className="space-y-10 max-w-7xl mx-auto pb-12">
      
      {/* 1. Welcome Header */}
      <div ref={headerRef} className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border-subtle pb-6">
        <div className="flex items-center gap-4">
          {profile?.avatar ? (
            <img src={profile.avatar} alt="Avatar" className="w-12 h-12 rounded-full border border-border-subtle shadow-sm" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20">
              <span className="text-xl font-bold text-primary">{profile?.name?.charAt(0).toUpperCase() || 'U'}</span>
            </div>
          )}
          <div>
            <h1 className="text-2xl font-heading font-semibold tracking-tight text-foreground">
              Welcome back, {profile?.name || 'Developer'}
            </h1>
            <div className="flex items-center text-sm text-muted-foreground mt-1 gap-2">
              <span className="bg-surface-active px-2 py-0.5 rounded text-xs font-mono border border-border-subtle flex items-center">
                <Globe className="w-3 h-3 mr-1" /> Default Organization
              </span>
            </div>
          </div>
        </div>
        <Link href={Routes.investigate()}>
          <Button size="lg" className="shadow-md shadow-primary/10 hover:-translate-y-0.5 transition-transform font-semibold">
            <Zap className="mr-2 w-4 h-4" />
            New Investigation
          </Button>
        </Link>
      </div>

      {/* 2. Quick Actions */}
      <div ref={actionsRef} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <QuickActionCard 
          icon={<FolderGit2 className="w-5 h-5" />} 
          title="Connect GitHub" 
          description="Install app and sync repositories" 
          href={Routes.investigate()}
        />
        <QuickActionCard 
          icon={<LinkIcon className="w-5 h-5" />} 
          title="Paste URL" 
          description="Analyze a public repository" 
          href={Routes.investigate()}
        />
        <QuickActionCard 
          icon={<UploadCloud className="w-5 h-5" />} 
          title="Upload ZIP" 
          description="Analyze offline codebase" 
          href={Routes.investigate()}
        />
        <QuickActionCard 
          icon={<FileCode2 className="w-5 h-5" />} 
          title="Recent Results" 
          description="View latest findings" 
          href={Routes.investigations()}
        />
      </div>

      <div ref={contentRef} className="space-y-10">
        
        {/* Connected Repositories or Empty State */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight">Connected Repositories</h2>
            {repositories.length > 0 && (
              <Button variant="ghost" size="sm" className="text-muted-foreground">View all <ArrowRight className="w-4 h-4 ml-1" /></Button>
            )}
          </div>

          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            </div>
          ) : repositories.length === 0 ? (
            <Card className="border-dashed border-2 border-border-subtle bg-surface/30">
              <CardContent className="flex flex-col items-center text-center py-12">
                <div className="w-12 h-12 rounded-xl bg-surface-active border border-border-subtle flex items-center justify-center mb-4">
                  <Terminal className="w-6 h-6 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-semibold tracking-tight">No repositories connected</h3>
                <p className="text-sm text-muted-foreground mt-1 max-w-sm mb-6">
                  Start analyzing your code for vulnerabilities by connecting a repository or pasting a URL.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Link href={Routes.investigate()}>
                    <Button><FolderGit2 className="w-4 h-4 mr-2" /> Connect Repository</Button>
                  </Link>
                  <Link href={Routes.investigate()}>
                    <Button variant="secondary"><LinkIcon className="w-4 h-4 mr-2" /> Paste URL</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {repositories.slice(0, 6).map(repo => (
                <RepositoryCard key={repo.id} repo={repo} />
              ))}
            </div>
          )}
        </div>

        {/* Recent Investigations */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Recent Investigations</h2>
          
          <Card className="overflow-hidden border-border-subtle">
            <div className="divide-y divide-border-subtle">
              {investigations.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  No investigations yet. Start a scan to see results here.
                </div>
              ) : (
                investigations.map(inv => {
                  const critical = inv.occurrences?.filter((o: any) => o.finding.severity === "CRITICAL").length || 0;
                  const high = inv.occurrences?.filter((o: any) => o.finding.severity === "HIGH").length || 0;
                  return (
                    <InvestigationRow 
                      key={inv.id}
                      id={inv.investigationId || inv.id}
                      repo={inv.repository?.name || "Unknown Repo"}
                      branch={inv.commit?.branch?.name || "Unknown Branch"}
                      commit={inv.commit?.sha?.substring(0, 7) || "0000000"} 
                      findings={{ critical, high, total: inv.occurrences?.length || 0 }} 
                      status={inv.status.toLowerCase()} 
                      time={inv.createdAt ? formatDistanceToNow(new Date(inv.createdAt), { addSuffix: true }) : 'Unknown'} 
                    />
                  );
                })
              )}
            </div>
          </Card>
        </div>

      </div>
    </div>
  );
}

function QuickActionCard({ icon, title, description, href }: { icon: React.ReactNode, title: string, description: string, href: string }) {
  return (
    <Link href={href}>
      <Card className="h-full border-border-subtle bg-surface/50 hover:bg-surface-hover hover:border-border cursor-pointer transition-all duration-[var(--animate-duration-card)] group hover:-translate-y-1 hover:shadow-md">
        <CardContent className="p-4 flex items-start gap-3">
          <div className="p-2 rounded-lg bg-background border border-border-subtle shadow-sm group-hover:text-primary transition-colors">
            {icon}
          </div>
          <div>
            <h3 className="font-semibold text-sm tracking-tight">{title}</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">{description}</p>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function RepositoryCard({ repo }: { repo: any }) {
  // Generate a dummy score between 80 and 100 based on repo name length
  const dummyScore = 80 + (repo.name.length % 20);
  
  return (
    <Card className="flex flex-col border-border-subtle bg-surface/50 hover:border-border transition-colors shadow-sm group">
      <CardHeader className="p-4 pb-3">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-md bg-background border border-border-subtle">
              <Terminal className="w-3.5 h-3.5 text-foreground" />
            </div>
            <div>
              <Link href={Routes.repository(repo.id)}>
                <h3 className="font-semibold tracking-tight text-sm group-hover:text-primary transition-colors cursor-pointer">{repo.name}</h3>
              </Link>
              <div className="flex items-center gap-2 mt-1">
                {repo.isPrivate ? (
                  <span className="flex items-center text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-surface-active text-muted-foreground border border-border-subtle"><Lock className="w-2 h-2 mr-1" /> Private</span>
                ) : (
                  <span className="flex items-center text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-surface-active text-muted-foreground border border-border-subtle"><Globe className="w-2 h-2 mr-1" /> Public</span>
                )}
                {repo.language && (
                  <span className="text-[10px] font-medium text-muted-foreground flex items-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary/80 mr-1" /> {repo.language}
                  </span>
                )}
              </div>
            </div>
          </div>
          <Badge variant="outline" className={`font-mono text-xs px-1.5 py-0 ${dummyScore >= 90 ? 'text-[var(--accent-verified)] border-[var(--accent-verified)]/20 bg-[var(--accent-verified)]/5' : 'text-[var(--accent-warning)] border-[var(--accent-warning)]/20 bg-[var(--accent-warning)]/5'}`}>
            {dummyScore}
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="p-4 pt-0 flex-1">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-4">
          <div className="flex items-center gap-1.5">
            <GitBranch className="w-3.5 h-3.5" /> 
            <span className="font-mono bg-surface-active px-1 rounded border border-border-subtle">{repo.defaultBranch}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> 
            <span>{repo.updatedAt ? formatDistanceToNow(new Date(repo.updatedAt), { addSuffix: true }) : 'Never'}</span>
          </div>
        </div>
      </CardContent>
      
      <CardFooter className="p-3 bg-surface-active/50 border-t border-border-subtle">
        <ScanConfigurationModal repoId={repo.id} repoName={repo.name} defaultBranch={repo.defaultBranch}>
          <Button variant="ghost" size="sm" className="w-full justify-between hover:bg-background border border-transparent hover:border-border-subtle">
            <span className="flex items-center text-muted-foreground group-hover:text-foreground transition-colors">
              <Zap className="w-3.5 h-3.5 mr-2" /> Start Investigation
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
          </Button>
        </ScanConfigurationModal>
      </CardFooter>
    </Card>
  );
}

function InvestigationRow({ id, repo, branch, commit, findings, status, time }: { id: string, repo: string, branch: string, commit: string, findings: { critical: number, high: number, total: number }, status: string, time: string }) {
  return (
    <Link href={Routes.investigationResult(id)} className="group flex items-center justify-between p-3.5 bg-surface hover:bg-surface-hover transition-colors cursor-pointer block">
      <div className="flex items-center gap-3 flex-1">
        <div className="p-1.5 rounded-md bg-background border border-border-subtle">
          <Activity className="w-3.5 h-3.5 text-foreground" />
        </div>
        <div>
          <h4 className="font-semibold tracking-tight text-sm group-hover:text-primary transition-colors">{repo}</h4>
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
            <span className="flex items-center font-mono bg-surface-active px-1 py-0.5 rounded border border-border-subtle">
              <GitBranch className="w-2.5 h-2.5 mr-1" /> {branch}
            </span>
            <span className="text-muted-foreground/50">•</span>
            <span className="font-mono">{commit}</span>
            <span className="text-muted-foreground/50">•</span>
            <span className="flex items-center"><Clock className="w-2.5 h-2.5 mr-1" /> {time}</span>
          </div>
        </div>
      </div>
      
      <div className="flex items-center gap-6">
        <div className="hidden sm:flex items-center gap-2">
          {findings.critical > 0 && (
            <Badge variant="critical" className="h-6 px-2">{findings.critical} Crit</Badge>
          )}
          {findings.high > 0 && (
            <Badge variant="warning" className="h-6 px-2">{findings.high} High</Badge>
          )}
          {findings.total === 0 && (
            <Badge variant="verified" className="h-6 px-2"><CheckCircle2 className="w-3 h-3 mr-1"/> Passed</Badge>
          )}
        </div>
        
        <Button variant="ghost" size="icon" className="group-hover:bg-background border border-transparent group-hover:border-border-subtle text-muted-foreground group-hover:text-foreground">
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </Link>
  );
}
