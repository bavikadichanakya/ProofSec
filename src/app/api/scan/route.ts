import { NextResponse } from "next/server";
import { TelemetryRecorder } from "../../../lib/security/telemetry/TelemetryRecorder";
import { AnalysisContext } from "../../../lib/security/context/AnalysisContext";
import { WorkspaceManager } from "../../../lib/security/orchestrator/WorkspaceManager";
import { PipelineFactory } from "../../../lib/security/orchestrator/PipelineFactory";
import { MetricsAggregator } from "../../../lib/security/telemetry/MetricsAggregator";
import { env } from "../../../lib/env";
import { logger } from "../../../lib/logger";

// Simple in-memory rate limiter (For demonstration/patching purposes)
const RATE_LIMIT_WINDOW_MS = 60000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 10;
const requestCounts = new Map<string, { count: number, resetTime: number }>();

function checkRateLimit(ip: string) {
  const now = Date.now();
  let record = requestCounts.get(ip);
  if (!record || now > record.resetTime) {
    record = { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS };
    requestCounts.set(ip, record);
    return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - 1, reset: record.resetTime };
  }
  if (record.count >= MAX_REQUESTS_PER_WINDOW) {
    return { allowed: false, remaining: 0, reset: record.resetTime };
  }
  record.count++;
  return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - record.count, reset: record.resetTime };
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for") || "unknown";
  const rateLimit = checkRateLimit(ip);
  
  const headers = {
    'X-RateLimit-Limit': String(MAX_REQUESTS_PER_WINDOW),
    'X-RateLimit-Remaining': String(rateLimit.remaining),
    'X-RateLimit-Reset': String(rateLimit.reset)
  };

  if (!rateLimit.allowed) {
    logger.warn(`Rate limit exceeded for IP: ${ip}`);
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers });
  }

  const authHeader = req.headers.get("authorization");
  if (env.API_SECRET_TOKEN && authHeader !== `Bearer ${env.API_SECRET_TOKEN}`) {
    logger.warn(`Unauthorized scan attempt from IP: ${ip}`);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  }

  const workspaceManager = new WorkspaceManager();

  try {
    const bodyText = await req.text();
    if (!bodyText) {
      return NextResponse.json({ error: "Empty request body" }, { status: 400, headers });
    }
    
    const body = JSON.parse(bodyText);
    const { code, language = "javascript", bucket_path, fileName } = body;

    // Strict Input Validation
    if (!code && !bucket_path) {
      return NextResponse.json({ error: "Validation Error: 'code' or 'bucket_path' is required" }, { status: 400, headers });
    }
    if (code && typeof code !== "string") {
      return NextResponse.json({ error: "Validation Error: 'code' must be a string" }, { status: 400, headers });
    }
    if (bucket_path && typeof bucket_path !== "string") {
      return NextResponse.json({ error: "Validation Error: 'bucket_path' must be a string" }, { status: 400, headers });
    }
    if (fileName && typeof fileName !== "string") {
      return NextResponse.json({ error: "Validation Error: 'fileName' must be a string" }, { status: 400, headers });
    }

    logger.info("Starting security scan", { ip, language, hasCode: !!code, hasBucket: !!bucket_path });

    const enforcedBucketName = "uploads";

    const { targetPath, originalFileName } = await workspaceManager.setupWorkspace(
      code, language, bucket_path, enforcedBucketName, fileName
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
      duration: metrics.pipelineDuration 
    });

    return NextResponse.json({
      success: true,
      data: {
        issues: finalContext.canonicalFindings,
        metrics: metrics
      },
      events: finalContext.scanEvents,
      errors: finalContext.errors.map(e => ({ stage: e.stage, message: e.error.message })) // Sanitize internal error traces
    }, { status: 200, headers });

  } catch (error: any) {
    console.error(JSON.stringify({
      route: "/api/scan",
      message: error.message || "Internal server error",
      stack: error.stack,
      executionStage: "run_scan"
    }));
    return NextResponse.json({
      error: error.message || "Internal server error",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    }, { status: 500 });
  } finally {
    // Disk leak prevention (Awaited cleanup)
    await workspaceManager.cleanup().catch(err => {
      logger.error("Failed to cleanup workspace manager resources", err);
    });
  }
}
