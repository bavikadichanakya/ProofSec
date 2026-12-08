import { VerifiedEvidence } from "../context/AnalysisContext";
import { EngineeringRemediation } from "../models/CanonicalFinding";

// Defines the expected AI analysis output for a single finding
export interface AIAnalysis {
    semanticExplanation: string;
    engineeringRootCause: string;
    attackPath: { step: string; description: string }[];
    impact: string;
    remediation: EngineeringRemediation;
}

export interface AIProvider {
    initialize(): Promise<void>;
    analyze(input: VerifiedEvidence[]): Promise<AIAnalysis[]>;
    discoverVulnerabilities?(code: string, fileName: string): Promise<Array<Record<string, unknown>>>;
    dispose(): Promise<void>;
}
