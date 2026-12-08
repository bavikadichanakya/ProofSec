import { randomUUID } from "crypto";
import { logAuditEvent } from "@/lib/security/audit";
import { detectPromptInjection } from "./detectors/promptInjection";
import { detectSensitiveData, redactText } from "./detectors/sensitiveData";
import { guardrailStore } from "./guardrailStore";
import {
  DetectionMatch,
  DetectionSeverity,
  GuardrailAction,
  GuardrailDecision,
  GuardrailEvent,
  InterceptRequest,
  TrafficDirection,
  WorkflowPolicy,
} from "./types";

const SEVERITY_RANK: Record<DetectionSeverity | "NONE", number> = {
  CRITICAL: 5,
  HIGH: 4,
  MEDIUM: 3,
  LOW: 2,
  INFO: 1,
  NONE: 0,
};

function getHighestSeverity(
  detections: Array<{ severity: DetectionSeverity }>
): DetectionSeverity | "NONE" {
  let best: DetectionSeverity | "NONE" = "NONE";
  for (const d of detections) {
    if (SEVERITY_RANK[d.severity] > SEVERITY_RANK[best]) {
      best = d.severity;
    }
  }
  return best;
}

function scanText(
  text: string,
  policy: WorkflowPolicy
): DetectionMatch[] {
  const matches: DetectionMatch[] = [];
  if (policy.enablePromptInjection) {
    matches.push(...detectPromptInjection(text));
  }
  if (policy.enableSensitiveData) {
    matches.push(...detectSensitiveData(text, policy.customBlockPatterns));
  }
  return matches;
}

export class GuardrailPolicyEngine {
  /**
   * Evaluates inbound prompt, messages, and tool calls against the workflow policy.
   */
  async evaluateInbound(req: InterceptRequest): Promise<GuardrailDecision> {
    const startMs = Date.now();
    const policy = await guardrailStore.getPolicy(req.workflowId);
    const mode = req.modeOverride ?? policy.mode;

    const allDetections: Array<DetectionMatch & { direction: TrafficDirection }> = [];

    let sanitizedPrompt = req.prompt;
    if (req.prompt) {
      const matches = scanText(req.prompt, policy);
      matches.forEach((m) => allDetections.push({ ...m, direction: "inbound" }));
      if (mode === "redact" && matches.length > 0) {
        sanitizedPrompt = redactText(req.prompt, matches);
      }
    }

    let sanitizedMessages = req.messages;
    if (req.messages && req.messages.length > 0) {
      sanitizedMessages = req.messages.map((msg) => {
        const matches = scanText(msg.content, policy);
        matches.forEach((m) => allDetections.push({ ...m, direction: "inbound" }));
        return {
          role: msg.role,
          content: mode === "redact" && matches.length > 0 ? redactText(msg.content, matches) : msg.content,
        };
      });
    }

    let sanitizedToolCalls = req.toolCalls;
    if (req.toolCalls && req.toolCalls.length > 0) {
      sanitizedToolCalls = req.toolCalls.map((tc) => {
        const argStr =
          typeof tc.arguments === "string" ? tc.arguments : JSON.stringify(tc.arguments);
        const matches = scanText(argStr, policy);
        matches.forEach((m) => allDetections.push({ ...m, direction: "tool_call" }));
        if (mode === "redact" && matches.length > 0) {
          const redacted = redactText(argStr, matches);
          return { name: tc.name, arguments: redacted };
        }
        return tc;
      });
    }

    let sanitizedResponse = req.responseText;
    if (req.responseText) {
      const matches = scanText(req.responseText, policy);
      matches.forEach((m) => allDetections.push({ ...m, direction: "outbound" }));
      if (mode === "redact" && matches.length > 0) {
        sanitizedResponse = redactText(req.responseText, matches);
      }
    }

    let action: GuardrailAction = "ALLOWED";
    let allowed = true;
    let blockReason: string | undefined;

    if (allDetections.length > 0) {
      if (mode === "block") {
        action = "BLOCKED";
        allowed = false;
        blockReason = allDetections.map((d) => `${d.ruleId}: ${d.description}`).join("; ");
      } else if (mode === "redact") {
        action = "REDACTED";
        allowed = true;
      } else {
        action = "LOGGED";
        allowed = true;
      }
    }

    const latencyMs = Date.now() - startMs;
    const eventId = `gr-${randomUUID()}`;
    const highestSeverity = getHighestSeverity(allDetections);

    const previewSource =
      req.prompt ||
      req.messages?.[req.messages.length - 1]?.content ||
      req.responseText ||
      "";
    const preview = previewSource.slice(0, 120);

    const event: GuardrailEvent = {
      id: eventId,
      timestamp: new Date().toISOString(),
      workflowId: req.workflowId,
      endpoint: req.endpoint,
      actorId: req.actorId,
      policyMode: mode,
      action,
      latencyMs,
      detectionCount: allDetections.length,
      highestSeverity,
      categories: Array.from(new Set(allDetections.map((d) => d.category))),
      detections: allDetections.map((d) => ({
        ruleId: d.ruleId,
        category: d.category,
        severity: d.severity,
        direction: d.direction,
        description: d.description,
      })),
      preview,
    };

    await guardrailStore.recordEvent(event);

    if (allDetections.length > 0) {
      await logAuditEvent(`GUARDRAIL_${action}`, req.actorId, req.workflowId, {
        eventId,
        endpoint: req.endpoint,
        policyMode: mode,
        highestSeverity,
        detectionCount: allDetections.length,
      });
    }

    return {
      eventId,
      workflowId: req.workflowId,
      endpoint: req.endpoint,
      policyMode: mode,
      action,
      allowed,
      latencyMs,
      detections: allDetections,
      sanitizedPrompt,
      sanitizedMessages,
      sanitizedToolCalls,
      sanitizedResponse,
      blockReason,
    };
  }
}

export const guardrailPolicyEngine = new GuardrailPolicyEngine();
