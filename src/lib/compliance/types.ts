import { z } from "zod";
import { GuardrailEvent } from "@/lib/guardrails/types";
import { DastScanReport } from "@/lib/dast/types";
import { AuditRecord } from "@/lib/security/audit";

export const ComplianceFrameworkSchema = z.enum(["EU_AI_ACT", "INDIA_DPDP", "ALL"]);
export type ComplianceFramework = z.infer<typeof ComplianceFrameworkSchema>;

export const ExportFormatSchema = z.enum(["json", "md", "html"]);
export type ExportFormat = z.infer<typeof ExportFormatSchema>;

export type ControlStatus = "PASS" | "PARTIAL" | "FAIL";

export interface ComplianceControlResult {
  controlId: string;
  framework: "EU_AI_ACT" | "INDIA_DPDP";
  articleOrSection: string;
  title: string;
  description: string;
  status: ControlStatus;
  score: number; // 0-100
  evidenceSummary: string;
  gaps: string[];
  remediation: string[];
}

export interface ComplianceEvidenceContext {
  guardrailEvents: GuardrailEvent[];
  dastReports: DastScanReport[];
  auditEvents: AuditRecord[];
}

export interface ComplianceReport {
  reportId: string;
  generatedAt: string;
  framework: ComplianceFramework;
  overallScore: number;
  overallPosture: "COMPLIANT" | "NEEDS_ATTENTION" | "NON_COMPLIANT";
  summary: {
    totalControls: number;
    passedControls: number;
    partialControls: number;
    failedControls: number;
    totalGuardrailEvents: number;
    blockedEvents: number;
    redactedEvents: number;
    totalDastScans: number;
    latestDastPassRate: number | null;
    totalAuditEvents: number;
  };
  controls: ComplianceControlResult[];
}
