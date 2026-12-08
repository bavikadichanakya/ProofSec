"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Play, XCircle, Clock, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDistanceToNow } from "date-fns";

interface Job {
  id: string;
  type: string;
  status: 'QUEUED' | 'CLAIMED' | 'RUNNING' | 'COMPLETED' | 'RETRYING' | 'FAILED' | 'CANCELLED';
  attempts: number;
  maxAttempts: number;
  workerId: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
  lastError: string | null;
  correlationId: string | null;
}

const statusColors: Record<string, string> = {
  QUEUED: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  CLAIMED: "bg-purple-500/10 text-purple-500 border-purple-500/20",
  RUNNING: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
  COMPLETED: "bg-green-500/10 text-green-500 border-green-500/20",
  RETRYING: "bg-orange-500/10 text-orange-500 border-orange-500/20",
  FAILED: "bg-red-500/10 text-red-500 border-red-500/20",
  CANCELLED: "bg-gray-500/10 text-gray-500 border-gray-500/20",
};

export default function AdminQueueDashboard() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/queue?status=${statusFilter}`);
      const json = await res.json();
      setJobs(json.jobs || []);
    } catch (error) {
      console.error("Failed to fetch jobs", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
    const interval = setInterval(fetchJobs, 10000);
    return () => clearInterval(interval);
  }, [statusFilter]);

  // Actions for cancelling jobs would go here
  const cancelJob = async (id: string) => {
    // Implement API call
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Queue Management</h1>
          <p className="text-muted-foreground">Monitor background jobs and dead-letter queues</p>
        </div>
        <div className="flex items-center gap-4">
          <Select value={statusFilter} onValueChange={(val) => setStatusFilter(val || 'ALL')}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Filter Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="QUEUED">Queued</SelectItem>
              <SelectItem value="RUNNING">Running</SelectItem>
              <SelectItem value="RETRYING">Retrying</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
              <SelectItem value="FAILED">Failed</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={fetchJobs} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="border rounded-md overflow-hidden bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b">
              <tr>
                <th className="px-4 py-3">Job ID</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Attempts</th>
                <th className="px-4 py-3">Worker</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    No jobs found.
                  </td>
                </tr>
              ) : (
                jobs.map(job => (
                  <tr key={job.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs">{job.id.slice(0, 8)}...</td>
                    <td className="px-4 py-3 font-medium text-white">{job.type}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className={statusColors[job.status] || ""}>
                        {job.status}
                      </Badge>
                      {job.lastError && (
                        <div className="text-[10px] text-red-400 mt-1 truncate max-w-[200px]" title={job.lastError}>
                          {job.lastError}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {job.attempts} / {job.maxAttempts}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {job.workerId ? job.workerId.slice(0, 15) + '...' : '-'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        {['QUEUED', 'RETRYING', 'RUNNING'].includes(job.status) && (
                          <Button variant="ghost" size="icon" onClick={() => cancelJob(job.id)} className="h-8 w-8 text-red-500 hover:text-red-400 hover:bg-red-500/10">
                            <XCircle className="h-4 w-4" />
                          </Button>
                        )}
                        {job.status === 'FAILED' && (
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-500 hover:text-blue-400 hover:bg-blue-500/10">
                            <Play className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
