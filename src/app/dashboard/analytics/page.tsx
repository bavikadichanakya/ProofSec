"use client";

import { useState, useEffect } from "react";
import { BarChart2, ShieldAlert, GitBranch, Activity, TrendingUp, Search } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Routes } from "@/lib/routes";

export default function AnalyticsPage() {
  const [stats, setStats] = useState({
    investigations: 0,
    repositories: 0,
    findings: 0,
    isLoading: true
  });

  useEffect(() => {
    async function loadStats() {
      try {
        const [invRes, repoRes, findRes] = await Promise.all([
          fetch("/api/investigations?limit=1"),
          fetch("/api/repositories"),
          fetch("/api/findings?limit=1")
        ]);
        
        let investigations = 0;
        let repositories = 0;
        let findings = 0;

        if (invRes.ok) {
          const data = await invRes.json();
          investigations = data.pagination?.total || data.investigations?.length || 0;
        }
        
        if (repoRes.ok) {
          const data = await repoRes.json();
          repositories = data.repositories?.length || 0;
        }

        if (findRes.ok) {
          const data = await findRes.json();
          // Depending on API response, this could be total count if provided
          findings = data.findings?.length || 0; 
        }

        setStats({
          investigations,
          repositories,
          findings,
          isLoading: false
        });
      } catch (error) {
        console.error("Failed to load analytics stats:", error);
        setStats(prev => ({ ...prev, isLoading: false }));
      }
    }

    loadStats();
  }, []);

  const hasData = stats.investigations > 0 || stats.repositories > 0 || stats.findings > 0;

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-heading font-bold tracking-tight flex items-center gap-3">
            <BarChart2 className="w-8 h-8 text-primary" />
            Security Analytics
          </h1>
          <p className="text-muted-foreground mt-1">Enterprise dashboard for security trends, repository health, and MTTR metrics.</p>
        </div>
      </div>

      {!stats.isLoading && hasData ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Search className="w-4 h-4" /> Total Investigations
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.investigations}</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <GitBranch className="w-4 h-4" /> Repositories Scanned
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.repositories}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <ShieldAlert className="w-4 h-4" /> Total Findings
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.findings}</div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <Card className="border-border-subtle bg-surface/50 min-h-[400px] flex items-center justify-center">
        <EmptyState 
          icon={<BarChart2 className="w-12 h-12 text-muted-foreground/50" />}
          title="Analytics Data Required"
          description={"Analytics will become available after sufficient investigation history has been collected.\n\nFuture analytics include:\n• Security Score Trend\n• Repository Health\n• Risk Distribution\n• MTTR\n• Investigation Frequency"}
          action={
            !hasData ? (
              <Link href={Routes.investigate()}>
                <Button>
                  Start an Investigation
                </Button>
              </Link>
            ) : undefined
          }
        />
      </Card>
    </div>
  );
}
