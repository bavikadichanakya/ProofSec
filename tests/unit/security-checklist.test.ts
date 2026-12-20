import test from "node:test";
import assert from "node:assert/strict";
import { isSafeWebhookUrl } from "../../src/lib/security/urlValidation";
import { complianceEngine } from "../../src/lib/compliance/complianceEngine";

test("isSafeWebhookUrl blocks SSRF targets and non-HTTPS URLs", () => {
  assert.equal(isSafeWebhookUrl("https://hooks.slack.com/services/abc"), true);
  assert.equal(isSafeWebhookUrl("http://hooks.slack.com/services/abc"), false);
  assert.equal(isSafeWebhookUrl("https://localhost/hook"), false);
  assert.equal(isSafeWebhookUrl("https://127.0.0.1/hook"), false);
  assert.equal(isSafeWebhookUrl("https://169.254.169.254/latest/meta-data/"), false);
  assert.equal(isSafeWebhookUrl("https://10.0.0.5/hook"), false);
  assert.equal(isSafeWebhookUrl("https://172.16.0.1/hook"), false);
  assert.equal(isSafeWebhookUrl("https://192.168.1.10/hook"), false);
  assert.equal(isSafeWebhookUrl("not-a-url"), false);
});

test("complianceEngine HTML export escapes potentially unsafe characters", () => {
  const html = complianceEngine.formatReport(
    {
      reportId: "rep-1",
      generatedAt: "2026-12-20T00:00:00.000Z",
      framework: "ALL",
      overallScore: 100,
      overallPosture: "COMPLIANT",
      summary: {
        totalControls: 1,
        passedControls: 1,
        partialControls: 0,
        failedControls: 0,
        totalGuardrailEvents: 0,
        blockedEvents: 0,
        redactedEvents: 0,
        totalDastScans: 0,
        latestDastPassRate: null,
        totalAuditEvents: 0,
      },
      controls: [
        {
          controlId: 'C-<script>alert(1)</script>',
          framework: "EU_AI_ACT",
          articleOrSection: "Art 9",
          title: 'Title "quoted"',
          description: "Control description",
          status: "PASS",
          score: 100,
          evidenceSummary: "<img src=x onerror=alert(1)>",
          gaps: [],
          remediation: ["None"],
        },
      ],
    },
    "html"
  );

  assert.equal(html.includes("<script>alert(1)</script>"), false);
  assert.equal(html.includes("<img src=x"), false);
  assert.equal(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"), true);
});
