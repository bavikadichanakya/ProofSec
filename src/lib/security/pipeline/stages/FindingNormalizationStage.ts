import { AnalysisContext } from "../../context/AnalysisContext";
import { PipelineStage } from "../interfaces/PipelineStage";
import path from "path";

export class FindingNormalizationStage implements PipelineStage {
    name = "FindingNormalizationStage";
    isCritical = true;

    async execute(context: AnalysisContext): Promise<void> {
        // Normalization & deduplication
        const uniqueFindings = new Map<string, typeof context.verifiedEvidence[0]>();

        for (const evidence of context.verifiedEvidence) {
            let cleanPath = evidence.rawResult.file;
            if (cleanPath.startsWith(context.repositoryPath)) {
                cleanPath = path.relative(context.repositoryPath, cleanPath);
            } else if (context.files.length <= 1 && context.originalFileName && !context.originalFileName.endsWith(".zip")) {
                cleanPath = context.originalFileName;
            }
            cleanPath = cleanPath.replace(/\\/g, '/');
            evidence.rawResult.file = cleanPath;

            if (evidence.verifiedTrace) {
                evidence.verifiedTrace.forEach(step => {
                    if (step.file && step.file.startsWith(context.repositoryPath)) {
                        step.file = path.relative(context.repositoryPath, step.file).replace(/\\/g, '/');
                    } else if (step.file && context.files.length <= 1 && context.originalFileName && !context.originalFileName.endsWith(".zip")) {
                        step.file = context.originalFileName.replace(/\\/g, '/');
                    }
                });
            }

            // Deterministic Severity Mapping
            evidence.rawResult.severity = this.normalizeSeverity(
                evidence.rawResult.severity || "INFO",
                evidence.rawResult.cwe || "",
                evidence.rawResult.ruleId || ""
            );

            // Deduplication by file + line
            const dedupeKey = `${evidence.rawResult.file}:${evidence.rawResult.line}`;
            const existing = uniqueFindings.get(dedupeKey);
            
            if (!existing) {
                uniqueFindings.set(dedupeKey, evidence);
            } else {
                // Keep the higher severity finding
                const severityRank = { "CRITICAL": 4, "HIGH": 3, "MEDIUM": 2, "LOW": 1, "INFO": 0 } as any;
                const existingRank = severityRank[existing.rawResult.severity] || 0;
                const newRank = severityRank[evidence.rawResult.severity] || 0;
                
                if (newRank > existingRank) {
                    uniqueFindings.set(dedupeKey, evidence);
                }
            }
        }
        
        context.verifiedEvidence = Array.from(uniqueFindings.values());
    }

    private normalizeSeverity(nativeSeverity: string, cwe: string, ruleId: string): "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" {
        // 1. Trust Native Severity explicitly mapped in semgrep.yml
        const upperNative = nativeSeverity.toUpperCase();
        if (upperNative === "ERROR") return "CRITICAL";
        if (upperNative === "WARNING") return "MEDIUM";
        
        // 2. Fallback to basic string checking if native severity is INFO or unknown
        const text = (cwe + " " + ruleId).toLowerCase();
        
        if (text.includes("sql") || text.includes("cwe-89") || text.includes("command injection") || text.includes("cwe-78")) {
            return "CRITICAL";
        }
        if (text.includes("path traversal") || text.includes("cwe-22") || 
            text.includes("secret") || text.includes("password") || text.includes("cwe-798") ||
            text.includes("access control") || text.includes("cwe-285") ||
            text.includes("xss") || text.includes("cross-site") || text.includes("cwe-79") ||
            text.includes("auth") || text.includes("cwe-287")) {
            return "HIGH";
        }
        if (text.includes("open redirect") || text.includes("cwe-601") ||
            text.includes("information disclosure") || text.includes("cwe-200")) {
            return "MEDIUM";
        }
        
        return "MEDIUM"; // Fallback: Unknown -> Medium
    }
}
