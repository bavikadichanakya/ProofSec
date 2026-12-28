import { calculateSecurityScore, normalizeCweId } from "../scoring/securityScore";

export interface AuditReportInput {
  repositoryName: string;
  branchName: string;
  commitSha: string;
  generatedAt?: string | Date;
  filesScanned?: number;
  securityScore?: number | null;
  issues: any[];
}

const SEVERITY_ORDER: Record<string, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
  INFO: 4,
};

const SEVERITY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  CRITICAL: { bg: "#fef2f2", text: "#b91c1c", border: "#fecaca" },
  HIGH: { bg: "#fffbeb", text: "#b45309", border: "#fde68a" },
  MEDIUM: { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe" },
  LOW: { bg: "#f8fafc", text: "#475569", border: "#cbd5e1" },
  INFO: { bg: "#f8fafc", text: "#64748b", border: "#e2e8f0" },
};

export function escapeHtml(value: unknown): string {
  const str = value == null ? "" : String(value);
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getNormalizedSeverity(iss: any): "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO" {
  const raw = (iss?.metadata?.severity || iss?.finding?.severity || iss?.severity || "MEDIUM")
    .toString()
    .toUpperCase();
  if (raw === "CRITICAL" || raw === "HIGH" || raw === "MEDIUM" || raw === "LOW" || raw === "INFO") {
    return raw;
  }
  return "MEDIUM";
}

function getShortTitle(rawTitle: string): string {
  const firstLine = rawTitle.split(/\r?\n/)[0] || rawTitle;
  const firstSentence = firstLine.split(/(?<=\.)\s+/)[0] || firstLine;
  return firstSentence.trim() || "Security Vulnerability";
}

function normalizeIssue(iss: any) {
  const severity = getNormalizedSeverity(iss);
  const rawTitle = iss?.metadata?.title || iss?.finding?.title || iss?.title || "Security Vulnerability";
  const shortTitle = getShortTitle(rawTitle);
  const cwe = normalizeCweId(iss?.metadata?.cwe || iss?.finding?.cweId) || "Unclassified";
  const file = iss?.deterministic?.file || iss?.filePath || "unknown";
  const line = iss?.deterministic?.lineNumber || iss?.lineNumber || 0;
  const description =
    iss?.aiAnalysis?.semanticExplanation ||
    iss?.finding?.description ||
    (rawTitle !== shortTitle ? rawTitle : "No detailed description provided.");
  const rootCause = iss?.aiAnalysis?.engineeringRootCause || iss?.aiAnalysis?.remediation?.rationale || "";
  const attackPathSteps: string[] = Array.isArray(iss?.aiAnalysis?.attackPath)
    ? iss.aiAnalysis.attackPath
        .map((step: any) => (typeof step === "string" ? step : step?.action || step?.step || ""))
        .filter((s: string) => s && s !== "N/A" && s !== "Unknown")
    : [];
  const impact = iss?.aiAnalysis?.impact || "";
  const unsafeCode =
    iss?.evidence?.unsafeCode ||
    iss?.deterministic?.trace?.[0]?.codeSnippet ||
    iss?.aiAnalysis?.remediation?.currentCode ||
    "";
  const remediation =
    iss?.aiAnalysis?.remediation?.secureReplacement ||
    iss?.aiAnalysis?.remediation?.rationale ||
    "";

  return {
    severity,
    shortTitle,
    rawTitle,
    cwe,
    file,
    line,
    description,
    rootCause,
    attackPathSteps,
    impact,
    unsafeCode,
    remediation,
  };
}

export function sortAndNormalizeIssues(issues: any[]) {
  return [...(issues || [])]
    .map(normalizeIssue)
    .sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9));
}

export function getSeverityCounts(normalizedIssues: ReturnType<typeof sortAndNormalizeIssues>) {
  const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFO: 0 };
  for (const item of normalizedIssues) {
    counts[item.severity] += 1;
  }
  return counts;
}

export function buildAuditReportHtml(input: AuditReportInput): string {
  const normalized = sortAndNormalizeIssues(input.issues);
  const counts = getSeverityCounts(normalized);
  const score = input.securityScore ?? calculateSecurityScore(input.issues);
  const dateLabel = new Date(input.generatedAt || Date.now()).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const shortSha = (input.commitSha || "local").slice(0, 7);

  const scoreColor = score >= 85 ? "#047857" : score >= 70 ? "#b45309" : "#b91c1c";

  const findingsHtml =
    normalized.length === 0
      ? `<div class="empty-state">No vulnerabilities were detected in this scan.</div>`
      : normalized
          .map((item, idx) => {
            const sevStyle = SEVERITY_COLORS[item.severity] || SEVERITY_COLORS.MEDIUM;
            const hasCode = item.unsafeCode && item.unsafeCode !== "N/A";
            const hasRemediation = item.remediation && item.remediation !== "N/A";
            const hasRootCause = item.rootCause && item.rootCause !== "N/A" && item.rootCause !== "Unknown";
            const hasImpact = item.impact && item.impact !== "N/A" && item.impact !== "Unknown";

            return `
      <article class="finding-card">
        <div class="finding-header">
          <div class="finding-title-row">
            <span class="sev-badge" style="background:${sevStyle.bg};color:${sevStyle.text};border-color:${sevStyle.border};">${escapeHtml(item.severity)}</span>
            <span class="finding-index">#${idx + 1}</span>
            <h3 class="finding-title">${escapeHtml(item.shortTitle)}</h3>
          </div>
          <div class="finding-meta">
            <span class="meta-pill">${escapeHtml(item.cwe)}</span>
            <span class="meta-location">${escapeHtml(item.file)}:L${escapeHtml(item.line)}</span>
          </div>
        </div>
        <div class="finding-body">
          <div class="section-block">
            <div class="section-label">Description</div>
            <p>${escapeHtml(item.description)}</p>
          </div>
          ${
            hasRootCause
              ? `<div class="section-block">
            <div class="section-label">Root Cause</div>
            <p>${escapeHtml(item.rootCause)}</p>
          </div>`
              : ""
          }
          ${
            item.attackPathSteps.length > 0 || hasImpact
              ? `<div class="section-block">
            <div class="section-label">Attack Path &amp; Impact</div>
            ${
              item.attackPathSteps.length > 0
                ? `<ol class="attack-list">${item.attackPathSteps
                    .map((s) => `<li>${escapeHtml(s)}</li>`)
                    .join("")}</ol>`
                : ""
            }
            ${hasImpact ? `<p class="impact-text"><strong>Impact:</strong> ${escapeHtml(item.impact)}</p>` : ""}
          </div>`
              : ""
          }
          ${
            hasCode
              ? `<div class="section-block">
            <div class="section-label">Vulnerable Code Snippet</div>
            <pre class="code-block"><code>${escapeHtml(item.unsafeCode)}</code></pre>
          </div>`
              : ""
          }
          ${
            hasRemediation
              ? `<div class="section-block">
            <div class="section-label">Recommended Remediation</div>
            <pre class="code-block remediation-block"><code>${escapeHtml(item.remediation)}</code></pre>
          </div>`
              : ""
          }
        </div>
      </article>`;
          })
          .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>ProofSec XAI Audit Report - ${escapeHtml(input.repositoryName)}</title>
  <style>
    @page { margin: 14mm; size: A4; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      font-size: 11px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .report-container {
      width: 100%;
      max-width: 100%;
      margin: 0 auto;
    }
    .report-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 16px;
      gap: 16px;
    }
    .brand-kicker {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #0284c7;
      margin-bottom: 4px;
    }
    .report-title {
      margin: 0 0 6px 0;
      font-size: 20px;
      font-weight: 700;
      color: #0f172a;
    }
    .header-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      color: #475569;
      font-size: 10.5px;
    }
    .header-meta code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      background: #f1f5f9;
      padding: 1px 5px;
      border-radius: 4px;
      color: #0f172a;
    }
    .score-box {
      border: 1.5px solid #cbd5e1;
      border-radius: 10px;
      padding: 10px 14px;
      text-align: center;
      min-width: 116px;
      background: #f8fafc;
    }
    .score-label {
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #475569;
    }
    .score-value {
      font-size: 22px;
      font-weight: 800;
      color: ${scoreColor};
      margin-top: 2px;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 8px;
      margin-bottom: 18px;
    }
    .summary-card {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px 10px;
      background: #f8fafc;
    }
    .summary-card .label {
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #64748b;
    }
    .summary-card .count {
      font-size: 16px;
      font-weight: 800;
      margin-top: 2px;
      color: #0f172a;
    }
    .section-heading {
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #334155;
      margin: 0 0 10px 0;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
    }
    .finding-card {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      margin-bottom: 12px;
      background: #ffffff;
      break-inside: avoid;
      page-break-inside: avoid;
      overflow: hidden;
    }
    .finding-header {
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      padding: 8px 12px;
    }
    .finding-title-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 4px;
    }
    .sev-badge {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 4px;
      border: 1px solid transparent;
      font-size: 9.5px;
      font-weight: 700;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      flex-shrink: 0;
    }
    .finding-index {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10px;
      color: #64748b;
      font-weight: 700;
      flex-shrink: 0;
    }
    .finding-title {
      margin: 0;
      font-size: 12px;
      font-weight: 700;
      color: #0f172a;
      overflow-wrap: anywhere;
    }
    .finding-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10px;
      color: #334155;
    }
    .meta-pill {
      background: #e2e8f0;
      color: #0f172a;
      padding: 1px 6px;
      border-radius: 4px;
      font-weight: 600;
    }
    .meta-location {
      color: #475569;
      overflow-wrap: anywhere;
    }
    .finding-body {
      padding: 10px 12px;
    }
    .section-block {
      margin-bottom: 8px;
    }
    .section-block:last-child {
      margin-bottom: 0;
    }
    .section-label {
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #475569;
      margin-bottom: 2px;
    }
    .section-block p {
      margin: 0;
      color: #1e293b;
      overflow-wrap: anywhere;
    }
    .attack-list {
      margin: 2px 0 4px 16px;
      padding: 0;
      color: #1e293b;
    }
    .impact-text {
      margin-top: 4px !important;
    }
    .code-block {
      margin: 2px 0 0 0;
      padding: 8px 10px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 9.5px;
      line-height: 1.45;
      color: #0f172a;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .remediation-block {
      background: #f0fdf4;
      border-color: #bbf7d0;
    }
    .empty-state {
      padding: 24px;
      text-align: center;
      border: 1px dashed #cbd5e1;
      border-radius: 8px;
      color: #475569;
    }
  </style>
</head>
<body>
  <main class="report-container">
    <header class="report-header">
      <div>
        <div class="brand-kicker">ProofSec XAI &bull; Security Audit Report</div>
        <h1 class="report-title">${escapeHtml(input.repositoryName || "Target Repository")}</h1>
        <div class="header-meta">
          <span>Branch: <code>${escapeHtml(input.branchName || "main")}</code></span>
          <span>Commit: <code>${escapeHtml(shortSha)}</code></span>
          <span>Files Scanned: <code>${escapeHtml(input.filesScanned ?? 1)}</code></span>
          <span>Generated: <code>${escapeHtml(dateLabel)}</code></span>
        </div>
      </div>
      <div class="score-box">
        <div class="score-label">Security Score</div>
        <div class="score-value">${escapeHtml(score)}/100</div>
      </div>
    </header>

    <section class="summary-grid" aria-label="Severity Breakdown">
      <div class="summary-card"><div class="label">Total</div><div class="count">${normalized.length}</div></div>
      <div class="summary-card"><div class="label" style="color:#b91c1c;">Critical</div><div class="count" style="color:#b91c1c;">${counts.CRITICAL}</div></div>
      <div class="summary-card"><div class="label" style="color:#b45309;">High</div><div class="count" style="color:#b45309;">${counts.HIGH}</div></div>
      <div class="summary-card"><div class="label" style="color:#1d4ed8;">Medium</div><div class="count" style="color:#1d4ed8;">${counts.MEDIUM}</div></div>
      <div class="summary-card"><div class="label">Low</div><div class="count">${counts.LOW}</div></div>
      <div class="summary-card"><div class="label">Info</div><div class="count">${counts.INFO}</div></div>
    </section>

    <section>
      <h2 class="section-heading">Verified Findings (${normalized.length})</h2>
      ${findingsHtml}
    </section>
  </main>
</body>
</html>`;
}

export function buildAuditReportMarkdown(input: AuditReportInput): string {
  const normalized = sortAndNormalizeIssues(input.issues);
  const counts = getSeverityCounts(normalized);
  const score = input.securityScore ?? calculateSecurityScore(input.issues);
  const dateLabel = new Date(input.generatedAt || Date.now()).toISOString();

  const lines: string[] = [
    `# ProofSec XAI Security Audit Report`,
    ``,
    `- **Repository:** ${input.repositoryName || "Target Repository"}`,
    `- **Branch:** ${input.branchName || "main"}`,
    `- **Commit:** ${(input.commitSha || "local").slice(0, 7)}`,
    `- **Files Scanned:** ${input.filesScanned ?? 1}`,
    `- **Security Score:** ${score}/100`,
    `- **Generated:** ${dateLabel}`,
    ``,
    `## Severity Summary`,
    ``,
    `| Total | Critical | High | Medium | Low | Info |`,
    `| :---: | :---: | :---: | :---: | :---: | :---: |`,
    `| ${normalized.length} | ${counts.CRITICAL} | ${counts.HIGH} | ${counts.MEDIUM} | ${counts.LOW} | ${counts.INFO} |`,
    ``,
    `## Findings`,
    ``,
  ];

  normalized.forEach((item, idx) => {
    lines.push(`### ${idx + 1}. [${item.severity}] ${item.shortTitle}`);
    lines.push(`- **CWE:** ${item.cwe}`);
    lines.push(`- **Location:** \`${item.file}:L${item.line}\``);
    lines.push(`- **Description:** ${item.description}`);
    if (item.rootCause && item.rootCause !== "N/A" && item.rootCause !== "Unknown") {
      lines.push(`- **Root Cause:** ${item.rootCause}`);
    }
    if (item.impact && item.impact !== "N/A" && item.impact !== "Unknown") {
      lines.push(`- **Impact:** ${item.impact}`);
    }
    if (item.unsafeCode && item.unsafeCode !== "N/A") {
      lines.push(`\n**Vulnerable Code:**\n\`\`\`\n${item.unsafeCode}\n\`\`\``);
    }
    if (item.remediation && item.remediation !== "N/A") {
      lines.push(`\n**Recommended Remediation:**\n\`\`\`\n${item.remediation}\n\`\`\``);
    }
    lines.push(``);
  });

  return lines.join("\n");
}

export function buildAuditReportJson(input: AuditReportInput): string {
  const normalized = sortAndNormalizeIssues(input.issues);
  const counts = getSeverityCounts(normalized);
  const score = input.securityScore ?? calculateSecurityScore(input.issues);

  return JSON.stringify(
    {
      report: "ProofSec XAI Security Audit Report",
      generatedAt: new Date(input.generatedAt || Date.now()).toISOString(),
      repository: input.repositoryName || "Target Repository",
      branch: input.branchName || "main",
      commitSha: input.commitSha || "local",
      filesScanned: input.filesScanned ?? 1,
      securityScore: score,
      summary: {
        total: normalized.length,
        bySeverity: counts,
      },
      findings: normalized,
    },
    null,
    2
  );
}
