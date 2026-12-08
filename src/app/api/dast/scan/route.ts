import { NextResponse } from "next/server";
import { requireApiOrSessionAuth } from "@/lib/auth/server";
import { dastRunner } from "@/lib/dast/dastRunner";
import { dastStore } from "@/lib/dast/dastStore";
import { DastScanRequestSchema } from "@/lib/dast/types";
import { logger } from "@/lib/logger";

export async function GET(req: Request) {
  const auth = await requireApiOrSessionAuth(req);
  if (!auth.ok) return auth.response;

  const reports = await dastStore.listReports(25);
  return NextResponse.json({ success: true, reports });
}

export async function POST(req: Request) {
  const auth = await requireApiOrSessionAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await req.json();
    const parsed = DastScanRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation Error", details: parsed.error.issues },
        { status: 400 }
      );
    }

    const report = await dastRunner.runScan(parsed.data);
    return NextResponse.json({ success: true, report });
  } catch (error) {
    logger.error("DAST scan failed", error, { route: "/api/dast/scan" });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}
