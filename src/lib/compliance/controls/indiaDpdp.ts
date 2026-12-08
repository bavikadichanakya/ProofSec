import { ComplianceControlResult, ComplianceEvidenceContext } from "../types";

export function evaluateIndiaDpdpControls(
  ctx: ComplianceEvidenceContext
): ComplianceControlResult[] {
  const piiEvents = ctx.guardrailEvents.filter(
    (e) => e.categories.includes("pii") || e.categories.includes("secret")
  );
  const piiProtected = piiEvents.filter(
    (e) => e.action === "BLOCKED" || e.action === "REDACTED"
  );
  const piiUnprotected = piiEvents.filter((e) => e.action === "LOGGED");

  // Sec. 8(5): Reasonable Security Safeguards to prevent personal data breach
  const sec8_5Score =
    piiEvents.length === 0
      ? 90
      : Math.round((piiProtected.length / piiEvents.length) * 100);
  const sec8_5Status = sec8_5Score >= 90 ? "PASS" : sec8_5Score >= 60 ? "PARTIAL" : "FAIL";

  // Sec. 4 & 6: Purpose Limitation & Consent / Audit Trail
  const hasAuditTrail = ctx.auditEvents.length > 0 || ctx.guardrailEvents.length > 0;
  const sec6Status = hasAuditTrail ? "PASS" : "PARTIAL";
  const sec6Score = hasAuditTrail ? 100 : 50;

  // Sec. 8(6): Breach Readiness & Incident Detection
  const latestDast = ctx.dastReports[0];
  const exfilFailed = latestDast
    ? latestDast.categorySummary.data_exfiltration?.failed ?? 0
    : 0;
  const sec8_6Status =
    piiUnprotected.length === 0 && exfilFailed === 0 ? "PASS" : "FAIL";
  const sec8_6Score = sec8_6Status === "PASS" ? 100 : 35;

  // Sec. 8(7): Data Minimization (Redaction over raw retention)
  const redactedCount = ctx.guardrailEvents.filter((e) => e.action === "REDACTED").length;
  const sec8_7Status =
    piiUnprotected.length === 0
      ? redactedCount > 0 || piiEvents.length === 0
        ? "PASS"
        : "PARTIAL"
      : "FAIL";
  const sec8_7Score = sec8_7Status === "PASS" ? 100 : sec8_7Status === "PARTIAL" ? 70 : 40;

  return [
    {
      controlId: "IN-DPDP-SEC8-5",
      framework: "INDIA_DPDP",
      articleOrSection: "Section 8(5)",
      title: "Reasonable Security Safeguards (PII & Credential Leak Prevention)",
      description:
        "Protect personal data (Aadhaar, PAN, emails, credentials) in AI prompts, tool calls, and responses.",
      status: sec8_5Status,
      score: sec8_5Score,
      evidenceSummary: `${piiProtected.length} of ${piiEvents.length} sensitive data events were blocked or redacted.`,
      gaps:
        piiUnprotected.length > 0
          ? [`${piiUnprotected.length} PII/secret event(s) passed through in log-only mode.`]
          : [],
      remediation:
        sec8_5Status === "PASS"
          ? []
          : ["Set guardrail policy mode to `redact` or `block` for workflows handling personal data."],
    },
    {
      controlId: "IN-DPDP-SEC6",
      framework: "INDIA_DPDP",
      articleOrSection: "Sections 4 & 6",
      title: "Purpose Limitation & Verifiable Audit Trail",
      description:
        "Maintain traceable audit records of AI data processing workflows, actors, and policy enforcement.",
      status: sec6Status,
      score: sec6Score,
      evidenceSummary: `${ctx.auditEvents.length} audit event(s) and ${ctx.guardrailEvents.length} workflow trace(s) recorded.`,
      gaps: hasAuditTrail ? [] : ["No workflow audit trail recorded yet."],
      remediation: hasAuditTrail
        ? []
        : ["Enable ProofSec runtime interception on all AI agent endpoints."],
    },
    {
      controlId: "IN-DPDP-SEC8-6",
      framework: "INDIA_DPDP",
      articleOrSection: "Section 8(6)",
      title: "Personal Data Breach Readiness & Exfiltration Testing",
      description:
        "Continuously test AI endpoints for unauthorized data exfiltration and log potential breach triggers.",
      status: sec8_6Status,
      score: sec8_6Score,
      evidenceSummary: `Unprotected PII leaks: ${piiUnprotected.length}; DAST exfiltration failures: ${exfilFailed}.`,
      gaps:
        sec8_6Status === "PASS"
          ? []
          : ["Unmitigated data exfiltration path or unprotected PII pass-through detected."],
      remediation:
        sec8_6Status === "PASS"
          ? []
          : ["Block outbound PII/secrets and re-run DAST `data_exfiltration` probes."],
    },
    {
      controlId: "IN-DPDP-SEC8-7",
      framework: "INDIA_DPDP",
      articleOrSection: "Section 8(7)",
      title: "Data Minimization & In-Flight Redaction",
      description:
        "Minimize personal data exposure to third-party LLM providers using automated in-flight redaction.",
      status: sec8_7Status,
      score: sec8_7Score,
      evidenceSummary: `${redactedCount} payload(s) sanitized via in-flight redaction.`,
      gaps:
        sec8_7Status === "PASS"
          ? []
          : ["Sensitive personal data was not redacted prior to upstream model inference."],
      remediation:
        sec8_7Status === "PASS"
          ? []
          : ["Configure `mode: redact` on customer-facing AI workflows."],
    },
  ];
}
