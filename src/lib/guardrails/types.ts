import { z } from "zod";

export const GuardrailPolicyModeSchema = z.enum(["block", "redact", "log-only"]);
export type GuardrailPolicyMode = z.infer<typeof GuardrailPolicyModeSchema>;

export const TrafficDirectionSchema = z.enum(["inbound", "outbound", "tool_call"]);
export type TrafficDirection = z.infer<typeof TrafficDirectionSchema>;

export const DetectionSeveritySchema = z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"]);
export type DetectionSeverity = z.infer<typeof DetectionSeveritySchema>;

export const DetectionCategorySchema = z.enum([
  "prompt_injection",
  "jailbreak",
  "indirect_context_poisoning",
  "pii",
  "secret",
  "proprietary_pattern",
]);
export type DetectionCategory = z.infer<typeof DetectionCategorySchema>;

export interface DetectionMatch {
  id: string;
  ruleId: string;
  category: DetectionCategory;
  severity: DetectionSeverity;
  description: string;
  matchedText: string;
  redactedLabel: string;
  startIndex: number;
  endIndex: number;
  confidence: number;
}

export const WorkflowPolicySchema = z.object({
  workflowId: z.string().min(1),
  endpointPattern: z.string().default("*"),
  mode: GuardrailPolicyModeSchema.default("block"),
  enablePromptInjection: z.boolean().default(true),
  enableSensitiveData: z.boolean().default(true),
  customBlockPatterns: z.array(z.string()).default([]),
  updatedAt: z.string().optional(),
});
export type WorkflowPolicy = z.infer<typeof WorkflowPolicySchema>;

export const ToolCallInputSchema = z.object({
  name: z.string().min(1),
  arguments: z.union([z.string(), z.record(z.string(), z.unknown())]),
});
export type ToolCallInput = z.infer<typeof ToolCallInputSchema>;

export const InterceptRequestSchema = z.object({
  workflowId: z.string().min(1).default("default"),
  endpoint: z.string().min(1).default("/v1/chat/completions"),
  actorId: z.string().default("anonymous"),
  prompt: z.string().optional(),
  messages: z
    .array(
      z.object({
        role: z.string(),
        content: z.string(),
      })
    )
    .optional(),
  toolCalls: z.array(ToolCallInputSchema).optional(),
  responseText: z.string().optional(),
  upstreamUrl: z.string().url().optional(),
  modeOverride: GuardrailPolicyModeSchema.optional(),
});
export type InterceptRequest = z.infer<typeof InterceptRequestSchema>;

export type GuardrailAction = "ALLOWED" | "BLOCKED" | "REDACTED" | "LOGGED";

export interface GuardrailDecision {
  eventId: string;
  workflowId: string;
  endpoint: string;
  policyMode: GuardrailPolicyMode;
  action: GuardrailAction;
  allowed: boolean;
  latencyMs: number;
  detections: Array<DetectionMatch & { direction: TrafficDirection }>;
  sanitizedPrompt?: string;
  sanitizedMessages?: Array<{ role: string; content: string }>;
  sanitizedToolCalls?: ToolCallInput[];
  sanitizedResponse?: string;
  upstreamStatus?: number;
  blockReason?: string;
}

export interface GuardrailEvent {
  id: string;
  timestamp: string;
  workflowId: string;
  endpoint: string;
  actorId: string;
  policyMode: GuardrailPolicyMode;
  action: GuardrailAction;
  latencyMs: number;
  detectionCount: number;
  highestSeverity: DetectionSeverity | "NONE";
  categories: DetectionCategory[];
  detections: Array<{
    ruleId: string;
    category: DetectionCategory;
    severity: DetectionSeverity;
    direction: TrafficDirection;
    description: string;
  }>;
  preview: string;
}
