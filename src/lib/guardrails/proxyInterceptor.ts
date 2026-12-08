import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { CircuitBreaker, fetchWithTimeout } from "@/lib/resilience/circuitBreaker";
import { guardrailPolicyEngine } from "./policyEngine";
import { GuardrailDecision, InterceptRequest } from "./types";

const upstreamBreaker = new CircuitBreaker({
  name: "guardrail-upstream-proxy",
  failureThreshold: 5,
  resetTimeoutMs: 30_000,
});

/**
 * Intercepts an LLM/agent API request, enforces inbound guardrails,
 * optionally forwards to an upstream LLM endpoint with timeout & circuit breaker,
 * and enforces outbound response guardrails.
 */
export async function interceptAndProxy(req: InterceptRequest): Promise<GuardrailDecision> {
  const startMs = Date.now();
  const inboundDecision = await guardrailPolicyEngine.evaluateInbound(req);

  if (!inboundDecision.allowed) {
    return inboundDecision;
  }

  const upstreamUrl = req.upstreamUrl ?? getEnv().GUARDRAIL_UPSTREAM_URL;
  if (!upstreamUrl) {
    return inboundDecision;
  }

  try {
    const payload = {
      prompt: inboundDecision.sanitizedPrompt ?? req.prompt,
      messages: inboundDecision.sanitizedMessages ?? req.messages,
      tool_calls: inboundDecision.sanitizedToolCalls ?? req.toolCalls,
    };

    const upstreamRes = await upstreamBreaker.execute(() =>
      fetchWithTimeout(
        upstreamUrl,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        getEnv().GUARDRAIL_TIMEOUT_MS
      )
    );

    const rawText = await upstreamRes.text();
    let responseText = rawText;
    try {
      const parsed = JSON.parse(rawText) as {
        choices?: Array<{ message?: { content?: string } }>;
        response?: string;
        output?: string;
      };
      responseText =
        parsed.choices?.[0]?.message?.content ?? parsed.response ?? parsed.output ?? rawText;
    } catch {
      // Plain-text upstream response
    }

    const outboundDecision = await guardrailPolicyEngine.evaluateInbound({
      workflowId: req.workflowId,
      endpoint: req.endpoint,
      actorId: req.actorId,
      responseText,
      modeOverride: req.modeOverride,
    });

    return {
      ...outboundDecision,
      latencyMs: Date.now() - startMs,
      sanitizedPrompt: inboundDecision.sanitizedPrompt,
      sanitizedMessages: inboundDecision.sanitizedMessages,
      sanitizedToolCalls: inboundDecision.sanitizedToolCalls,
      detections: [...inboundDecision.detections, ...outboundDecision.detections],
      upstreamStatus: upstreamRes.status,
    };
  } catch (error) {
    logger.error("Guardrail upstream proxy call failed", error, {
      workflowId: req.workflowId,
      upstreamUrl,
    });
    throw error;
  }
}
