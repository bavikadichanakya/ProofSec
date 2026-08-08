"use client";

import { useEffect, useState } from "react";
import { Activity, Database, Server, RefreshCw, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface HealthData {
  status: string;
  dbLatencyMs: number;
  queue: {
    queued: number;
    running: number;
    failed: number;
    completed: number;
  };
  workers: {
    active: number;
    workerIds: string[];
  };
  timestamp: string;
  error?: string;
}

export default function AdminHealthDashboard() {
  const [data, setData] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchHealth = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/health");
      const json = await res.json();
      setData(json);
    } catch (error) {
      console.error("Failed to fetch health data", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, 10000); // Poll every 10s
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">System Health</h1>
          <p className="text-muted-foreground">Real-time observability and operational metrics</p>
        </div>
        <div className="flex items-center gap-4">
          <Badge variant={data?.status === 'healthy' ? 'default' : 'critical'} className="text-sm px-4 py-1">
            {data?.status === 'healthy' ? (
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> Healthy</span>
            ) : (
              <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4" /> Unhealthy</span>
            )}
          </Badge>
          <Button variant="outline" size="sm" onClick={fetchHealth} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Database Latency</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">
              {data ? `${data.dbLatencyMs}ms` : '--'}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Prisma Query (SELECT 1)
            </p>
          </CardContent>
        </Card>
        
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Workers</CardTitle>
            <Server className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">
              {data?.workers.active ?? '--'}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Reporting heartbeat &lt; 60s
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Jobs Queued</CardTitle>
            <Activity className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">
              {data?.queue.queued ?? '--'}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Pending execution
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Jobs Failed</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">
              {data?.queue.failed ?? '--'}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Exceeded max retries
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="bg-card">
          <CardHeader>
            <CardTitle>Queue Metrics</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center border-b border-border/50 pb-2">
              <span className="text-muted-foreground">Queued</span>
              <span className="font-mono text-white">{data?.queue.queued ?? '--'}</span>
            </div>
            <div className="flex justify-between items-center border-b border-border/50 pb-2">
              <span className="text-muted-foreground">Running</span>
              <span className="font-mono text-white">{data?.queue.running ?? '--'}</span>
            </div>
            <div className="flex justify-between items-center border-b border-border/50 pb-2">
              <span className="text-muted-foreground">Completed</span>
              <span className="font-mono text-white">{data?.queue.completed ?? '--'}</span>
            </div>
            <div className="flex justify-between items-center pb-2">
              <span className="text-muted-foreground">Failed</span>
              <span className="font-mono text-red-400">{data?.queue.failed ?? '--'}</span>
            </div>
          </CardContent>
        </Card>
        
        <Card className="bg-card">
          <CardHeader>
            <CardTitle>Active Workers</CardTitle>
          </CardHeader>
          <CardContent>
            {data?.workers.workerIds.length ? (
              <ul className="space-y-2">
                {data.workers.workerIds.map(id => (
                  <li key={id} className="flex items-center gap-2 text-sm">
                    <div className="h-2 w-2 rounded-full bg-green-500"></div>
                    <span className="font-mono text-white">{id}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-muted-foreground py-8 text-center border border-dashed rounded-lg">
                No active workers detected
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
