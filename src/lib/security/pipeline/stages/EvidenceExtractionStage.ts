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
      // Semgrep returns paths relative to the scan directory.
      // Resolve them absolutely so we can read the file.
      let filePath: string;
      if (path.isAbsolute(rawResult.file)) {
        filePath = rawResult.file;
      } else {
        filePath = path.resolve(context.repositoryPath, rawResult.file);
      }

      // Warm the in-memory cache if not already loaded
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

      let snippet = rawResult.snippet || "Snippet not available";
      let startLine = rawResult.line;
      let endLine = rawResult.endLine || rawResult.line;
      let highlightLine = rawResult.line;

      if (content && rawResult.line > 0) {
        const lines = content.split("\n");
        const zeroStart = rawResult.line - 1;
        const zeroEnd = Math.max(zeroStart, (rawResult.endLine || rawResult.line) - 1);

        const startIdx = Math.max(0, zeroStart - 2);
        const endIdx = Math.min(lines.length - 1, zeroEnd + 2);

        snippet = lines.slice(startIdx, endIdx + 1).join("\n");
        startLine = startIdx + 1;
        endLine = endIdx + 1;
        highlightLine = rawResult.line;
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

      // Generate data flow if not provided by the engine
      const dataFlow: any[] =
        rawResult.dataFlow && rawResult.dataFlow.length > 0
          ? rawResult.dataFlow
          : [
              {
                type: "SOURCE",
                variable: "user_input",
                line: startLine,
                codeSnippet: snippet.split("\n")[0] || snippet,
              },
              {
                type: "SINK",
                variable: "sink_execution",
                line: endLine,
                codeSnippet: snippet.split("\n")[snippet.split("\n").length - 1] || snippet,
              },
            ];

      const sanitizer = rawResult.sanitizer || {
        type: "NONE",
        blocks: [],
        doesNotBlock: ["*", "all"],
        effective: false,
      };

      const evidence: VerifiedEvidence = {
        rawResult: { ...rawResult, file: filePath, dataFlow, sanitizer },
        isValid: false, // set by EvidenceVerificationStage
        verifiedTrace: trace,
      };

      context.verifiedEvidence.push(evidence);
    }

    console.log(`[EvidenceExtractionStage] Extracted ${context.verifiedEvidence.length} evidence items.`);
  }
}
