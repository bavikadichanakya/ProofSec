import test from "node:test";
import assert from "node:assert/strict";
import { calculateSecurityScore, normalizeCweId } from "../../src/lib/security/scoring/securityScore";

test("normalizeCweId extracts canonical CWE IDs from Semgrep string and array metadata", () => {
  assert.equal(normalizeCweId("CWE-353: Missing Support for Integrity Check"), "CWE-353");
  assert.equal(normalizeCweId(["CWE-829: Inclusion of Functionality from Untrusted Control Sphere"]), "CWE-829");
  assert.equal(normalizeCweId("cwe-79"), "CWE-79");
});

test("normalizeCweId returns null instead of defaulting to CWE-89 when absent", () => {
  assert.equal(normalizeCweId(undefined), null);
  assert.equal(normalizeCweId(""), null);
  assert.equal(normalizeCweId("N/A"), null);
  assert.equal(normalizeCweId("Unknown"), null);
});

test("calculateSecurityScore returns 100 when there are no findings", () => {
  assert.equal(calculateSecurityScore([]), 100);
});

test("calculateSecurityScore caps duplicate-rule penalties for 34 Medium hygiene findings", () => {
  const repeatedSriFindings = Array.from({ length: 34 }, () => ({
    ruleId: "html.security.audit.missing-integrity",
    severity: "MEDIUM",
  }));
  // 1 unique Medium rule: min(8, 4 + 33 * 0.5) = 8 => 100 - 8 = 92
  assert.equal(calculateSecurityScore(repeatedSriFindings), 92);
});

test("calculateSecurityScore penalizes distinct Critical findings more heavily than Medium hygiene warnings", () => {
  const criticalFindings = [
    { ruleId: "sqli-1", severity: "CRITICAL" },
    { ruleId: "rce-2", severity: "CRITICAL" },
    { ruleId: "auth-3", severity: "CRITICAL" },
  ];
  // 3 * 20 = 60 => 100 - 60 = 40
  assert.equal(calculateSecurityScore(criticalFindings), 40);
});
