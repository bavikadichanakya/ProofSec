import { AnalysisContext, VerifiedEvidence } from "../../context/AnalysisContext";
import { PipelineStage } from "../interfaces/PipelineStage";
import { normalizeCweId } from "../../scoring/securityScore";
import path from "path";

const SEVERITY_RANK: Record<string, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
  INFO: 0,
};

const CRITICAL_CWES = new Set([
  "CWE-78",  // OS Command Injection
  "CWE-89",  // SQL Injection
  "CWE-94",  // Code Injection
  "CWE-95",  // Eval Injection
  "CWE-502", // Deserialization of Untrusted Data
  "CWE-943", // NoSQL Injection
]);

const HIGH_CWES = new Set([
  "CWE-22",  // Path Traversal
  "CWE-79",  // Cross-site Scripting (XSS)
  "CWE-285", // Improper Authorization
  "CWE-287", // Improper Authentication
  "CWE-347", // Improper Verification of Cryptographic Signature
  "CWE-611", // XXE
  "CWE-798", // Hardcoded Credentials
  "CWE-918", // SSRF
]);

const MEDIUM_CWES = new Set([
  "CWE-200",  // Information Exposure
  "CWE-328",  // Weak Hash
  "CWE-352",  // CSRF
  "CWE-353",  // Missing Support for Integrity Check (SRI)
  "CWE-434",  // Unrestricted Upload
  "CWE-601",  // Open Redirect
  "CWE-829",  // Inclusion of Functionality from Untrusted Control Sphere
  "CWE-1321", // Prototype Pollution
]);

function inferEnclosingBlock(
  evidence: VerifiedEvidence,
  context: AnalysisContext
): string {
  const extraScope =
    evidence.rawResult.extra?.enclosingFunction ||
    evidence.rawResult.extra?.scope ||
    evidence.rawResult.extra?.functionName;
  if (typeof extraScope === "string" && extraScope.trim()) {
    return extraScope.trim();
  }

  const file = evidence.rawResult.file;
  const content =
    context.fileContents[file] ||
    context.fileContents[path.resolve(context.repositoryPath, file)] ||
    context.fileContents[path.basename(file)];

  if (!content || !evidence.rawResult.line || evidence.rawResult.line < 1) {
    return "module";
  }

  const lines = content.split(/\r?\n/);
  const startIdx = Math.min(lines.length - 1, evidence.rawResult.line - 1);
  const fnPatterns = [
    /(?:async\s+)?function\s+([A-Za-z0-9_$]+)/,
    /(?:this|exports|module\.exports)\.([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?(?:\(|function)/,
    /(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z0-9_$]+)\s*=>/,
    /([A-Za-z0-9_$]+)\s*\([^)]*\)\s*\{/,
  ];

  for (let i = startIdx; i >= 0; i--) {
    const lineText = lines[i];
    for (const pattern of fnPatterns) {
      const m = lineText.match(pattern);
      if (m && m[1] && !["if", "for", "while", "switch", "catch"].includes(m[1])) {
        return m[1];
      }
    }
  }
  return "module";
}

export class FindingNormalizationStage implements PipelineStage {
  name = "FindingNormalizationStage";
  isCritical = true;

  async execute(context: AnalysisContext): Promise<void> {
    const grouped = new Map<string, VerifiedEvidence>();

    for (const evidence of context.verifiedEvidence) {
      let cleanPath = evidence.rawResult.file;
      if (cleanPath.startsWith(context.repositoryPath)) {
        cleanPath = path.relative(context.repositoryPath, cleanPath);
      } else if (
        context.files.length <= 1 &&
        context.originalFileName &&
        !context.originalFileName.endsWith(".zip")
      ) {
        cleanPath = context.originalFileName;
      }
      cleanPath = cleanPath.replace(/\\/g, "/");
      evidence.rawResult.file = cleanPath;

      if (evidence.verifiedTrace) {
        evidence.verifiedTrace.forEach((step) => {
          if (step.file && step.file.startsWith(context.repositoryPath)) {
            step.file = path.relative(context.repositoryPath, step.file).replace(/\\/g, "/");
          } else if (
            step.file &&
            context.files.length <= 1 &&
            context.originalFileName &&
            !context.originalFileName.endsWith(".zip")
          ) {
            step.file = context.originalFileName.replace(/\\/g, "/");
          }
        });
      }

      const normalizedCwe = normalizeCweId(evidence.rawResult.cwe);
      evidence.rawResult.severity = this.normalizeSeverity(
        evidence.rawResult.severity || "INFO",
        normalizedCwe || evidence.rawResult.cwe || "",
        evidence.rawResult.ruleId || ""
      );

      const ruleOrCwe = (evidence.rawResult.ruleId || normalizedCwe || "unknown").toLowerCase();
      const enclosingBlock = inferEnclosingBlock(evidence, context);
      const groupKey = `${cleanPath}::${ruleOrCwe}::${enclosingBlock}`;

      const locationEntry = {
        line: evidence.rawResult.line,
        snippet: evidence.verifiedTrace?.[0]?.codeSnippet || evidence.rawResult.snippet || "",
      };

      const existing = grouped.get(groupKey);
      if (!existing) {
        evidence.rawResult.extra = {
          ...(evidence.rawResult.extra || {}),
          enclosingFunction: enclosingBlock,
          affectedLocations: [locationEntry],
        };
        grouped.set(groupKey, evidence);
      } else {
        const prevLocations: Array<{ line: number; snippet?: string }> = Array.isArray(
          existing.rawResult.extra?.affectedLocations
        )
          ? existing.rawResult.extra.affectedLocations
          : [{ line: existing.rawResult.line, snippet: existing.verifiedTrace?.[0]?.codeSnippet }];

        if (!prevLocations.some((loc) => loc.line === locationEntry.line)) {
          prevLocations.push(locationEntry);
          prevLocations.sort((a, b) => a.line - b.line);
        }

        const existingRank = SEVERITY_RANK[existing.rawResult.severity] || 0;
        const newRank = SEVERITY_RANK[evidence.rawResult.severity] || 0;
        if (newRank > existingRank) {
          existing.rawResult.severity = evidence.rawResult.severity;
        }
        if (evidence.rawResult.line > 0 && (existing.rawResult.line <= 0 || evidence.rawResult.line < existing.rawResult.line)) {
          existing.rawResult.line = evidence.rawResult.line;
        }

        existing.rawResult.extra = {
          ...(existing.rawResult.extra || {}),
          enclosingFunction: enclosingBlock,
          affectedLocations: prevLocations,
        };
      }
    }

    context.verifiedEvidence = Array.from(grouped.values());
  }

  private normalizeSeverity(
    nativeSeverity: string,
    cwe: string,
    ruleId: string
  ): "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" {
    const canonicalCwe = normalizeCweId(cwe);
    const text = `${cwe} ${ruleId}`.toLowerCase();

    // 1. Impact-based CWE / rule category classification (decoupled from Semgrep ERROR/WARNING)
    if (
      (canonicalCwe && CRITICAL_CWES.has(canonicalCwe)) ||
      text.includes("sql-injection") ||
      text.includes("nosql-injection") ||
      text.includes("command-injection") ||
      text.includes("eval-injection") ||
      text.includes("code-injection") ||
      text.includes("deserialization")
    ) {
      return "CRITICAL";
    }

    if (
      (canonicalCwe && HIGH_CWES.has(canonicalCwe)) ||
      text.includes("path-traversal") ||
      text.includes("ssrf") ||
      text.includes("xss") ||
      text.includes("xxe") ||
      text.includes("hardcoded-secret") ||
      text.includes("jwt-none")
    ) {
      return "HIGH";
    }

    if (
      (canonicalCwe && MEDIUM_CWES.has(canonicalCwe)) ||
      text.includes("csrf") ||
      text.includes("open-redirect") ||
      text.includes("prototype-pollution") ||
      text.includes("missing-integrity") ||
      text.includes("md5") ||
      text.includes("file-upload")
    ) {
      return "MEDIUM";
    }

    // 2. Fallback when no known CWE/rule impact matches (never blindly promote ERROR -> CRITICAL)
    const upperNative = nativeSeverity.toUpperCase();
    if (upperNative === "ERROR") return "HIGH";
    if (upperNative === "WARNING") return "MEDIUM";
    return "LOW";
  }
}
