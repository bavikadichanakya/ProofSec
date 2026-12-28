import { AnalysisContext, VerificationStatus } from "../../context/AnalysisContext";
import { PipelineStage } from "../interfaces/PipelineStage";
import { CanonicalFinding, TraceStep, DataFlowStep, SanitizerAnalysis } from "../../models/CanonicalFinding";
import { AIAnalysis } from "../../providers/AIProvider";
import { normalizeCweId } from "../../scoring/securityScore";

export class CanonicalFindingBuilderStage implements PipelineStage {
  name = "CanonicalFindingBuilderStage";
  isCritical = true;

  async execute(context: AnalysisContext): Promise<void> {
    const aiResults: AIAnalysis[] = context.aiAnalysisResults || [];
    let aiIdx = 0;

    const timeline = context.scanEvents.map((event) => ({
      stage: event.stage,
      timestamp: event.timestamp,
      status: event.status,
    }));

    for (const evidence of context.verifiedEvidence) {
      const hasAi = evidence.isValid && !!aiResults[aiIdx];
      const ai = evidence.isValid
        ? aiResults[aiIdx++] || {
            semanticExplanation: "AI Analysis unavailable",
            engineeringRootCause: "Unknown",
            attackPath: [],
            impact: "Unknown",
            remediation: {
              currentCode: "N/A",
              secureReplacement: "N/A",
              rationale: "N/A",
              secureCodingPrinciple: "Unknown",
              relatedCWE: evidence.rawResult.cwe || "Unknown",
            },
          }
        : {
            semanticExplanation: evidence.reason || "Evidence not verified by static analysis.",
            engineeringRootCause: "Unverified",
            attackPath: [],
            impact: "Unverified",
            remediation: {
              currentCode: "N/A",
              secureReplacement: "N/A",
              rationale: "N/A",
              secureCodingPrinciple: "Unknown",
              relatedCWE: evidence.rawResult.cwe || "Unknown",
            },
          };

      const dataFlow = evidence.rawResult.dataFlow || [];
      const sanitizer = evidence.rawResult.sanitizer || {
        type: "NONE",
        blocks: [],
        doesNotBlock: ["*"],
        effective: false,
      };

      const status: VerificationStatus =
        evidence.verificationStatus ||
        (evidence.isValid
          ? dataFlow.some((df: any) => df.type === "SOURCE") && dataFlow.some((df: any) => df.type === "SINK")
            ? "CONFIRMED"
            : "LIKELY"
          : "FAILED");

      let strength: "HIGH" | "MEDIUM" | "LOW" | "FAILED";
      let computedConfidence: "High" | "Medium" | "Low";
      const justification: string[] = [];

      if (status === "CONFIRMED") {
        strength = "HIGH";
        computedConfidence = "High";
        justification.push("Verified source-to-sink data flow");
        if (sanitizer.type === "NONE" || !sanitizer.effective) {
          justification.push("Sanitizer is ineffective or absent");
        }
      } else if (status === "LIKELY") {
        strength = "MEDIUM";
        computedConfidence = "Medium";
        justification.push("Deterministic static pattern verified at target line");
        justification.push("Full source-to-sink data flow not established");
      } else if (status === "UNVERIFIED") {
        strength = "LOW";
        computedConfidence = "Low";
        justification.push("AI hypothesis at existing line without deterministic static proof");
      } else {
        strength = "FAILED";
        computedConfidence = "Low";
        justification.push(evidence.reason || "Missing or invalid file/line evidence");
      }

      let source: "STATIC" | "AI_DISCOVERED" | "HYBRID" = "STATIC";
      if (evidence.rawResult.engine === "Gemini-Fallback" || evidence.rawResult.source === "AI_DISCOVERED") {
        source = "AI_DISCOVERED";
      } else if (hasAi) {
        source = "HYBRID";
      }

      const normalizedCwe =
        normalizeCweId(evidence.rawResult.cwe) ||
        normalizeCweId(ai.remediation?.relatedCWE) ||
        "Unclassified";

      const affectedLocations = Array.isArray(evidence.rawResult.extra?.affectedLocations)
        ? evidence.rawResult.extra.affectedLocations
        : [{ line: evidence.rawResult.line, snippet: evidence.verifiedTrace?.[0]?.codeSnippet }];

      const finding: CanonicalFinding = {
        metadata: {
          id: crypto.randomUUID(),
          title:
            evidence.rawResult.message ||
            `Vulnerability at ${evidence.rawResult.file}:${evidence.rawResult.line}`,
          cwe: normalizedCwe,
          owaspCategory: evidence.rawResult.owasp || "Unknown",
          severity: (evidence.rawResult.severity as any) || "MEDIUM",
          confidence: computedConfidence,
          category: source === "AI_DISCOVERED" ? "AI Discovered Finding" : "Static Analysis Finding",
          source,
        },
        evidence: {
          strength,
          status,
          confidenceJustification: justification,
        },
        deterministic: {
          ruleMatch: evidence.rawResult.ruleId,
          trace: evidence.verifiedTrace as TraceStep[],
          dataFlow: dataFlow as DataFlowStep[],
          sanitizer: sanitizer as SanitizerAnalysis,
          file: evidence.rawResult.file,
          lineNumber: evidence.rawResult.line,
          affectedLocations,
          timeline: timeline as any,
        },
        aiAnalysis: {
          semanticExplanation: ai.semanticExplanation,
          engineeringRootCause: ai.engineeringRootCause,
          attackPath: (ai.attackPath || []).map((step: any) => ({
            step: step.step || step.action || "Exploit Step",
            description: step.description || step.action || "",
          })),
          impact: ai.impact,
          remediation: ai.remediation,
        },
        supportingEngines: [evidence.rawResult.engine || "Semgrep"],
      };

      context.canonicalFindings.push(finding);
    }

    console.log(`[CanonicalFindingBuilderStage] Built ${context.canonicalFindings.length} canonical findings.`);
  }
}
