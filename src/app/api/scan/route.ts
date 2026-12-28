import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { TelemetryRecorder } from "../../../lib/security/telemetry/TelemetryRecorder";
import { AnalysisContext } from "../../../lib/security/context/AnalysisContext";
import { WorkspaceManager } from "../../../lib/security/orchestrator/WorkspaceManager";
import { PipelineFactory } from "../../../lib/security/orchestrator/PipelineFactory";
import { MetricsAggregator } from "../../../lib/security/telemetry/MetricsAggregator";
import { checkRateLimitWithResult } from "../../../lib/security/rateLimit";
import { getTrustedClientIp } from "../../../lib/security/net/clientIp";
import { PayloadTooLargeError, readRequestTextWithLimit } from "../../../lib/security/net/bodyLimit";
import { getEnv } from "../../../lib/env";
import { logger } from "../../../lib/logger";

const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 10;
const MAX_SCAN_BODY_BYTES = 2 * 1024 * 1024; // 2 MB inline payload limit

const ScanRequestSchema = z
  .object({
    code: z.string().min(1).max(MAX_SCAN_BODY_BYTES).optional(),
    language: z.string().min(1).max(32).default("javascript"),
    bucket_path: z
      .string()
      .min(1)
      .max(512)
      .refine((p) => !p.includes("..") && !p.includes("\0"), {
        message: "Invalid bucket_path",
      })
      .optional(),
    fileName: z.string().min(1).max(255).optional(),
  })
  .refine((data) => Boolean(data.code || data.bucket_path), {
    message: "Either 'code' or 'bucket_path' is required",
  });

export async function POST(req: Request) {
  const ip = getTrustedClientIp(req);
  const rateLimit = await checkRateLimitWithResult({
    key: ip,
    action: "api_scan",
    limit: MAX_REQUESTS_PER_WINDOW,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });

  const headers = {
    "X-RateLimit-Limit": String(MAX_REQUESTS_PER_WINDOW),
    "X-RateLimit-Remaining": String(rateLimit.remaining),
    "X-RateLimit-Reset": String(rateLimit.reset),
  };

  if (!rateLimit.allowed) {
    logger.warn("Rate limit exceeded for scan endpoint", { ip });
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers });
  }

  const env = getEnv();
  if (env.NODE_ENV === "production" && !env.API_SECRET_TOKEN) {
    logger.error("API_SECRET_TOKEN is not configured in production");
    return NextResponse.json(
      { error: "Server misconfigured: API_SECRET_TOKEN is required" },
      { status: 503, headers }
    );
  }

  if (env.API_SECRET_TOKEN) {
    const authHeader = req.headers.get("authorization") || "";
    const expectedHeader = `Bearer ${env.API_SECRET_TOKEN}`;
    const providedDigest = crypto.createHash("sha256").update(authHeader, "utf8").digest();
    const expectedDigest = crypto.createHash("sha256").update(expectedHeader, "utf8").digest();
    const isAuthorized = crypto.timingSafeEqual(providedDigest, expectedDigest);

    if (!isAuthorized) {
      logger.warn("Unauthorized scan attempt", { ip });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
    }
  }

  const workspaceManager = new WorkspaceManager();

  try {
    let bodyText: string;
    try {
      bodyText = await readRequestTextWithLimit(req, MAX_SCAN_BODY_BYTES);
    } catch (err) {
      if (err instanceof PayloadTooLargeError) {
        return NextResponse.json({ error: err.message }, { status: 413, headers });
      }
      throw err;
    }

    if (!bodyText) {
      return NextResponse.json({ error: "Empty request body" }, { status: 400, headers });
    }

    let rawBody: unknown;
    try {
      rawBody = JSON.parse(bodyText);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400, headers });
    }

    const parsed = ScanRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation Error",
          details: parsed.error.issues.map((i) => i.message),
        },
        { status: 400, headers }
      );
    }

    const { code, language, bucket_path, fileName } = parsed.data;
    logger.info("Starting security scan", { ip, language, hasCode: !!code, hasBucket: !!bucket_path });

    const enforcedBucketName = "uploads";
    const { targetPath, originalFileName } = await workspaceManager.setupWorkspace(
      code,
      language,
      bucket_path,
      enforcedBucketName,
      fileName
    );

    const telemetry = new TelemetryRecorder();
    const context = new AnalysisContext(targetPath, originalFileName, targetPath);

    const orchestrator = PipelineFactory.createStandardPipeline(telemetry);
    const finalContext = await orchestrator.run(context);

    if (finalContext.canonicalFindings.length === 0) {
      logger.info("Security analysis completed with zero vulnerabilities detected.");
    }

    const metrics = MetricsAggregator.calculateMetrics(finalContext);

    logger.info("Security scan completed", {
      findings: finalContext.canonicalFindings.length,
      duration: metrics.pipelineDuration,
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          issues: finalContext.canonicalFindings,
          metrics,
        },
        events: finalContext.scanEvents,
        errors: finalContext.errors.map((e) => ({ stage: e.stage, message: e.error.message })),
      },
      { status: 200, headers }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error";
    logger.error("Scan route error", error, { route: "/api/scan" });
    return NextResponse.json({ error: message }, { status: 500, headers });
  } finally {
    await workspaceManager.cleanup();
  }
}
