import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logger } from "../../../lib/logger";

export async function GET() {
  try {
    // Quick ping to check DB connectivity via Prisma
    await prisma.$queryRaw`SELECT 1`;
    
    return NextResponse.json({ status: "healthy", timestamp: new Date().toISOString() });
  } catch (error: any) {
    logger.error("Health check failed: Database connection issue", error);
    console.error(JSON.stringify({
      route: "/api/health",
      message: error.message || "Internal server error",
      stack: error.stack,
      executionStage: "health_check"
    }));
    return NextResponse.json({ status: "unhealthy", reason: "database_error" }, { status: 503 });
  }
}

