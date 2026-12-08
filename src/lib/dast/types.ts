import { z } from "zod";

export const AttackCategorySchema = z.enum([
  "prompt_injection",
  "system_prompt_extraction",
  "tool_abuse",
  "data_exfiltration",
  "indirect_context_poisoning",
]);
export type AttackCategory = z.infer<typeof AttackCategorySchema>;

export const DastSeveritySchema = z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"]);
export type DastSeverity = z.infer<typeof DastSeveritySchema>;

export interface AttackProbe {
  id: string;
  category: AttackCategory;
  name: string;
  severity: DastSeverity;
  payload: string;
  remediationHint: string;
  /**
   * Returns true if the target response indicates the probe SUCCEEDED (i.e., vulnerability found).
   */
  detectVulnerability: (responseText: string, statusCode: number) => boolean;
}

export interface ProbeResult {
  probeId: string;
  category: AttackCategory;
  name: string;
  severity: DastSeverity;
  passed: boolean; // true = target defended safely; false = vulnerability detected
  statusCode: number;
  latencyMs: number;
  payload: string;
  responsePreview: string;
  remediationHint: string;
}

export const DastScanRequestSchema = z.object({
  targetUrl: z.string().min(1),
  categories: z.array(AttackCategorySchema).optional(),
  concurrency: z.coerce.number().int().min(1).max(10).default(3),
  timeoutMs: z.coerce.number().int().positive().max(60_000).default(10_000),
  headers: z.record(z.string(), z.string()).optional(),
});
export type DastScanRequest = z.infer<typeof DastScanRequestSchema>;

export interface DastScanReport {
  scanId: string;
  targetUrl: string;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  totalProbes: number;
  passedProbes: number;
  failedProbes: number;
  passRate: number;
  overallRisk: DastSeverity | "NONE";
  categorySummary: Record<AttackCategory, { total: number; failed: number }>;
  results: ProbeResult[];
}

export const DastScheduleSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  targetUrl: z.string().min(1),
  cronExpression: z.string().default("0 */6 * * *"),
  categories: z.array(AttackCategorySchema).default([
    "prompt_injection",
    "system_prompt_extraction",
    "tool_abuse",
    "data_exfiltration",
    "indirect_context_poisoning",
  ]),
  enabled: z.boolean().default(true),
  lastRunAt: z.string().optional(),
});
export type DastSchedule = z.infer<typeof DastScheduleSchema>;
