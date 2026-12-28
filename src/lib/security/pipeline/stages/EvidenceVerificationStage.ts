import { AnalysisContext, VerificationStatus } from "../../context/AnalysisContext";
import { PipelineStage } from "../interfaces/PipelineStage";
import fs from "fs/promises";
import path from "path";

function isBlankOrCommentLine(lineText: string): boolean {
  const trimmed = lineText.trim();
  if (!trimmed) return true;
  return (
    trimmed.startsWith("//") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("/*") ||
    trimmed.startsWith("*") ||
    trimmed.startsWith("*/") ||
    trimmed.startsWith("<!--")
  );
}

function hasRealSourceAndSink(dataFlow: any[] | undefined, extra: any): boolean {
  if (Array.isArray(dataFlow) && dataFlow.length > 0) {
    const hasSource = dataFlow.some((df) => df?.type === "SOURCE");
    const hasSink = dataFlow.some((df) => df?.type === "SINK");
    if (hasSource && hasSink) return true;
  }
  if (extra?.dataflow_trace) return true;
  return false;
}

export class EvidenceVerificationStage implements PipelineStage {
  name = "EvidenceVerificationStage";
  isCritical = false;

  async execute(context: AnalysisContext): Promise<void> {
    console.log(`[EvidenceVerificationStage] Verifying ${context.verifiedEvidence.length} evidence items.`);
    let confirmed = 0;
    let likely = 0;
    let unverified = 0;
    let failed = 0;

    for (const evidence of context.verifiedEvidence) {
      const rawResult = evidence.rawResult;
      const isAiOnly = rawResult.source === "AI_DISCOVERED" || rawResult.engine === "Gemini-Fallback";

      const candidatePaths = [
        rawResult.file,
        path.resolve(context.repositoryPath, rawResult.file),
        path.join(context.repositoryPath, rawResult.file),
        path.basename(rawResult.file),
      ];

      let content: string | undefined;
      let resolvedPath: string | undefined;

      for (const candidate of candidatePaths) {
        if (context.fileContents[candidate]) {
          content = context.fileContents[candidate];
          resolvedPath = candidate;
          break;
        }
      }

      if (!content) {
        for (const candidate of candidatePaths) {
          try {
            const text = await fs.readFile(candidate, "utf8");
            content = text;
            resolvedPath = candidate;
            context.fileContents[candidate] = text;
            break;
          } catch {
            // try next
          }
        }
      }

      if (!content) {
        evidence.isValid = false;
        evidence.verificationStatus = "FAILED";
        evidence.reason = `File not found in cache or disk: ${rawResult.file}`;
        failed++;
        console.warn(`[EvidenceVerificationStage] ✗ FAILED (missing file): ${rawResult.file}`);
        continue;
      }

      const lines = content.split(/\r?\n/);
      const targetLineNo = Number(rawResult.line) || 0;

      // (a) Target line must exist within file bounds
      if (targetLineNo < 1 || targetLineNo > lines.length) {
        evidence.isValid = false;
        evidence.verificationStatus = "FAILED";
        evidence.reason = `Target line ${targetLineNo} out of bounds for ${resolvedPath} (1..${lines.length})`;
        failed++;
        console.warn(`[EvidenceVerificationStage] ✗ FAILED (line out of bounds): ${resolvedPath}:${targetLineNo}`);
        continue;
      }

      const targetLineText = lines[targetLineNo - 1] ?? "";

      // (b) Target line must be non-empty and not comment-only
      if (isBlankOrCommentLine(targetLineText)) {
        evidence.isValid = false;
        evidence.verificationStatus = "FAILED";
        evidence.reason = `Target line ${targetLineNo} in ${resolvedPath} is blank or comment-only.`;
        failed++;
        console.warn(`[EvidenceVerificationStage] ✗ FAILED (blank/comment line): ${resolvedPath}:${targetLineNo}`);
        continue;
      }

      // Check snippet consistency if a non-empty raw snippet was provided
      const windowText = lines
        .slice(Math.max(0, targetLineNo - 3), Math.min(lines.length, targetLineNo + 2))
        .join("\n");
      const rawSnippet = (rawResult.snippet || "").trim();
      if (
        rawSnippet &&
        rawSnippet !== "Snippet not available" &&
        rawSnippet !== "requires login" &&
        !windowText.includes(rawSnippet.split(/\r?\n/)[0].trim())
      ) {
        evidence.isValid = false;
        evidence.verificationStatus = "FAILED";
        evidence.reason = `Reported snippet does not match source code around ${resolvedPath}:${targetLineNo}`;
        failed++;
        console.warn(`[EvidenceVerificationStage] ✗ FAILED (snippet mismatch): ${resolvedPath}:${targetLineNo}`);
        continue;
      }

      // (c) Record honest verification status
      let status: VerificationStatus;
      if (isAiOnly) {
        status = "UNVERIFIED";
        evidence.isValid = false;
        evidence.reason = `AI hypothesis matched line ${targetLineNo} in ${resolvedPath}, but lacks deterministic static/taint proof.`;
        unverified++;
      } else if (hasRealSourceAndSink(rawResult.dataFlow, rawResult.extra)) {
        status = "CONFIRMED";
        evidence.isValid = true;
        evidence.reason = `Source-to-sink data flow verified at ${resolvedPath}:${targetLineNo}.`;
        confirmed++;
      } else {
        status = "LIKELY";
        evidence.isValid = true;
        evidence.reason = `Deterministic static pattern verified at ${resolvedPath}:${targetLineNo}; full data-flow trace incomplete.`;
        likely++;
      }

      evidence.verificationStatus = status;
      console.log(`[EvidenceVerificationStage] ${status}: ${resolvedPath}:${targetLineNo}`);
    }

    console.log(
      `[EvidenceVerificationStage] Results — confirmed: ${confirmed}, likely: ${likely}, unverified: ${unverified}, failed: ${failed}`
    );
  }
}
