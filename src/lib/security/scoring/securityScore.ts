export type ScoreableSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO" | string;

export interface ScoreableFinding {
  ruleId?: string | null;
  title?: string | null;
  severity?: ScoreableSeverity | null;
  metadata?: {
    ruleId?: string | null;
    title?: string | null;
    severity?: ScoreableSeverity | null;
  } | null;
  finding?: {
    title?: string | null;
    severity?: ScoreableSeverity | null;
  } | null;
  deterministic?: {
    ruleMatch?: string | null;
    [key: string]: unknown;
  } | null;
}

interface SeverityWeightConfig {
  base: number;
  repeat: number;
  cap: number;
}

const SEVERITY_WEIGHTS: Record<string, SeverityWeightConfig> = {
  CRITICAL: { base: 20, repeat: 4, cap: 36 },
  HIGH: { base: 10, repeat: 2, cap: 18 },
  MEDIUM: { base: 4, repeat: 0.5, cap: 8 },
  LOW: { base: 1.5, repeat: 0.25, cap: 3 },
  INFO: { base: 1, repeat: 0.15, cap: 2 },
};

const SEVERITY_RANK: Record<string, number> = {
  CRITICAL: 5,
  HIGH: 4,
  MEDIUM: 3,
  LOW: 2,
  INFO: 1,
};

/**
 * Normalizes a raw CWE string or array (e.g. "CWE-353: Missing Support...")
 * into a canonical "CWE-353" identifier, or null when absent/unclassified.
 */
export function normalizeCweId(rawCwe: unknown): string | null {
  const candidate = Array.isArray(rawCwe)
    ? rawCwe.find((entry) => typeof entry === "string" && entry.trim().length > 0)
    : rawCwe;

  if (typeof candidate !== "string") return null;
  const match = candidate.match(/CWE-\d+/i);
  return match ? match[0].toUpperCase() : null;
}

/**
 * Computes the 0-100 ProofSec Risk Health Score with per-rule duplicate capping
 * (distinct from CVSS) so repeated hygiene warnings (e.g. missing SRI tags)
 * do not collapse the score like distinct Critical/High vulnerabilities.
 */
export function calculateSecurityScore(findings: ScoreableFinding[]): number {
  if (!Array.isArray(findings) || findings.length === 0) {
    return 100;
  }

  const ruleGroups = new Map<string, { severity: string; count: number }>();

  for (const item of findings) {
    const rawSeverity = (
      item.metadata?.severity ||
      item.finding?.severity ||
      item.severity ||
      "MEDIUM"
    )
      .toString()
      .toUpperCase();

    const severity = SEVERITY_WEIGHTS[rawSeverity] ? rawSeverity : "MEDIUM";
    const rawRule =
      item.deterministic?.ruleMatch ||
      item.metadata?.ruleId ||
      item.ruleId ||
      item.metadata?.title ||
      item.finding?.title ||
      item.title ||
      "unknown-rule";

    const ruleKey = rawRule.toString().trim().toLowerCase();
    const existing = ruleGroups.get(ruleKey);

    if (!existing) {
      ruleGroups.set(ruleKey, { severity, count: 1 });
    } else {
      existing.count += 1;
      if ((SEVERITY_RANK[severity] || 0) > (SEVERITY_RANK[existing.severity] || 0)) {
        existing.severity = severity;
      }
    }
  }

  let totalPenalty = 0;
  for (const { severity, count } of ruleGroups.values()) {
    const weights = SEVERITY_WEIGHTS[severity] || SEVERITY_WEIGHTS.MEDIUM;
    const rulePenalty = Math.min(
      weights.cap,
      weights.base + Math.max(0, count - 1) * weights.repeat
    );
    totalPenalty += rulePenalty;
  }

  return Math.round(Math.max(5, Math.min(100, 100 - totalPenalty)));
}
