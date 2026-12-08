import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/server";
import { Prisma } from "@prisma/client";

export async function GET(req: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const severity = searchParams.get('severity') || 'all';
    
    // Base filter: only findings in repos the user has access to
    let whereClause: Prisma.FindingWhereInput = {
      occurrences: {
        some: {
          scan: {
            repository: {
              organizationId: { in: auth.organizationIds }
            }
          }
        }
      }
    };
    
    if (search) {
      whereClause.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { cweId: { contains: search, mode: 'insensitive' } }
      ];
    }
    
    if (severity !== 'all') {
      whereClause.severity = severity.toUpperCase() as any;
    }

    // Fetch findings
    const findings = await prisma.finding.findMany({
      where: whereClause,
      include: {
        occurrences: {
          include: {
            scan: {
              include: {
                repository: true,
                investigation: true
              }
            }
          },
          take: 1
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: 100
    });

    return NextResponse.json({
      success: true,
      findings: findings.map((f: any) => {
        const primaryOccurrence = f.occurrences[0];
        return {
          id: f.id,
          title: f.title,
          severity: f.severity,
          cweId: f.cweId,
          description: f.description,
          createdAt: f.createdAt,
          repository: primaryOccurrence?.scan?.repository ? {
            id: primaryOccurrence.scan.repository.id,
            owner: primaryOccurrence.scan.repository.owner,
            name: primaryOccurrence.scan.repository.name
          } : null,
          investigationId: primaryOccurrence?.scan?.investigationId || null
        };
      })
    });
  } catch (error: any) {
    console.error("Findings API Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
