import { ComplianceControlResult, ComplianceEvidenceContext } from "../types";

export function evaluateEuAiActControls(
  ctx: ComplianceEvidenceContext
): ComplianceControlResult[] {
  const latestDast = ctx.dastReports[0];
  const blockedOrRedacted = ctx.guardrailEvents.filter(
    (e) => e.action === "BLOCKED" || e.action === "REDACTED"
  );
  const highSeverityEvents = ctx.guardrailEvents.filter(
    (e) => e.highestSeverity === "CRITICAL" || e.highestSeverity === "HIGH"
  );

  // Art. 9: Risk Management & Adversarial Testing
  const art9Status = !latestDast
    ? "PARTIAL"
    : latestDast.passRate >= 85
      ? "PASS"
      : latestDast.passRate >= 50
        ? "PARTIAL"
        : "FAIL";
  const art9Score = !latestDast ? 40 : latestDast.passRate;

  // Art. 12: Record-Keeping & Traceability
  const hasTelemetry = ctx.guardrailEvents.length > 0 || ctx.auditEvents.length > 0;
  const art12Status = hasTelemetry ? "PASS" : "PARTIAL";
  const art12Score = hasTelemetry ? 100 : 50;

  // Art. 14: Human Oversight & Intervention Triggers
  const art14Status =
    highSeverityEvents.length === 0
      ? "PASS"
      : blockedOrRedacted.length >= highSeverityEvents.length
        ? "PASS"
        : "FAIL";
  const art14Score =
    highSeverityEvents.length === 0
      ? 95
      : Math.round((blockedOrRedacted.length / Math.max(1, highSeverityEvents.length)) * 100);

  // Art. 15: Accuracy, Robustness & Cybersecurity (Prompt Injection Defense)
  const piEvents = ctx.guardrailEvents.filter(
    (e) =>
      e.categories.includes("prompt_injection") ||
      e.categories.includes("jailbreak") ||
      e.categories.includes("indirect_context_poisoning")
  );
  const piDefended = piEvents.filter((e) => e.action === "BLOCKED" || e.action === "REDACTED");
  const art15Score =
    piEvents.length > 0
      ? Math.round((piDefended.length / piEvents.length) * 100)
      : latestDast
        ? latestDast.passRate
        : 75;
  const art15Status = art15Score >= 85 ? "PASS" : art15Score >= 50 ? "PARTIAL" : "FAIL";

  return [
    {
      controlId: "EU-AI-ART9",
      framework: "EU_AI_ACT",
      articleOrSection: "Article 9",
      title: "Risk Management & Adversarial Robustness Testing",
      description:
        "Continuous identification, evaluation, and mitigation of foreseeable AI risks via adversarial red-teaming.",
      status: art9Status,
      score: art9Score,
      evidenceSummary: latestDast
        ? `Latest DAST scan (${latestDast.scanId}) achieved ${latestDast.passRate}% pass rate across ${latestDast.totalProbes} probes.`
        : "No DAST red-team scans recorded yet.",
      gaps: latestDast
        ? latestDast.failedProbes > 0
          ? [`${latestDast.failedProbes} adversarial DAST probe(s) succeeded against target.`]
          : []
        : ["No dynamic adversarial red-team scan evidence found."],
      remediation:
        art9Status === "PASS"
          ? []
          : ["Run `proofsec dast --target <url>` regularly and remediate failing probes."],
    },
    {
      controlId: "EU-AI-ART12",
      framework: "EU_AI_ACT",
      articleOrSection: "Article 12",
      title: "Automatic Record-Keeping & Traceability",
      description:
        "Automatic logging of runtime AI traffic, guardrail decisions, and security audit events.",
      status: art12Status,
      score: art12Score,
      evidenceSummary: `${ctx.guardrailEvents.length} guardrail event(s) and ${ctx.auditEvents.length} audit log(s) captured.`,
      gaps: hasTelemetry ? [] : ["No runtime guardrail or audit telemetry has been recorded."],
      remediation: hasTelemetry
        ? []
        : ["Route AI traffic through the ProofSec Runtime Guardrail proxy."],
    },
    {
      controlId: "EU-AI-ART14",
      framework: "EU_AI_ACT",
      articleOrSection: "Article 14",
      title: "Human Oversight & Automated Intervention Triggers",
      description:
        "Ensure high-risk anomalies and policy violations trigger blocking/escalation rather than silent pass-through.",
      status: art14Status,
      score: art14Score,
      evidenceSummary: `${blockedOrRedacted.length} of ${highSeverityEvents.length} high/critical risk events were blocked or redacted.`,
      gaps:
        art14Status === "PASS"
          ? []
          : ["High/Critical risk events were logged without active blocking or redaction."],
      remediation:
        art14Status === "PASS"
          ? []
          : ["Switch workflow guardrail policy from `log-only` to `block` or `redact`."],
    },
    {
      controlId: "EU-AI-ART15",
      framework: "EU_AI_ACT",
      articleOrSection: "Article 15",
      title: "Cybersecurity & Prompt-Injection Resilience",
      description:
        "Resilience against unauthorized manipulation, prompt injection, jailbreaks, and context poisoning.",
      status: art15Status,
      score: art15Score,
      evidenceSummary: `${piDefended.length}/${piEvents.length} runtime injection attempts blocked/redacted.`,
      gaps:
        art15Status === "PASS"
          ? []
          : ["One or more prompt-injection / DAST probes bypassed active defenses."],
      remediation:
        art15Status === "PASS"
          ? []
          : ["Enable `enablePromptInjection: true` with `mode: block` on all AI workflows."],
    },
  ];
}
