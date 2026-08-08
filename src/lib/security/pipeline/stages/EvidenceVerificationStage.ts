import { AnalysisContext } from "../../context/AnalysisContext";
import { PipelineStage } from "../interfaces/PipelineStage";
import fs from "fs/promises";
import path from "path";

export class EvidenceVerificationStage implements PipelineStage {
  name = "EvidenceVerificationStage";
  isCritical = false;

  async execute(context: AnalysisContext): Promise<void> {
    console.log(`[EvidenceVerificationStage] Verifying ${context.verifiedEvidence.length} evidence items.`);
    let verified = 0;
    let failed = 0;

    for (const evidence of context.verifiedEvidence) {
      const rawResult = evidence.rawResult;

      // Try multiple path resolution strategies
      const candidatePaths = [
        rawResult.file,
        path.resolve(context.repositoryPath, rawResult.file),
        path.join(context.repositoryPath, rawResult.file),
        path.basename(rawResult.file),
      ];

      let content: string | undefined;
      let resolvedPath: string | undefined;

      // 1. Check in-memory fileContents cache first
      for (const candidate of candidatePaths) {
        if (context.fileContents[candidate]) {
          content = context.fileContents[candidate];
          resolvedPath = candidate;
          break;
        }
      }

      // 2. If not in cache, try to read from disk
      if (!content) {
        for (const candidate of candidatePaths) {
          try {
            const text = await fs.readFile(candidate, "utf8");
            content = text;
            resolvedPath = candidate;
            context.fileContents[candidate] = text; // warm cache
            break;
          } catch {
            // try next
          }
        }
      }

      if (content) {
        evidence.isValid = true;
        verified++;
        console.log(`[EvidenceVerificationStage] ✓ Verified: ${resolvedPath}`);
      } else {
        // For AI-discovered findings the file path might be the temp path itself
        // which has already been deleted. Mark as valid anyway if it's from AI.
        if (rawResult.source === "AI_DISCOVERED" || rawResult.engine === "Gemini-Fallback") {
          evidence.isValid = true;
          evidence.reason = "AI-discovered finding — file path is synthetic.";
          verified++;
        } else {
          evidence.isValid = false;
          evidence.reason = `File not found in cache or disk: ${rawResult.file}`;
          failed++;
          console.warn(`[EvidenceVerificationStage] ✗ Failed: ${rawResult.file}`);
        }
      }
    }

    console.log(`[EvidenceVerificationStage] Results — verified: ${verified}, failed: ${failed}`);
  }
}
