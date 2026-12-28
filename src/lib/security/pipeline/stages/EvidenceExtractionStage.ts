import { AnalysisContext, VerifiedEvidence } from "../../context/AnalysisContext";
import { PipelineStage } from "../interfaces/PipelineStage";
import fs from "fs/promises";
import path from "path";

export class EvidenceExtractionStage implements PipelineStage {
  name = "EvidenceExtractionStage";
  isCritical = true;

  async execute(context: AnalysisContext): Promise<void> {
    console.log(`[EvidenceExtractionStage] Extracting evidence for ${context.rawEngineResults.length} findings.`);

    for (const rawResult of context.rawEngineResults) {
      let filePath: string;
      if (path.isAbsolute(rawResult.file)) {
        filePath = rawResult.file;
      } else {
        filePath = path.resolve(context.repositoryPath, rawResult.file);
      }

      if (!context.fileContents[filePath] && !context.fileContents[rawResult.file]) {
        try {
          const content = await fs.readFile(filePath, "utf8");
          context.fileContents[filePath] = content;
          context.fileContents[rawResult.file] = content;
        } catch {
          console.warn(`[EvidenceExtractionStage] Could not read file: ${filePath}`);
        }
      }

      const content =
        context.fileContents[filePath] ||
        context.fileContents[rawResult.file] ||
        context.fileContents[path.basename(rawResult.file)];

      let snippet = rawResult.snippet || "";
      let startLine = rawResult.line;
      let endLine = rawResult.endLine || rawResult.line;
      let highlightLine = rawResult.line;

      if (content && rawResult.line > 0) {
        const lines = content.split("\n");
        if (rawResult.line <= lines.length) {
          const zeroStart = rawResult.line - 1;
          const zeroEnd = Math.min(lines.length - 1, Math.max(zeroStart, (rawResult.endLine || rawResult.line) - 1));

          const startIdx = Math.max(0, zeroStart - 2);
          const endIdx = Math.min(lines.length - 1, zeroEnd + 2);

          snippet = lines.slice(startIdx, endIdx + 1).join("\n");
          startLine = startIdx + 1;
          endLine = endIdx + 1;
          highlightLine = rawResult.line;
        }
      }

      const trace = [
        {
          file: rawResult.file,
          startLine,
          endLine,
          highlightLine,
          codeSnippet: snippet,
        },
      ];

      // Never fabricate default SOURCE/SINK entries when the scanner doesn't provide them.
      const hasEngineDataFlow = Array.isArray(rawResult.dataFlow) && rawResult.dataFlow.length > 0;
      const dataFlow: any[] = hasEngineDataFlow ? rawResult.dataFlow! : [];
      const dataFlowStatus = hasEngineDataFlow ? "ESTABLISHED" : "NOT_ESTABLISHED";

      const sanitizer = rawResult.sanitizer || {
        type: "NONE",
        blocks: [],
        doesNotBlock: ["*", "all"],
        effective: false,
      };

      const evidence: VerifiedEvidence = {
        rawResult: {
          ...rawResult,
          file: filePath,
          dataFlow,
          sanitizer,
          extra: {
            ...(rawResult.extra || {}),
            dataFlowStatus,
          },
        },
        isValid: false, // set by EvidenceVerificationStage
        dataFlowStatus,
        verifiedTrace: trace,
      };

      context.verifiedEvidence.push(evidence);
    }

    console.log(`[EvidenceExtractionStage] Extracted ${context.verifiedEvidence.length} evidence items.`);
  }
}
