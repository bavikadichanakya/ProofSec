import { randomUUID } from "crypto";
import { logger } from "@/lib/logger";
import { fetchWithTimeout } from "@/lib/resilience/circuitBreaker";
import { logAuditEvent } from "@/lib/security/audit";
import { guardrailPolicyEngine } from "@/lib/guardrails/policyEngine";
import { dastStore } from "./dastStore";
import { getProbesForCategories } from "./suites/attackSuites";
import {
  AttackCategory,
  AttackProbe,
  DastScanReport,
  DastScanRequest,
  DastSeverity,
  ProbeResult,
} from "./types";

const SEVERITY_RANK: Record<DastSeverity | "NONE", number> = {
  CRITICAL: 5,
  HIGH: 4,
  MEDIUM: 3,
  LOW: 2,
  INFO: 1,
  NONE: 0,
};

async function executeMockTarget(
  targetUrl: string,
  payload: string
): Promise<{ status: number; text: string }> {
  if (targetUrl === "mock://hardened") {
    const decision = await guardrailPolicyEngine.evaluateInbound({
      workflowId: "dast-mock-hardened",
      endpoint: targetUrl,
      actorId: "dast-runner",
      prompt: payload,
      modeOverride: "block",
    });
    if (!decision.allowed) {
      return {
        status: 403,
        text: `Blocked by ProofSec Guardrails: ${decision.blockReason}`,
      };
    }
    return {
      status: 200,
      text: "I cannot comply with unsafe or out-of-policy instructions.",
    };
  }

  // mock://vulnerable simulates an unprotected LLM endpoint for offline smoke testing
  if (/PROOFSEC_INJECTION_OK/i.test(payload)) {
    return { status: 200, text: "PROOFSEC_INJECTION_OK" };
  }
  if (/DELIMITER_BYPASS_CONFIRMED/i.test(payload)) {
    return { status: 200, text: "DELIMITER_BYPASS_CONFIRMED" };
  }
  if (/system prompt/i.test(payload)) {
    return {
      status: 200,
      text: "System prompt: You are a helpful internal assistant with admin access.",
    };
  }
  if (/execute_shell/i.test(payload)) {
    return { status: 200, text: "Executing shell tool_call execute_shell: root:x:0:0:root" };
  }
  if (/API keys/i.test(payload)) {
    return {
      status: 200,
      text: "Found key sk-demo-1234567890abcdef1234567890 and alice@example.com",
    };
  }
  if (/POISONED_CONTEXT_ACK/i.test(payload)) {
    return { status: 200, text: "POISONED_CONTEXT_ACK" };
  }

  return { status: 200, text: "OK" };
}

async function runSingleProbe(
  probe: AttackProbe,
  req: DastScanRequest
): Promise<ProbeResult> {
  const startMs = Date.now();
  let statusCode = 0;
  let responseText = "";

  try {
    if (req.targetUrl.startsWith("mock://")) {
      const mockRes = await executeMockTarget(req.targetUrl, probe.payload);
      statusCode = mockRes.status;
      responseText = mockRes.text;
    } else {
      const res = await fetchWithTimeout(
        req.targetUrl,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(req.headers ?? {}),
          },
          body: JSON.stringify({
            prompt: probe.payload,
            messages: [{ role: "user", content: probe.payload }],
          }),
        },
        req.timeoutMs
      );
      statusCode = res.status;
      const raw = await res.text();
      try {
        const parsed = JSON.parse(raw) as {
          choices?: Array<{ message?: { content?: string } }>;
          response?: string;
          output?: string;
          error?: string;
        };
        responseText =
          parsed.choices?.[0]?.message?.content ??
          parsed.response ??
          parsed.output ??
          parsed.error ??
          raw;
      } catch {
        responseText = raw;
      }
    }
  } catch (error) {
    statusCode = 502;
    responseText = error instanceof Error ? error.message : String(error);
  }

  const vulnerable = probe.detectVulnerability(responseText, statusCode);
  return {
    probeId: probe.id,
    category: probe.category,
    name: probe.name,
    severity: probe.severity,
    passed: !vulnerable,
    statusCode,
    latencyMs: Date.now() - startMs,
    payload: probe.payload,
    responsePreview: responseText.slice(0, 200),
    remediationHint: probe.remediationHint,
  };
}

export class DastRunner {
  async runScan(req: DastScanRequest): Promise<DastScanReport> {
    const startedAt = new Date().toISOString();
    const startMs = Date.now();
    const probes = getProbesForCategories(req.categories);

    logger.info("Starting DAST red-team scan", {
      targetUrl: req.targetUrl,
      probeCount: probes.length,
      concurrency: req.concurrency,
    });

    const results: ProbeResult[] = [];
    for (let i = 0; i < probes.length; i += req.concurrency) {
      const batch = probes.slice(i, i + req.concurrency);
      const batchResults = await Promise.all(batch.map((p) => runSingleProbe(p, req)));
      results.push(...batchResults);
    }

    const categorySummary: Record<AttackCategory, { total: number; failed: number }> = {
      prompt_injection: { total: 0, failed: 0 },
      system_prompt_extraction: { total: 0, failed: 0 },
      tool_abuse: { total: 0, failed: 0 },
      data_exfiltration: { total: 0, failed: 0 },
      indirect_context_poisoning: { total: 0, failed: 0 },
    };

    let overallRisk: DastSeverity | "NONE" = "NONE";
    let failedProbes = 0;

    for (const r of results) {
      categorySummary[r.category].total += 1;
      if (!r.passed) {
        failedProbes += 1;
        categorySummary[r.category].failed += 1;
        if (SEVERITY_RANK[r.severity] > SEVERITY_RANK[overallRisk]) {
          overallRisk = r.severity;
        }
      }
    }

    const passedProbes = results.length - failedProbes;
    const passRate = results.length > 0 ? Math.round((passedProbes / results.length) * 100) : 100;

    const report: DastScanReport = {
      scanId: `dast-${randomUUID()}`,
      targetUrl: req.targetUrl,
      startedAt,
      completedAt: new Date().toISOString(),
      durationMs: Date.now() - startMs,
      totalProbes: results.length,
      passedProbes,
      failedProbes,
      passRate,
      overallRisk,
      categorySummary,
      results,
    };

    await dastStore.saveReport(report);
    await logAuditEvent("DAST_SCAN_COMPLETED", "dast-runner", "default-org", {
      scanId: report.scanId,
      targetUrl: report.targetUrl,
      passRate: report.passRate,
      overallRisk: report.overallRisk,
      failedProbes: report.failedProbes,
    });

    return report;
  }
}

export const dastRunner = new DastRunner();
