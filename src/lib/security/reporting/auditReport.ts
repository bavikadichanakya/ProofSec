import { calculateSecurityScore, normalizeCweId } from "../scoring/securityScore";
import { getBaselineCvssForCwe, CvssResult } from "../scoring/cvss";

export interface AuditReportInput {
  repositoryName: string;
  branchName: string;
  commitSha: string;
  generatedAt?: string | Date;
  filesScanned?: number;
  skippedFilesCount?: number;
  skippedFiles?: Array<{ path: string; reason: string }>;
  securityScore?: number | null;
  issues: any[];
}

type VerificationBucket = "CONFIRMED" | "LIKELY" | "UNVERIFIED" | "FAILED";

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

const VERIFICATION_COLORS: Record<VerificationBucket, { bg: string; text: string; border: string }> = {
  CONFIRMED: { bg: "#ecfdf5", text: "#047857", border: "#a7f3d0" },
  LIKELY: { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe" },
  UNVERIFIED: { bg: "#fffbeb", text: "#b45309", border: "#fde68a" },
  FAILED: { bg: "#fef2f2", text: "#b91c1c", border: "#fecaca" },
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

function resolveVerificationStatus(iss: any, dataFlow: any[]): VerificationBucket {
  const rawStatus = (iss?.evidence?.status || iss?.verificationStatus || "").toString().toUpperCase();
  if (rawStatus === "CONFIRMED" || rawStatus === "LIKELY" || rawStatus === "UNVERIFIED" || rawStatus === "FAILED") {
    return rawStatus;
  }
  if (rawStatus === "VERIFIED") {
    return dataFlow.length > 0 ? "CONFIRMED" : "LIKELY";
  }
  return dataFlow.length > 0 ? "CONFIRMED" : "LIKELY";
}

function resolveEvidenceStrength(status: VerificationBucket, iss: any): string {
  const explicit = iss?.evidence?.strength;
  if (explicit && ["HIGH", "MEDIUM", "LOW", "FAILED"].includes(String(explicit).toUpperCase())) {
    return String(explicit).toUpperCase();
  }
  if (status === "CONFIRMED") return "HIGH";
  if (status === "LIKELY") return "MEDIUM";
  if (status === "UNVERIFIED") return "LOW";
  return "FAILED";
}

function getCweReferenceUrl(cwe: string): string | null {
  const match = cwe.match(/CWE-(\d+)/i);
  return match ? `https://cwe.mitre.org/data/definitions/${match[1]}.html` : null;
}

function normalizeIssue(iss: any) {
  const severity = getNormalizedSeverity(iss);
  const rawTitle = iss?.metadata?.title || iss?.finding?.title || iss?.title || "Security Vulnerability";
  const shortTitle = getShortTitle(rawTitle);
  const cwe = normalizeCweId(iss?.metadata?.cwe || iss?.finding?.cweId) || "Unclassified";
  const cvss: CvssResult = getBaselineCvssForCwe(cwe);
  const file = iss?.deterministic?.file || iss?.filePath || "unknown";
  const line = iss?.deterministic?.lineNumber || iss?.lineNumber || 0;

  const rawDataFlow = Array.isArray(iss?.deterministic?.dataFlow) ? iss.deterministic.dataFlow : [];
  const dataFlowStatus: "ESTABLISHED" | "NOT_ESTABLISHED" =
    rawDataFlow.length > 0 ? "ESTABLISHED" : "NOT_ESTABLISHED";

  const verificationStatus = resolveVerificationStatus(iss, rawDataFlow);
  const evidenceStrength = resolveEvidenceStrength(verificationStatus, iss);
  const confidence =
    iss?.metadata?.confidence ||
    (verificationStatus === "CONFIRMED" ? "High" : verificationStatus === "LIKELY" ? "Medium" : "Low");

  const rawLocations = iss?.deterministic?.affectedLocations || iss?.extra?.affectedLocations;
  const affectedLocations: Array<{ line: number; snippet?: string }> =
    Array.isArray(rawLocations) && rawLocations.length > 0
      ? rawLocations
      : [{ line, snippet: iss?.evidence?.unsafeCode || iss?.deterministic?.trace?.[0]?.codeSnippet || "" }];

  const description =
    iss?.aiAnalysis?.semanticExplanation ||
    iss?.finding?.description ||
    (rawTitle !== shortTitle ? rawTitle : "No detailed description provided.");
  const rootCause = iss?.aiAnalysis?.engineeringRootCause || iss?.aiAnalysis?.remediation?.rationale || "";
  const attackPathSteps: string[] = Array.isArray(iss?.aiAnalysis?.attackPath)
    ? iss.aiAnalysis.attackPath
        .map((step: any) => (typeof step === "string" ? step : step?.action || step?.step || step?.description || ""))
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
  const owaspUrl = iss?.metadata?.owaspUrl || "https://owasp.org/Top10/";
  const cweUrl = getCweReferenceUrl(cwe);

  return {
    severity,
    shortTitle,
    rawTitle,
    cwe,
    cweUrl,
    owaspUrl,
    cvss,
    file,
    line,
    affectedLocations,
    dataFlow: rawDataFlow,
    dataFlowStatus,
    verificationStatus,
    evidenceStrength,
    confidence,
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

export function getVerificationCounts(normalizedIssues: ReturnType<typeof sortAndNormalizeIssues>) {
  const counts: Record<VerificationBucket, number> = {
    CONFIRMED: 0,
    LIKELY: 0,
    UNVERIFIED: 0,
    FAILED: 0,
  };
  for (const item of normalizedIssues) {
    counts[item.verificationStatus] += 1;
  }
  return counts;
}

function renderFindingCardHtml(item: ReturnType<typeof normalizeIssue>, idx: number): string {
  const sevStyle = SEVERITY_COLORS[item.severity] || SEVERITY_COLORS.MEDIUM;
  const verStyle = VERIFICATION_COLORS[item.verificationStatus];
  const hasCode = item.unsafeCode && item.unsafeCode !== "N/A";
  const hasRemediation = item.remediation && item.remediation !== "N/A";
  const hasRootCause = item.rootCause && item.rootCause !== "N/A" && item.rootCause !== "Unknown";
  const hasImpact = item.impact && item.impact !== "N/A" && item.impact !== "Unknown";

  const locationsStr = item.affectedLocations
    .map((loc) => `${item.file}:L${loc.line}`)
    .join(", ");

  const dataFlowHtml =
    item.dataFlowStatus === "ESTABLISHED"
      ? `<ol class="attack-list">${item.dataFlow
          .map(
            (df: any) =>
              `<li><strong>${escapeHtml(df.type || "STEP")}</strong> <code>${escapeHtml(df.variable || "")}</code> (L${escapeHtml(df.line ?? item.line)})</li>`
          )
          .join("")}</ol>`
      : `<p class="muted-note">Data flow not established by static engine.</p>`;

  return `
      <article class="finding-card">
        <div class="finding-header">
          <div class="finding-title-row">
            <span class="sev-badge" style="background:${sevStyle.bg};color:${sevStyle.text};border-color:${sevStyle.border};">${escapeHtml(item.severity)}</span>
            <span class="sev-badge" style="background:${verStyle.bg};color:${verStyle.text};border-color:${verStyle.border};">${escapeHtml(item.verificationStatus)}</span>
            <span class="finding-index">#${idx + 1}</span>
            <h3 class="finding-title">${escapeHtml(item.shortTitle)}</h3>
          </div>
          <div class="finding-meta">
            <span class="meta-pill">${escapeHtml(item.cwe)}</span>
            <span class="meta-pill">CVSS 3.1: ${escapeHtml(item.cvss.score.toFixed(1))} (CWE Baseline)</span>
            <span class="meta-pill">Evidence: ${escapeHtml(item.evidenceStrength)} &bull; Confidence: ${escapeHtml(item.confidence)}</span>
          </div>
          <div class="meta-location" style="margin-top:4px;">
            <strong>Affected Locations (${item.affectedLocations.length}):</strong> ${escapeHtml(locationsStr)}
          </div>
          <div class="meta-location" style="margin-top:2px;">
            <strong>CVSS Vector:</strong> <code>${escapeHtml(item.cvss.vector)}</code>
          </div>
        </div>
        <div class="finding-body">
          <div class="section-block">
            <div class="section-label">Description</div>
            <p>${escapeHtml(item.description)}</p>
          </div>
          <div class="section-block">
            <div class="section-label">Source-to-Sink / Data Flow</div>
            ${dataFlowHtml}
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
          <div class="ref-links">
            ${item.cweUrl ? `<a href="${escapeHtml(item.cweUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.cwe)} Reference</a>` : ""}
            <a href="${escapeHtml(item.owaspUrl)}" target="_blank" rel="noopener noreferrer">OWASP Top 10 Reference</a>
          </div>
        </div>
      </article>`;
}

export function buildAuditReportHtml(input: AuditReportInput): string {
  const normalized = sortAndNormalizeIssues(input.issues);
  const counts = getSeverityCounts(normalized);
  const verCounts = getVerificationCounts(normalized);
  const score = input.securityScore ?? calculateSecurityScore(input.issues);
  const dateLabel = new Date(input.generatedAt || Date.now()).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const shortSha = (input.commitSha || "local").slice(0, 12);
  const scoreColor = score >= 85 ? "#047857" : score >= 70 ? "#b45309" : "#b91c1c";

  const primaryFindings = normalized.filter(
    (item) => item.verificationStatus === "CONFIRMED" || item.verificationStatus === "LIKELY"
  );
  const unverifiedOrFailed = normalized.filter(
    (item) => item.verificationStatus === "UNVERIFIED" || item.verificationStatus === "FAILED"
  );
  const skippedCount = input.skippedFilesCount ?? input.skippedFiles?.length ?? 0;

  const primaryHtml =
    primaryFindings.length === 0
      ? `<div class="empty-state">No confirmed or likely static findings in this scan.</div>`
      : primaryFindings.map((item, idx) => renderFindingCardHtml(item, idx)).join("\n");

  const unverifiedHtml =
    unverifiedOrFailed.length === 0
      ? `<div class="empty-state">No unverified, failed, or suppressed detections recorded.</div>`
      : unverifiedOrFailed.map((item, idx) => renderFindingCardHtml(item, idx)).join("\n");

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
    .report-container { width: 100%; max-width: 100%; margin: 0 auto; }
    .report-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 14px;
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
    .report-title { margin: 0 0 6px 0; font-size: 20px; font-weight: 700; color: #0f172a; }
    .header-meta { display: flex; flex-wrap: wrap; gap: 6px 14px; color: #475569; font-size: 10.5px; }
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
      min-width: 145px;
      background: #f8fafc;
    }
    .score-label { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; }
    .score-value { font-size: 22px; font-weight: 800; color: ${scoreColor}; margin-top: 2px; }
    .summary-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-bottom: 10px; }
    .verify-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px; }
    .summary-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 7px 10px; background: #f8fafc; }
    .summary-card .label { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }
    .summary-card .count { font-size: 15px; font-weight: 800; margin-top: 2px; color: #0f172a; }
    .info-box {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px 12px;
      background: #f8fafc;
      margin-bottom: 14px;
    }
    .info-box p { margin: 4px 0; color: #334155; }
    .section-heading {
      font-size: 12.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #334155;
      margin: 14px 0 8px 0;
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
    .finding-header { background: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 8px 12px; }
    .finding-title-row { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; flex-wrap: wrap; }
    .sev-badge {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 4px;
      border: 1px solid transparent;
      font-size: 9px;
      font-weight: 700;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      flex-shrink: 0;
    }
    .finding-index { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10px; color: #64748b; font-weight: 700; }
    .finding-title { margin: 0; font-size: 12px; font-weight: 700; color: #0f172a; overflow-wrap: anywhere; }
    .finding-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 9.5px;
      color: #334155;
    }
    .meta-pill { background: #e2e8f0; color: #0f172a; padding: 1px 6px; border-radius: 4px; font-weight: 600; }
    .meta-location { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 9.5px; color: #475569; overflow-wrap: anywhere; }
    .finding-body { padding: 10px 12px; }
    .section-block { margin-bottom: 8px; }
    .section-block:last-child { margin-bottom: 0; }
    .section-label { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; margin-bottom: 2px; }
    .section-block p { margin: 0; color: #1e293b; overflow-wrap: anywhere; }
    .muted-note { color: #64748b !important; font-style: italic; }
    .attack-list { margin: 2px 0 4px 16px; padding: 0; color: #1e293b; }
    .impact-text { margin-top: 4px !important; }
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
    .remediation-block { background: #f0fdf4; border-color: #bbf7d0; }
    .ref-links { margin-top: 8px; padding-top: 6px; border-top: 1px dashed #e2e8f0; display: flex; gap: 14px; font-size: 9.5px; }
    .ref-links a { color: #0284c7; text-decoration: none; font-weight: 600; }
    .empty-state { padding: 16px; text-align: center; border: 1px dashed #cbd5e1; border-radius: 8px; color: #475569; }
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
        <div class="score-label">ProofSec Risk Health Score</div>
        <div class="score-value">${escapeHtml(score)}/100</div>
      </div>
    </header>

    <section aria-label="Executive Summary">
      <h2 class="section-heading">Executive Summary</h2>
      <div class="summary-grid">
        <div class="summary-card"><div class="label">Total</div><div class="count">${normalized.length}</div></div>
        <div class="summary-card"><div class="label" style="color:#b91c1c;">Critical</div><div class="count" style="color:#b91c1c;">${counts.CRITICAL}</div></div>
        <div class="summary-card"><div class="label" style="color:#b45309;">High</div><div class="count" style="color:#b45309;">${counts.HIGH}</div></div>
        <div class="summary-card"><div class="label" style="color:#1d4ed8;">Medium</div><div class="count" style="color:#1d4ed8;">${counts.MEDIUM}</div></div>
        <div class="summary-card"><div class="label">Low</div><div class="count">${counts.LOW}</div></div>
        <div class="summary-card"><div class="label">Info</div><div class="count">${counts.INFO}</div></div>
      </div>
      <div class="verify-grid">
        <div class="summary-card"><div class="label" style="color:#047857;">Confirmed</div><div class="count" style="color:#047857;">${verCounts.CONFIRMED}</div></div>
        <div class="summary-card"><div class="label" style="color:#1d4ed8;">Likely</div><div class="count" style="color:#1d4ed8;">${verCounts.LIKELY}</div></div>
        <div class="summary-card"><div class="label" style="color:#b45309;">Unverified</div><div class="count" style="color:#b45309;">${verCounts.UNVERIFIED}</div></div>
        <div class="summary-card"><div class="label" style="color:#b91c1c;">Failed</div><div class="count" style="color:#b91c1c;">${verCounts.FAILED}</div></div>
      </div>
    </section>

    <section class="info-box" aria-label="Scope and Limitations">
      <h2 class="section-heading" style="margin-top:0;">Scope, Target &amp; Limitations</h2>
      <p><strong>Target:</strong> ${escapeHtml(input.repositoryName || "Target Repository")} (branch <code>${escapeHtml(input.branchName || "main")}</code>, commit <code>${escapeHtml(shortSha)}</code>, ${escapeHtml(input.filesScanned ?? 1)} file(s) analyzed on ${escapeHtml(dateLabel)}).</p>
      <p><strong>Coverage &amp; Skipped Files:</strong> ${skippedCount > 0 ? `${escapeHtml(skippedCount)} file(s) were skipped due to the 500-file / 512 KB in-memory cap or unreadable/binary content; treat this as a partial scan.` : `0 files skipped (in-memory discovery cap: 500 files / 512 KB per file).`}</p>
      <p><strong>Limitations:</strong> Baseline CVSS 3.1 scores and vectors are deterministic CWE-derived estimates rather than environment-specific exploitability scores. The Express <code>csurf()</code> CSRF heuristic does not detect custom CSRF middleware or <code>SameSite</code> cookie protections. Static analysis does not execute live exploits.</p>
    </section>

    <section class="info-box" aria-label="Scanning Methodology">
      <h2 class="section-heading" style="margin-top:0;">Scanning Methodology</h2>
      <p>Pipeline stages: <strong>Semgrep SAST</strong> (local <code>semgrep.yml</code> + optional registry rules) &rarr; <strong>Evidence Extraction</strong> (exact line-window capture without fabricating missing taint) &rarr; <strong>Verification</strong> (file/line bounds &amp; snippet checks) &rarr; <strong>Root-Cause Deduplication</strong> &rarr; <strong>AI Explanation</strong> &rarr; <strong>Canonical Finding</strong>.</p>
    </section>

    <section>
      <h2 class="section-heading">Verified Findings (${primaryFindings.length})</h2>
      ${primaryHtml}
    </section>

    <section>
      <h2 class="section-heading">Unverified, Failed &amp; Suppressed Summary (${unverifiedOrFailed.length})</h2>
      ${unverifiedHtml}
    </section>
  </main>
</body>
</html>`;
}

export function buildAuditReportMarkdown(input: AuditReportInput): string {
  const normalized = sortAndNormalizeIssues(input.issues);
  const counts = getSeverityCounts(normalized);
  const verCounts = getVerificationCounts(normalized);
  const score = input.securityScore ?? calculateSecurityScore(input.issues);
  const dateLabel = new Date(input.generatedAt || Date.now()).toISOString();

  const primaryFindings = normalized.filter(
    (item) => item.verificationStatus === "CONFIRMED" || item.verificationStatus === "LIKELY"
  );
  const unverifiedOrFailed = normalized.filter(
    (item) => item.verificationStatus === "UNVERIFIED" || item.verificationStatus === "FAILED"
  );
  const skippedCount = input.skippedFilesCount ?? input.skippedFiles?.length ?? 0;

  const lines: string[] = [
    `# ProofSec XAI Security Audit Report`,
    ``,
    `## Executive Summary`,
    `- **ProofSec Risk Health Score:** ${score}/100`,
    `- **Total Findings:** ${normalized.length}`,
    ``,
    `| Critical | High | Medium | Low | Info |`,
    `| :---: | :---: | :---: | :---: | :---: |`,
    `| ${counts.CRITICAL} | ${counts.HIGH} | ${counts.MEDIUM} | ${counts.LOW} | ${counts.INFO} |`,
    ``,
    `| Confirmed | Likely | Unverified | Failed |`,
    `| :---: | :---: | :---: | :---: |`,
    `| ${verCounts.CONFIRMED} | ${verCounts.LIKELY} | ${verCounts.UNVERIFIED} | ${verCounts.FAILED} |`,
    ``,
    `## Scope, Target & Limitations`,
    `- **Repository:** ${input.repositoryName || "Target Repository"}`,
    `- **Branch:** ${input.branchName || "main"}`,
    `- **Commit:** ${(input.commitSha || "local").slice(0, 12)}`,
    `- **Files Scanned:** ${input.filesScanned ?? 1}`,
    `- **Skipped Files:** ${skippedCount} (discovery cap: 500 files / 512 KB per file${skippedCount > 0 ? " — partial scan" : ""})`,
    `- **Generated:** ${dateLabel}`,
    `- **Limitations:** Baseline CVSS 3.1 vectors are deterministic CWE-derived estimates. The Express \`csurf()\` heuristic does not detect custom CSRF middleware or \`SameSite\` cookie protections. Static analysis does not execute live exploits.`,
    ``,
    `## Scanning Methodology`,
    `Semgrep SAST -> Evidence Extraction -> Verification -> Root-Cause Deduplication -> AI Explanation -> Canonical Finding.`,
    ``,
    `## Verified Findings (${primaryFindings.length})`,
    ``,
  ];

  const appendFindings = (items: typeof normalized) => {
    items.forEach((item, idx) => {
      const locList = item.affectedLocations.map((l) => `\`${item.file}:L${l.line}\``).join(", ");
      lines.push(`### ${idx + 1}. [${item.severity}] ${item.shortTitle}`);
      lines.push(`- **Verification Status:** ${item.verificationStatus} (Evidence: ${item.evidenceStrength}, Confidence: ${item.confidence})`);
      lines.push(`- **CVSS 3.1 (CWE Baseline Estimate):** ${item.cvss.score.toFixed(1)} (\`${item.cvss.vector}\`)`);
      lines.push(`- **CWE / References:** ${item.cwe}${item.cweUrl ? ` ([MITRE](${item.cweUrl}))` : ""} | [OWASP Top 10](${item.owaspUrl})`);
      lines.push(`- **Affected Locations (${item.affectedLocations.length}):** ${locList}`);
      lines.push(`- **Source-to-Sink / Data Flow:** ${item.dataFlowStatus === "ESTABLISHED" ? item.dataFlow.map((d: any) => `${d.type} ${d.variable} (L${d.line})`).join(" -> ") : "Data flow not established by static engine"}`);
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
  };

  if (primaryFindings.length === 0) {
    lines.push(`No confirmed or likely static findings in this scan.\n`);
  } else {
    appendFindings(primaryFindings);
  }

  lines.push(`## Unverified, Failed & Suppressed Summary (${unverifiedOrFailed.length})\n`);
  if (unverifiedOrFailed.length === 0) {
    lines.push(`No unverified, failed, or suppressed detections recorded.\n`);
  } else {
    appendFindings(unverifiedOrFailed);
  }

  return lines.join("\n");
}

export function buildAuditReportJson(input: AuditReportInput): string {
  const normalized = sortAndNormalizeIssues(input.issues);
  const counts = getSeverityCounts(normalized);
  const verCounts = getVerificationCounts(normalized);
  const score = input.securityScore ?? calculateSecurityScore(input.issues);

  return JSON.stringify(
    {
      report: "ProofSec XAI Security Audit Report",
      generatedAt: new Date(input.generatedAt || Date.now()).toISOString(),
      repository: input.repositoryName || "Target Repository",
      branch: input.branchName || "main",
      commitSha: input.commitSha || "local",
      filesScanned: input.filesScanned ?? 1,
      riskHealthScore: score,
      securityScore: score,
      summary: {
        total: normalized.length,
        bySeverity: counts,
        byVerificationStatus: verCounts,
      },
      findings: normalized,
    },
    null,
    2
  );
}
