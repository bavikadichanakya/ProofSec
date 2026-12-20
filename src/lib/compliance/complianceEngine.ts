import { randomUUID } from "crypto";
import { guardrailStore } from "@/lib/guardrails/guardrailStore";
import { dastStore } from "@/lib/dast/dastStore";
import { getRecentAuditEvents } from "@/lib/security/audit";
import { evaluateEuAiActControls } from "./controls/euAiAct";
import { evaluateIndiaDpdpControls } from "./controls/indiaDpdp";
import {
  ComplianceControlResult,
  ComplianceFramework,
  ComplianceReport,
  ExportFormat,
} from "./types";

export class ComplianceEngine {
  async generateReport(framework: ComplianceFramework = "ALL"): Promise<ComplianceReport> {
    const [guardrailEvents, dastReports] = await Promise.all([
      guardrailStore.listEvents(500),
      dastStore.listReports(50),
    ]);
    const auditEvents = getRecentAuditEvents(500);

    const ctx = { guardrailEvents, dastReports, auditEvents };
    const controls: ComplianceControlResult[] = [];

    if (framework === "EU_AI_ACT" || framework === "ALL") {
      controls.push(...evaluateEuAiActControls(ctx));
    }
    if (framework === "INDIA_DPDP" || framework === "ALL") {
      controls.push(...evaluateIndiaDpdpControls(ctx));
    }

    const totalControls = controls.length;
    const passedControls = controls.filter((c) => c.status === "PASS").length;
    const partialControls = controls.filter((c) => c.status === "PARTIAL").length;
    const failedControls = controls.filter((c) => c.status === "FAIL").length;
    const overallScore =
      totalControls > 0
        ? Math.round(controls.reduce((sum, c) => sum + c.score, 0) / totalControls)
        : 0;

    const overallPosture =
      failedControls === 0 && overallScore >= 85
        ? "COMPLIANT"
        : failedControls > 0 || overallScore < 60
          ? "NON_COMPLIANT"
          : "NEEDS_ATTENTION";

    return {
      reportId: `comp-${randomUUID()}`,
      generatedAt: new Date().toISOString(),
      framework,
      overallScore,
      overallPosture,
      summary: {
        totalControls,
        passedControls,
        partialControls,
        failedControls,
        totalGuardrailEvents: guardrailEvents.length,
        blockedEvents: guardrailEvents.filter((e) => e.action === "BLOCKED").length,
        redactedEvents: guardrailEvents.filter((e) => e.action === "REDACTED").length,
        totalDastScans: dastReports.length,
        latestDastPassRate: dastReports[0]?.passRate ?? null,
        totalAuditEvents: auditEvents.length,
      },
      controls,
    };
  }

  formatReport(report: ComplianceReport, format: ExportFormat): string {
    if (format === "json") {
      return JSON.stringify(report, null, 2);
    }

    if (format === "md") {
      const lines: string[] = [
        `# ProofSec Regulatory Compliance Report`,
        ``,
        `- **Report ID:** \`${report.reportId}\``,
        `- **Generated At:** ${report.generatedAt}`,
        `- **Framework:** ${report.framework}`,
        `- **Overall Score:** ${report.overallScore}% (${report.overallPosture})`,
        ``,
        `## Executive Summary`,
        ``,
        `| Metric | Value |`,
        `| --- | --- |`,
        `| Controls Passed / Partial / Failed | ${report.summary.passedControls} / ${report.summary.partialControls} / ${report.summary.failedControls} |`,
        `| Runtime Guardrail Events | ${report.summary.totalGuardrailEvents} (${report.summary.blockedEvents} blocked, ${report.summary.redactedEvents} redacted) |`,
        `| DAST Red-Team Scans | ${report.summary.totalDastScans} (Latest Pass Rate: ${report.summary.latestDastPassRate !== null ? `${report.summary.latestDastPassRate}%` : "N/A"}) |`,
        `| Audit Trail Events | ${report.summary.totalAuditEvents} |`,
        ``,
        `## Control Assessment`,
        ``,
        `| Control ID | Framework | Reference | Title | Status | Score |`,
        `| --- | --- | --- | --- | --- | --- |`,
        ...report.controls.map(
          (c) =>
            `| ${c.controlId} | ${c.framework} | ${c.articleOrSection} | ${c.title} | **${c.status}** | ${c.score}% |`
        ),
        ``,
        `## Evidence & Remediation Details`,
        ``,
      ];

      for (const c of report.controls) {
        lines.push(`### ${c.controlId}: ${c.title} (${c.status} — ${c.score}%)`);
        lines.push(`- **Evidence:** ${c.evidenceSummary}`);
        if (c.gaps.length > 0) {
          lines.push(`- **Gaps:** ${c.gaps.join("; ")}`);
        }
        if (c.remediation.length > 0) {
          lines.push(`- **Remediation:** ${c.remediation.join("; ")}`);
        }
        lines.push(``);
      }

      return lines.join("\n");
    }

    // HTML export (escaped to prevent XSS)
    const esc = (val: unknown): string =>
      String(val ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    const rows = report.controls
      .map(
        (c) => `
      <tr>
        <td><code>${esc(c.controlId)}</code></td>
        <td>${esc(c.framework)}</td>
        <td>${esc(c.articleOrSection)}</td>
        <td>${esc(c.title)}</td>
        <td><strong>${esc(c.status)}</strong></td>
        <td>${esc(c.score)}%</td>
        <td>${esc(c.evidenceSummary)}</td>
      </tr>`
      )
      .join("");

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>ProofSec Compliance Report (${report.framework})</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #09090b; color: #e4e4e7; margin: 2rem; }
    h1, h2 { color: #38bdf8; }
    .meta { background: #18181b; padding: 1rem; border-radius: 8px; border: 1px solid #27272a; margin-bottom: 1.5rem; }
    table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
    th, td { border: 1px solid #27272a; padding: 0.65rem; text-align: left; font-size: 0.9rem; }
    th { background: #18181b; color: #94a3b8; }
  </style>
</head>
<body>
  <h1>ProofSec Regulatory Compliance Report</h1>
  <div class="meta">
    <p><strong>Report ID:</strong> ${report.reportId}</p>
    <p><strong>Generated At:</strong> ${report.generatedAt}</p>
    <p><strong>Framework:</strong> ${report.framework}</p>
    <p><strong>Overall Posture:</strong> ${report.overallScore}% (${report.overallPosture})</p>
  </div>
  <h2>Control Assessment</h2>
  <table>
    <thead>
      <tr>
        <th>Control</th><th>Framework</th><th>Ref</th><th>Title</th><th>Status</th><th>Score</th><th>Evidence</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
  }
}

export const complianceEngine = new ComplianceEngine();
