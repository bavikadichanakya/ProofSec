import { NextResponse } from "next/server";
import { requireApiOrSessionAuth } from "@/lib/auth/server";
import { checkRateLimitWithResult } from "@/lib/security/rateLimit";
import { InterceptRequestSchema } from "@/lib/guardrails/types";
import { interceptAndProxy } from "@/lib/guardrails/proxyInterceptor";
import { logger } from "@/lib/logger";

export async function POST(req: Request) {
  const auth = await requireApiOrSessionAuth(req);
  if (!auth.ok) return auth.response;

  const ip = req.headers.get("x-forwarded-for") || "unknown";
  const rl = await checkRateLimitWithResult({
    key: ip,
    action: "guardrails_intercept",
    limit: 120,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const rawBody = await req.json();
    const parsed = InterceptRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation Error", details: parsed.error.issues },
        { status: 400 }
      );
    }

    const decision = await interceptAndProxy({
      ...parsed.data,
      actorId: parsed.data.actorId === "anonymous" ? auth.userId : parsed.data.actorId,
    });

    const headers = {
      "X-ProofSec-Decision": decision.action,
      "X-ProofSec-Event-Id": decision.eventId,
      "X-ProofSec-Latency-Ms": String(decision.latencyMs),
    };

    const status = decision.allowed ? 200 : 403;
    return NextResponse.json({ success: decision.allowed, decision }, { status, headers });
  } catch (error) {
    logger.error("Guardrail intercept failed", error, { route: "/api/guardrails/intercept" });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}
