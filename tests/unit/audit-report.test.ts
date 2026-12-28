import test from "node:test";
import assert from "node:assert/strict";
import { buildAuditReportHtml } from "../../src/lib/security/reporting/auditReport";

test("buildAuditReportHtml escapes <script> tags and includes every finding without truncation", () => {
  const issues = Array.from({ length: 12 }, (_, idx) => ({
    id: `occ-${idx + 1}`,
    metadata: {
      title: `Finding ${idx + 1} <script>alert("xss-${idx + 1}")</script>`,
      severity: idx === 0 ? "CRITICAL" : "MEDIUM",
      cwe: idx === 0 ? "CWE-79" : "CWE-353",
    },
    deterministic: {
      file: `src/page-${idx + 1}.html`,
      lineNumber: idx + 10,
    },
    aiAnalysis: {
      semanticExplanation: `Unsafe tag <script>evil(${idx + 1})</script> detected.`,
      remediation: {
        currentCode: `<script src="https://cdn.example.com/${idx + 1}.js"></script>`,
        secureReplacement: `<script src="https://cdn.example.com/${idx + 1}.js" integrity="sha384-..."></script>`,
        rationale: "Add SRI integrity attribute.",
      },
    },
  }));

  const html = buildAuditReportHtml({
    repositoryName: "demo/<script>repo</script>",
    branchName: "main",
    commitSha: "abc123456789",
    filesScanned: 12,
    securityScore: 76,
    issues,
  });

  // Raw <script> tags must never appear unescaped in the output HTML
  assert.equal(html.includes("<script>"), false);
  assert.equal(html.includes("&lt;script&gt;"), true);

  // Every finding (all 12) must be present in the report
  for (let i = 1; i <= 12; i++) {
    assert.equal(html.includes(`src/page-${i}.html:L${i + 9}`), true);
  }
  assert.equal(html.includes("Verified Findings (12)"), true);
  assert.equal(html.includes("76/100"), true);
});
