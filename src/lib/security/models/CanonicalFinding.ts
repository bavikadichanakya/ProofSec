export interface TraceStep {
  file: string;
  startLine: number;
  endLine: number;
  highlightLine: number;
  codeSnippet: string;
}

export interface DataFlowStep {
  type: "SOURCE" | "TRAVERSAL" | "SANITIZER" | "SINK";
  variable: string;
  functionCall?: string;
  line: number;
  codeSnippet: string;
}

export interface SanitizerAnalysis {
  type: "BLACKLIST" | "WHITELIST" | "CASTING" | "ESCAPING" | "NONE";
  blocks: string[];
  doesNotBlock: string[];
  effective: boolean;
}

export interface EngineeringRemediation {
  currentCode: string;
  secureReplacement: string;
  rationale: string;
  secureCodingPrinciple: string;
  relatedCWE: string;
}

export interface EvidenceTimelineStep {
  stage: string;
  timestamp: number;
  status: "SUCCESS" | "FAILED";
}

export interface AttackStep {
  step: string;
  description: string;
}

export interface CanonicalFinding {
  metadata: {
    id: string;
    title: string;
    cwe: string;
    owaspCategory: string;
    severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
    confidence: "High" | "Medium" | "Low";
    category: string;
    source: "STATIC" | "AI_DISCOVERED" | "HYBRID";
  };
  evidence: {
    strength: "HIGH" | "MEDIUM" | "LOW" | "FAILED" | "MANUAL_REVIEW";
    status: "CONFIRMED" | "LIKELY" | "UNVERIFIED" | "VERIFIED" | "FAILED";
    confidenceJustification: string[];
  };
  deterministic: {
    ruleMatch: string;
    trace: TraceStep[];
    dataFlow: DataFlowStep[];
    sanitizer: SanitizerAnalysis;
    file: string;
    lineNumber: number;
    affectedLocations?: Array<{ line: number; snippet?: string }>;
    timeline: EvidenceTimelineStep[];
  };
  aiAnalysis: {
    semanticExplanation: string;
    engineeringRootCause: string;
    attackPath: AttackStep[];
    impact: string;
    remediation: EngineeringRemediation;
  };
  supportingEngines: string[];
}
