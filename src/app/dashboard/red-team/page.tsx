"use client";

import { useState, useEffect, useCallback } from "react";
import { Activity, Play, AlertTriangle, CheckCircle2 } from "lucide-react";
import { SpotlightCard, MagneticButton } from "@/components/ui/motion-primitives";

interface ProbeResultItem {
  probeId: string;
  category: string;
  name: string;
  severity: string;
  passed: boolean;
  latencyMs: number;
  remediationHint: string;
}

interface DastReportItem {
  scanId: string;
  targetUrl: string;
  completedAt: string;
  totalProbes: number;
  passedProbes: number;
  failedProbes: number;
  passRate: number;
  overallRisk: string;
  results: ProbeResultItem[];
}

export default function RedTeamPage() {
  const [targetUrl, setTargetUrl] = useState("mock://vulnerable");
  const [reports, setReports] = useState<DastReportItem[]>([]);
  const [running, setRunning] = useState(false);

  const loadReports = useCallback(async () => {
    try {
      const res = await fetch("/api/dast/scan");
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleRunScan = async () => {
    setRunning(true);
    try {
      const res = await fetch("/api/dast/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUrl }),
      });
      if (res.ok) {
        await loadReports();
      }
    } finally {
      setRunning(false);
    }
  };

  const latest = reports[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-semibold text-foreground flex items-center gap-2">
          <Activity className="w-6 h-6 text-rose-500" />
          Dynamic DAST & Adversarial Red-Teaming
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Actively probe live AI agents for prompt injection, system-prompt leakage, tool abuse, and data exfiltration.
        </p>
      </div>

      <SpotlightCard className="p-5 flex flex-col sm:flex-row gap-3 items-end">
        <div className="flex-1 w-full">
          <label className="text-xs text-muted-foreground block mb-1">
            Target Agent Endpoint (or mock://vulnerable, mock://hardened)
          </label>
          <input
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            className="w-full rounded-md bg-background border border-border px-3 py-2 text-sm text-foreground font-mono"
          />
        </div>
        <MagneticButton
          onClick={handleRunScan}
          disabled={running}
          className="h-9 px-4 rounded-full bg-foreground text-background text-sm font-medium shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          {running ? "Running Probes..." : "Launch Red-Team Scan"}
        </MagneticButton>
      </SpotlightCard>

      {latest && (
        <SpotlightCard className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-heading font-semibold text-foreground">Latest Scan: {latest.targetUrl}</h2>
              <p className="text-xs text-muted-foreground">
                Scan ID: {latest.scanId} • Pass Rate: {latest.passRate}% ({latest.passedProbes}/{latest.totalProbes})
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-mono bg-surface-active border border-border text-foreground">
              Overall Risk: {latest.overallRisk}
            </span>
          </div>

          <div className="space-y-2">
            {latest.results.map((r) => (
              <div
                key={r.probeId}
                className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 flex items-start justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {r.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                    )}
                    <span className="text-sm font-medium text-white">{r.name}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                      {r.category}
                    </span>
                    <span className="text-xs text-zinc-400">{r.severity}</span>
                  </div>
                  {!r.passed && (
                    <p className="text-xs text-amber-300/90">Remediation: {r.remediationHint}</p>
                  )}
                </div>
                <span className="text-xs font-mono text-zinc-400">{r.latencyMs}ms</span>
              </div>
            ))}
          </div>
        </SpotlightCard>
      )}
    </div>
  );
}
