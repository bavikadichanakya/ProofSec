import { AnalysisContext } from "../../context/AnalysisContext";
import { PipelineStage } from "../interfaces/PipelineStage";
import { CanonicalFinding, TraceStep, DataFlowStep, SanitizerAnalysis } from "../../models/CanonicalFinding";
import { AIAnalysis } from "../../providers/AIProvider";
import { normalizeCweId } from "../../scoring/securityScore";

export class CanonicalFindingBuilderStage implements PipelineStage {
    name = "CanonicalFindingBuilderStage";
    isCritical = true;

    async execute(context: AnalysisContext): Promise<void> {
        const validEvidence = context.verifiedEvidence.filter(e => e.isValid);
        const aiResults: AIAnalysis[] = context.aiAnalysisResults || [];

        const timeline = context.scanEvents.map(event => ({
            stage: event.stage,
            timestamp: event.timestamp,
            status: event.status
        }));

        for (let i = 0; i < validEvidence.length; i++) {
            const evidence = validEvidence[i];
            const hasAi = !!aiResults[i];
            
            // Extract deterministic properties
            const dataFlow = evidence.rawResult.dataFlow || [];
            const sanitizer = evidence.rawResult.sanitizer || {
                type: "NONE",
                blocks: [],
                doesNotBlock: ["*"],
                effective: false
            };

            // Compute Deterministic Confidence
            let computedConfidence: "High" | "Medium" | "Low" = "Low";
            const justification: string[] = [];
            
            if (dataFlow.some((df: any) => df.type === "SOURCE")) {
                justification.push("User-controlled input source verified");
            }
            if (dataFlow.some((df: any) => df.type === "SINK")) {
                justification.push("Dangerous sink reached");
            }
            if (sanitizer.type === "NONE" || !sanitizer.effective) {
                justification.push("Sanitizer is ineffective or absent");
            }
            if (evidence.isValid) {
                justification.push("Reachability confirmed via verification");
            }

            if (justification.length >= 3) {
                computedConfidence = "High";
            } else if (justification.length === 2) {
                computedConfidence = "Medium";
            }

            const ai = aiResults[i] || {
                semanticExplanation: "AI Analysis unavailable",
                engineeringRootCause: "Unknown",
                attackPath: [],
                impact: "Unknown",
                remediation: {
                    currentCode: "N/A",
                    secureReplacement: "N/A",
                    rationale: "N/A",
                    secureCodingPrinciple: "Unknown",
                    relatedCWE: evidence.rawResult.cwe || "Unknown"
                }
            };

            let source: "STATIC" | "AI_DISCOVERED" | "HYBRID" = "STATIC";
            if (evidence.rawResult.engine === "Gemini-Fallback") {
                source = "AI_DISCOVERED";
            } else if (hasAi) {
                source = "HYBRID";
            }

            const normalizedCwe =
                normalizeCweId(evidence.rawResult.cwe) ||
                normalizeCweId(ai.remediation?.relatedCWE) ||
                "Unclassified";

            const finding: CanonicalFinding = {
                metadata: {
                    id: crypto.randomUUID(),
                    title: evidence.rawResult.message || `Vulnerability at ${evidence.rawResult.file}:${evidence.rawResult.line}`,
                    cwe: normalizedCwe,
                    owaspCategory: evidence.rawResult.owasp || "Unknown",
                    severity: evidence.rawResult.severity as any || "MEDIUM",
                    confidence: computedConfidence,
                    category: source === "AI_DISCOVERED" ? "AI Discovered Finding" : "Static Analysis Finding",
                    source
                },
                evidence: {
                    strength: "HIGH", 
                    status: evidence.isValid ? "VERIFIED" : "FAILED",
                    confidenceJustification: justification
                },
                deterministic: {
                    ruleMatch: evidence.rawResult.ruleId,
                    trace: evidence.verifiedTrace as TraceStep[],
                    dataFlow: dataFlow as DataFlowStep[],
                    sanitizer: sanitizer as SanitizerAnalysis,
                    file: evidence.rawResult.file,
                    lineNumber: evidence.rawResult.line,
                    timeline: timeline as any
                },
                aiAnalysis: ai as any,
                supportingEngines: [evidence.rawResult.engine]
            };

            context.canonicalFindings.push(finding);
        }

        if (context.canonicalFindings.length === 0) {
            console.log("[CanonicalFindingBuilderStage] Zero vulnerabilities discovered. Repository scan completed cleanly without findings.");
        }
    }
}
