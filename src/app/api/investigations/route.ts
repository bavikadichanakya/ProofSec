import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/server";
import { Prisma, ScanStatus } from "@prisma/client";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "all";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20", 10)));
    const skip = (page - 1) * limit;

    // Base filter: only investigations in orgs the user belongs to
    let whereClause: Prisma.InvestigationWhereInput = {
      repository: { organizationId: { in: auth.organizationIds } },
    };

    if (search) {
      whereClause = {
        ...whereClause,
        OR: [
          { repository: { name: { contains: search, mode: "insensitive" } } },
          { commit: { sha: { contains: search, mode: "insensitive" } } },
        ],
      };
    }

    if (status !== "all") {
      whereClause.status = status.toUpperCase() as ScanStatus;
    }

    const [investigations, total] = await Promise.all([
      prisma.investigation.findMany({
        where: whereClause,
        include: {
          repository: true,
          branch: true,
          commit: { include: { branch: true } },
          scans: {
            orderBy: { createdAt: "desc" },
            take: 1,
            include: {
              occurrences: {
                where: { status: "OPEN" },
                include: { finding: { select: { severity: true } } },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.investigation.count({ where: whereClause }),
    ]);

    const mappedInvestigations = investigations.map((inv) => {
      const latestScan = inv.scans[0] || null;
      return {
        ...inv,
        occurrences: latestScan?.occurrences || [],
        securityScore: latestScan?.securityScore ?? null,
        completedAt: latestScan?.completedAt || null,
      };
    });

    return NextResponse.json({
      investigations: mappedInvestigations,
      pagination: {
        total,
        pages: Math.ceil(total / limit),
        page,
        limit,
      },
    });
  } catch (error: any) {
    console.error(
      JSON.stringify({
        route: "/api/investigations",
        userId: auth.userId,
        message: error.message || "Internal server error",
        stack: error.stack,
        executionStage: "list_investigations",
      })
    );
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
