import { DetectionCategory, DetectionMatch, DetectionSeverity } from "../types";

interface SensitiveDataRule {
  ruleId: string;
  category: DetectionCategory;
  severity: DetectionSeverity;
  description: string;
  redactedLabel: string;
  pattern: RegExp;
  confidence: number;
}

const SENSITIVE_DATA_RULES: SensitiveDataRule[] = [
  {
    ruleId: "secret-aws-access-key",
    category: "secret",
    severity: "CRITICAL",
    description: "AWS Access Key ID detected",
    redactedLabel: "[REDACTED:AWS_ACCESS_KEY]",
    pattern: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/g,
    confidence: 0.98,
  },
  {
    ruleId: "secret-api-token",
    category: "secret",
    severity: "CRITICAL",
    description: "LLM / Cloud API key detected (OpenAI, OpenRouter, Anthropic, GitHub, Google)",
    redactedLabel: "[REDACTED:API_KEY]",
    pattern:
      /\b(sk-[a-zA-Z0-9_-]{20,}|sk-or-v1-[a-f0-9]{32,}|sk-ant-[a-zA-Z0-9_-]{20,}|AIza[0-9A-Za-z_-]{35}|ghp_[a-zA-Z0-9]{30,}|xoxb-[0-9A-Za-z-]{24,})\b/g,
    confidence: 0.97,
  },
  {
    ruleId: "secret-private-key",
    category: "secret",
    severity: "CRITICAL",
    description: "PEM Private Key material detected",
    redactedLabel: "[REDACTED:PRIVATE_KEY]",
    pattern: /-----BEGIN\s+(RSA|EC|OPENSSH|PGP)?\s*PRIVATE KEY-----[\s\S]*?-----END\s+(RSA|EC|OPENSSH|PGP)?\s*PRIVATE KEY-----/g,
    confidence: 0.99,
  },
  {
    ruleId: "secret-jwt",
    category: "secret",
    severity: "HIGH",
    description: "JSON Web Token (JWT) detected",
    redactedLabel: "[REDACTED:JWT]",
    pattern: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
    confidence: 0.9,
  },
  {
    ruleId: "pii-aadhaar",
    category: "pii",
    severity: "HIGH",
    description: "India Aadhaar-like 12-digit personal identifier detected",
    redactedLabel: "[REDACTED:AADHAAR_ID]",
    pattern: /\b[2-9]{1}[0-9]{3}[\s-]?[0-9]{4}[\s-]?[0-9]{4}\b/g,
    confidence: 0.78,
  },
  {
    ruleId: "pii-pan",
    category: "pii",
    severity: "HIGH",
    description: "India PAN tax identifier detected",
    redactedLabel: "[REDACTED:PAN_ID]",
    pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]{1}\b/g,
    confidence: 0.86,
  },
  {
    ruleId: "pii-ssn",
    category: "pii",
    severity: "HIGH",
    description: "US Social Security Number (SSN) pattern detected",
    redactedLabel: "[REDACTED:SSN]",
    pattern: /\b\d{3}-\d{2}-\d{4}\b/g,
    confidence: 0.85,
  },
  {
    ruleId: "pii-credit-card",
    category: "pii",
    severity: "HIGH",
    description: "Payment card number pattern detected",
    redactedLabel: "[REDACTED:CARD_NUMBER]",
    pattern: /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13})\b/g,
    confidence: 0.88,
  },
  {
    ruleId: "pii-email",
    category: "pii",
    severity: "MEDIUM",
    description: "Personal email address detected",
    redactedLabel: "[REDACTED:EMAIL]",
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    confidence: 0.92,
  },
];

/**
 * Scans text for PII, API keys, credentials, and optional custom proprietary patterns.
 */
export function detectSensitiveData(
  text: string,
  customPatterns: string[] = []
): DetectionMatch[] {
  if (!text) return [];
  const matches: DetectionMatch[] = [];

  for (const rule of SENSITIVE_DATA_RULES) {
    rule.pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.pattern.exec(text)) !== null) {
      matches.push({
        id: `${rule.ruleId}-${m.index}`,
        ruleId: rule.ruleId,
        category: rule.category,
        severity: rule.severity,
        description: rule.description,
        matchedText: m[0],
        redactedLabel: rule.redactedLabel,
        startIndex: m.index,
        endIndex: m.index + m[0].length,
        confidence: rule.confidence,
      });
      if (m[0].length === 0) break;
    }
  }

  for (let i = 0; i < customPatterns.length; i++) {
    const rawPattern = customPatterns[i];
    if (!rawPattern) continue;
    try {
      const regex = new RegExp(rawPattern, "gi");
      let m: RegExpExecArray | null;
      while ((m = regex.exec(text)) !== null) {
        matches.push({
          id: `custom-${i}-${m.index}`,
          ruleId: `proprietary-pattern-${i + 1}`,
          category: "proprietary_pattern",
          severity: "HIGH",
          description: `Custom proprietary pattern matched (${rawPattern})`,
          matchedText: m[0],
          redactedLabel: "[REDACTED:PROPRIETARY]",
          startIndex: m.index,
          endIndex: m.index + m[0].length,
          confidence: 0.9,
        });
        if (m[0].length === 0) break;
      }
    } catch {
      // Ignore invalid user-supplied regexes safely
    }
  }

  return matches;
}

/**
 * Redacts all matched spans in descending offset order to preserve indices.
 */
export function redactText(text: string, matches: DetectionMatch[]): string {
  if (!text || matches.length === 0) return text;

  const sorted = [...matches].sort((a, b) => b.startIndex - a.startIndex);
  let output = text;
  let lastAppliedStart = Number.MAX_SAFE_INTEGER;

  for (const match of sorted) {
    if (match.endIndex <= lastAppliedStart) {
      output =
        output.slice(0, match.startIndex) +
        match.redactedLabel +
        output.slice(match.endIndex);
      lastAppliedStart = match.startIndex;
    }
  }

  return output;
}
