import { normalizeCweId } from "./securityScore";

export type CvssSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "NONE";

export interface CvssResult {
  version: "3.1";
  vector: string;
  score: number;
  severity: CvssSeverity;
  isBaselineEstimate: true;
}

const AV_WEIGHTS: Record<string, number> = { N: 0.85, A: 0.62, L: 0.55, P: 0.2 };
const AC_WEIGHTS: Record<string, number> = { L: 0.77, H: 0.44 };
const PR_WEIGHTS_U: Record<string, number> = { N: 0.85, L: 0.62, H: 0.27 };
const PR_WEIGHTS_C: Record<string, number> = { N: 0.85, L: 0.68, H: 0.5 };
const UI_WEIGHTS: Record<string, number> = { N: 0.85, R: 0.62 };
const CIA_WEIGHTS: Record<string, number> = { N: 0, L: 0.22, H: 0.56 };

function roundUp1(val: number): number {
  const intVal = Math.round(val * 100000);
  if (intVal % 10000 === 0) return intVal / 100000;
  return (Math.floor(intVal / 10000) + 1) / 10;
}

export function severityFromCvssScore(score: number): CvssSeverity {
  if (score >= 9.0) return "CRITICAL";
  if (score >= 7.0) return "HIGH";
  if (score >= 4.0) return "MEDIUM";
  if (score > 0) return "LOW";
  return "NONE";
}

/**
 * Computes the official FIRST.org CVSS v3.1 Base Score from a vector string
 * such as "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H" or "AV:N/AC:L/...".
 */
export function calculateCvss31BaseScore(vectorInput: string): number {
  const cleaned = vectorInput.replace(/^CVSS:3\.1\//i, "").trim();
  const parts = Object.fromEntries(
    cleaned.split("/").map((seg) => {
      const [k, v] = seg.split(":");
      return [k?.toUpperCase(), v?.toUpperCase()];
    })
  );

  const av = AV_WEIGHTS[parts.AV] ?? AV_WEIGHTS.N;
  const ac = AC_WEIGHTS[parts.AC] ?? AC_WEIGHTS.L;
  const scopeChanged = parts.S === "C";
  const prMap = scopeChanged ? PR_WEIGHTS_C : PR_WEIGHTS_U;
  const pr = prMap[parts.PR] ?? prMap.N;
  const ui = UI_WEIGHTS[parts.UI] ?? UI_WEIGHTS.N;
  const c = CIA_WEIGHTS[parts.C] ?? 0;
  const i = CIA_WEIGHTS[parts.I] ?? 0;
  const a = CIA_WEIGHTS[parts.A] ?? 0;

  const iscBase = 1 - (1 - c) * (1 - i) * (1 - a);
  const impact = scopeChanged
    ? 7.52 * (iscBase - 0.029) - 3.25 * Math.pow(iscBase - 0.02, 15)
    : 6.42 * iscBase;

  if (impact <= 0) return 0;

  const exploitability = 8.22 * av * ac * pr * ui;
  const rawScore = scopeChanged
    ? Math.min(1.08 * (impact + exploitability), 10)
    : Math.min(impact + exploitability, 10);

  return roundUp1(rawScore);
}

const CWE_BASELINE_VECTORS: Record<string, string> = {
  "CWE-78": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",  // OS Command Injection (9.8)
  "CWE-89": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",  // SQL Injection (9.8)
  "CWE-94": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",  // Code Injection (9.8)
  "CWE-95": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",  // Eval Injection (9.8)
  "CWE-502": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H", // Insecure Deserialization (9.8)
  "CWE-943": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H", // NoSQL Injection (9.8)
  "CWE-798": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N", // Hardcoded Credentials (9.1)
  "CWE-347": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N", // JWT none / signature bypass (9.1)
  "CWE-918": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:L/A:N", // SSRF (9.3)
  "CWE-611": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:L", // XXE (8.2)
  "CWE-22": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N",  // Path Traversal (7.5)
  "CWE-79": "CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N",  // XSS (6.1)
  "CWE-601": "CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N", // Open Redirect (6.1)
  "CWE-352": "CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:N/I:H/A:N", // CSRF (6.5)
  "CWE-1321": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:L/I:L/A:L", // Prototype Pollution (5.6)
  "CWE-434": "CVSS:3.1/AV:N/AC:H/PR:L/UI:N/S:U/C:L/I:H/A:N", // File Upload Config (5.9)
  "CWE-328": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:N/A:N", // Weak Hash MD5 (5.9)
  "CWE-353": "CVSS:3.1/AV:N/AC:H/PR:N/UI:R/S:U/C:N/I:H/A:N", // Missing SRI (5.3)
  "CWE-829": "CVSS:3.1/AV:N/AC:H/PR:N/UI:R/S:U/C:N/I:H/A:N", // Untrusted CDN script (5.3)
  "CWE-200": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N", // Info Disclosure (5.3)
};

const DEFAULT_BASELINE_VECTOR = "CVSS:3.1/AV:N/AC:H/PR:N/UI:R/S:U/C:L/I:L/A:N"; // 4.2 Medium

/**
 * Deterministic CWE-mapped baseline CVSS 3.1 estimator.
 * Never delegates CVSS calculation to an LLM.
 */
export function getBaselineCvssForCwe(rawCwe: unknown): CvssResult {
  const cwe = normalizeCweId(rawCwe);
  const vector = (cwe && CWE_BASELINE_VECTORS[cwe]) || DEFAULT_BASELINE_VECTOR;
  const score = calculateCvss31BaseScore(vector);
  return {
    version: "3.1",
    vector,
    score,
    severity: severityFromCvssScore(score),
    isBaselineEstimate: true,
  };
}
