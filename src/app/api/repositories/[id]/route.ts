import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/server";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    
    const repository = await prisma.repository.findUnique({
      where: { id },
      include: {
        branches: {
          orderBy: { createdAt: "desc" }
        },
        scans: {
          orderBy: { createdAt: "desc" },
          take: 2, // Take latest 2 scans to calculate trend
          include: {
            commit: true,
            occurrences: {
              where: { status: "OPEN" },
              include: {
                finding: true
              }
            }
          }
        }
      }
    });

    if (!repository || !auth.organizationIds.includes(repository.organizationId)) {
      return NextResponse.json({ error: "Repository not found" }, { status: 404 });
    }

    const commits = await prisma.commit.findMany({
      where: { branch: { repositoryId: id } },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        branch: true,
        scans: {
          include: {
            occurrences: {
              where: { status: "OPEN" },
              include: { finding: true }
            }
          }
        }
      }
    });

    const repositoryWithCommits = {
      ...repository,
      commits
    };

    // Calculate Health Metrics
    let latestScan = repository.scans[0] || null;
    let previousScan = repository.scans[1] || null;

    let health = {
      score: latestScan?.securityScore || 100,
      trend: "stable",
      trendPoints: 0,
      lastScanAt: latestScan?.completedAt || latestScan?.createdAt || null,
      target: latestScan ? `${latestScan.commit.branchId.slice(0,6)} @ ${latestScan.commit.sha.substring(0, 7)}` : null,
      severities: {
        critical: 0,
        high: 0,
        medium: 0,
        low: 0
      },
      recentFindings: [] as any[]
    };

    if (latestScan) {
      latestScan.occurrences.forEach(occ => {
        const sev = occ.finding.severity.toLowerCase() as keyof typeof health.severities;
        if (health.severities[sev] !== undefined) {
          health.severities[sev]++;
        }
      });
      
      health.recentFindings = latestScan.occurrences.slice(0, 5).map(occ => ({
        id: occ.id,
        title: occ.finding.title,
        severity: occ.finding.severity,
        filePath: occ.filePath
      }));
    }

    if (latestScan && previousScan) {
      const prevScore = previousScan.securityScore || 100;
      const currentScore = latestScan.securityScore || 100;
      health.trendPoints = currentScore - prevScore;
      if (health.trendPoints > 0) health.trend = "improving";
      else if (health.trendPoints < 0) health.trend = "degrading";
    }

    return NextResponse.json({ 
      repository: repositoryWithCommits,
      health
    });
  } catch (error: any) {
    console.error(JSON.stringify({
      route: "/api/repositories/[id]",
      message: error.message || "Internal server error",
      stack: error.stack,
      executionStage: "get_repository_details"
    }));
    return NextResponse.json({
      error: error.message || "Internal server error",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    }, { status: 500 });
  }
}
