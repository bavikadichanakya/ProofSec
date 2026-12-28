import { AnalysisContext, VerifiedEvidence } from "../../context/AnalysisContext";
import { PipelineStage } from "../interfaces/PipelineStage";
import { normalizeCweId } from "../../scoring/securityScore";
import path from "path";
import * as ts from "typescript";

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

function getScriptKindForPath(filePath: string): ts.ScriptKind | null {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".ts") return ts.ScriptKind.TS;
  if (ext === ".tsx") return ts.ScriptKind.TSX;
  if (ext === ".js" || ext === ".mjs" || ext === ".cjs") return ts.ScriptKind.JS;
  if (ext === ".jsx") return ts.ScriptKind.JSX;
  return null;
}

function getAstFunctionName(node: ts.Node): string | null {
  if ((ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node)) && node.name) {
    return node.name.getText();
  }
  if (ts.isConstructorDeclaration(node)) {
    return "constructor";
  }
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
    const parent = node.parent;
    if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
      return parent.name.text;
    }
    if (ts.isPropertyAssignment(parent)) {
      return parent.name.getText();
    }
    if (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      return parent.left.getText();
    }
  }
  return null;
}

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

  // 1. AST-based enclosing function resolution for JS/TS/JSX/TSX
  const scriptKind = getScriptKindForPath(file);
  if (scriptKind !== null) {
    try {
      const sourceFile = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, scriptKind);
      const lineStarts = sourceFile.getLineStarts();
      const lineIndex = Math.min(Math.max(0, evidence.rawResult.line - 1), lineStarts.length - 1);
      const targetPos = lineStarts[lineIndex];

      let innermostName: string | null = null;
      const visit = (node: ts.Node) => {
        if (targetPos >= node.getStart(sourceFile) && targetPos <= node.getEnd()) {
          const fnName = getAstFunctionName(node);
          if (fnName) innermostName = fnName;
          ts.forEachChild(node, visit);
        }
      };
      visit(sourceFile);
      if (innermostName) return innermostName;
      return "module";
    } catch {
      // Fallback to regex below if AST parse fails
    }
  }

  // 2. Fallback for non-JS/TS languages
  const lines = content.split(/\r?\n/);
  const startIdx = Math.min(lines.length - 1, evidence.rawResult.line - 1);
  const fnPatterns = [
    /(?:async\s+)?def\s+([A-Za-z0-9_]+)/,
    /(?:async\s+)?function\s+([A-Za-z0-9_$]+)/,
    /func\s+([A-Za-z0-9_]+)/,
  ];

  for (let i = startIdx; i >= 0; i--) {
    const lineText = lines[i];
    for (const pattern of fnPatterns) {
      const m = lineText.match(pattern);
      if (m && m[1]) return m[1];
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
