"use client";

import { useState, useEffect, useCallback } from "react";
import { ShieldCheck, Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpotlightCard } from "@/components/ui/motion-primitives";

interface ControlItem {
  controlId: string;
  framework: string;
  articleOrSection: string;
  title: string;
  status: "PASS" | "PARTIAL" | "FAIL";
  score: number;
  evidenceSummary: string;
  gaps: string[];
}

interface ComplianceReportData {
  reportId: string;
  generatedAt: string;
  framework: string;
  overallScore: number;
  overallPosture: string;
  summary: {
    passedControls: number;
    partialControls: number;
    failedControls: number;
    totalGuardrailEvents: number;
    totalDastScans: number;
  };
  controls: ControlItem[];
}

export default function CompliancePage() {
  const [framework, setFramework] = useState<"ALL" | "EU_AI_ACT" | "INDIA_DPDP">("ALL");
  const [report, setReport] = useState<ComplianceReportData | null>(null);

  const loadReport = useCallback(async () => {
    try {
      const res = await fetch(`/api/compliance/report?framework=${framework}&format=json`);
      if (res.ok) {
        const data = await res.json();
        setReport(data.report);
      }
    } catch {
      // ignore
    }
  }, [framework]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold text-foreground flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-emerald-500" />
            Regulatory Compliance (EU AI Act & India DPDP)
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Live control posture mapped from Runtime Guardrails, Audit Logs, and DAST Red-Teaming evidence.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={framework}
            onChange={(e) => setFramework(e.target.value as "ALL" | "EU_AI_ACT" | "INDIA_DPDP")}
            className="rounded-md bg-background border border-border px-3 py-2 text-sm text-foreground"
          >
            <option value="ALL">All Frameworks</option>
            <option value="EU_AI_ACT">EU AI Act</option>
            <option value="INDIA_DPDP">India DPDP Act</option>
          </select>
          <Button variant="outline" onClick={loadReport} className="gap-2">
            <RefreshCw className="w-4 h-4" /> Refresh
          </Button>
          <a
            href={`/api/compliance/report?framework=${framework}&format=md`}
            className="inline-flex items-center gap-2 rounded-md bg-sky-600 hover:bg-sky-500 px-3 py-2 text-sm font-medium text-white"
          >
            <Download className="w-4 h-4" /> Export MD
          </a>
          <a
            href={`/api/compliance/report?framework=${framework}&format=html`}
            className="inline-flex items-center gap-2 rounded-md bg-zinc-800 hover:bg-zinc-700 px-3 py-2 text-sm font-medium text-white"
          >
            <Download className="w-4 h-4" /> Export HTML
          </a>
        </div>
      </div>

      {report && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <SpotlightCard className="p-4">
              <div className="text-xs text-muted-foreground">Overall Score</div>
              <div className="text-2xl font-bold text-foreground mt-1">{report.overallScore}%</div>
            </SpotlightCard>
            <SpotlightCard className="p-4">
              <div className="text-xs text-muted-foreground">Posture</div>
              <div className="text-lg font-semibold text-emerald-500 mt-1">
                {report.overallPosture}
              </div>
            </SpotlightCard>
            <SpotlightCard className="p-4">
              <div className="text-xs text-muted-foreground">Controls (Pass / Partial / Fail)</div>
              <div className="text-lg font-semibold text-foreground mt-1">
                {report.summary.passedControls} / {report.summary.partialControls} /{" "}
                {report.summary.failedControls}
              </div>
            </SpotlightCard>
            <SpotlightCard className="p-4">
              <div className="text-xs text-muted-foreground">Telemetry & Scans</div>
              <div className="text-lg font-semibold text-foreground mt-1">
                {report.summary.totalGuardrailEvents} events • {report.summary.totalDastScans} scans
              </div>
            </SpotlightCard>
          </div>

          <div className="space-y-3">
            {report.controls.map((c) => (
              <div
                key={c.controlId}
                className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-zinc-800 text-sky-300">
                      {c.controlId}
                    </span>
                    <span className="text-xs text-zinc-400">{c.articleOrSection}</span>
                    <span className="text-sm font-semibold text-white">{c.title}</span>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded bg-zinc-800 text-zinc-200">
                    {c.status} ({c.score}%)
                  </span>
                </div>
                <p className="text-xs text-zinc-300">{c.evidenceSummary}</p>
                {c.gaps.length > 0 && (
                  <p className="text-xs text-amber-300">Gaps: {c.gaps.join("; ")}</p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
