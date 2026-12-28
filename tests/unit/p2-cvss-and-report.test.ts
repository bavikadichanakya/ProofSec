import test from "node:test";
import assert from "node:assert/strict";
import { calculateCvss31BaseScore, getBaselineCvssForCwe } from "../../src/lib/security/scoring/cvss";
import { buildAuditReportHtml, buildAuditReportMarkdown } from "../../src/lib/security/reporting/auditReport";

test("calculateCvss31BaseScore computes exact FIRST.org CVSS v3.1 base scores", () => {
  // Network / Low / None / None / Unchanged / High C/I/A = 9.8
  assert.equal(calculateCvss31BaseScore("CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H"), 9.8);
  // XSS reflected (Scope Changed) = 6.1
  assert.equal(calculateCvss31BaseScore("CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N"), 6.1);
  // Path Traversal (C:H only) = 7.5
  assert.equal(calculateCvss31BaseScore("CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N"), 7.5);
});

test("getBaselineCvssForCwe returns consistent vector, score, and isBaselineEstimate=true", () => {
  const sqli = getBaselineCvssForCwe("CWE-89: SQL Injection");
  assert.equal(sqli.version, "3.1");
  assert.equal(sqli.score, 9.8);
  assert.equal(sqli.severity, "CRITICAL");
  assert.equal(sqli.isBaselineEstimate, true);
  assert.equal(sqli.vector, "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H");

  const unknown = getBaselineCvssForCwe(null);
  assert.equal(unknown.version, "3.1");
  assert.equal(unknown.isBaselineEstimate, true);
  assert.equal(unknown.score, 4.2);
});

test("audit report HTML and Markdown include Executive Summary, Scope, Methodology, CVSS, merged locations, data-flow state, and Unverified/Failed summary", () => {
  const issues = [
    {
      id: "eval-merged",
      metadata: {
        title: "Dangerous execution of untrusted string via eval().",
        severity: "CRITICAL",
        cwe: "CWE-95",
        confidence: "Medium",
      },
      evidence: {
        status: "LIKELY",
        strength: "MEDIUM",
        unsafeCode: "const preTax = eval(req.body.preTax);",
      },
      deterministic: {
        file: "app/routes/contributions.js",
        lineNumber: 32,
        affectedLocations: [
          { line: 32, snippet: "eval(req.body.preTax)" },
          { line: 33, snippet: "eval(req.body.afterTax)" },
          { line: 34, snippet: "eval(req.body.roth)" },
        ],
        dataFlow: [],
      },
      aiAnalysis: {
        semanticExplanation: "eval() executes untrusted input.",
        engineeringRootCause: "Dynamic code evaluation.",
        remediation: { secureReplacement: "parseFloat(req.body.preTax)" },
      },
    },
    {
      id: "ai-unverified",
      metadata: {
        title: "Unverified AI hypothesis",
        severity: "LOW",
        cwe: "CWE-200",
        confidence: "Low",
      },
      evidence: {
        status: "UNVERIFIED",
        strength: "LOW",
      },
      deterministic: {
        file: "app/routes/index.js",
        lineNumber: 12,
        dataFlow: [],
      },
    },
  ];

  const html = buildAuditReportHtml({
    repositoryName: "OWASP/NodeGoat",
    branchName: "master",
    commitSha: "c5cb68a12345",
    filesScanned: 42,
    securityScore: 76,
    issues,
  });

  assert.equal(html.includes("ProofSec Risk Health Score"), true);
  assert.equal(html.includes("Executive Summary"), true);
  assert.equal(html.includes("Scope, Target &amp; Limitations"), true);
  assert.equal(html.includes("Scanning Methodology"), true);
  assert.equal(html.includes("CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H"), true);
  assert.equal(html.includes("app/routes/contributions.js:L32, app/routes/contributions.js:L33, app/routes/contributions.js:L34"), true);
  assert.equal(html.includes("Data flow not established by static engine."), true);
  assert.equal(html.includes("Unverified, Failed &amp; Suppressed Summary (1)"), true);

  const md = buildAuditReportMarkdown({
    repositoryName: "OWASP/NodeGoat",
    branchName: "master",
    commitSha: "c5cb68a12345",
    filesScanned: 42,
    securityScore: 76,
    issues,
  });

  assert.equal(md.includes("## Executive Summary"), true);
  assert.equal(md.includes("## Scope, Target & Limitations"), true);
  assert.equal(md.includes("## Scanning Methodology"), true);
  assert.equal(md.includes("Data flow not established by static engine"), true);
  assert.equal(md.includes("## Unverified, Failed & Suppressed Summary (1)"), true);
});
