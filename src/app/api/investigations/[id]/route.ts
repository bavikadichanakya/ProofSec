import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireInvestigationAccess } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;

    // Authorization: verify user's org owns this investigation
    const accessError = await requireInvestigationAccess(id, auth.organizationIds);
    if (accessError) return accessError;

    const investigation = await prisma.investigation.findUnique({
      where: { id },
      include: {
        scans: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: {
            occurrences: {
              include: {
                finding: {
                  include: { analysis: true },
                },
                evidence: true,
              },
            },
          },
        },
      },
    });

    if (!investigation) {
      return NextResponse.json({ error: "Investigation not found" }, { status: 404 });
    }

    // Return early if no scans yet (still running, queued, or failed before scan was created)
    const scan = investigation.scans[0];
    if (!scan) {
      return NextResponse.json({
        status: investigation.status,
        failedStage: (investigation as any).failedStage || null,
        failureReason: (investigation as any).failureReason || null,
        issues: [],
        events: [],
        metrics: { filesScanned: 0, findings: 0, pipelineDuration: 0 },
      });
    }

    // Map Prisma models to UI expected format
    const issues = scan.occurrences.map((occ) => {
      const finding = occ.finding;
      const analysis = finding.analysis[0] || {};
      const evidence = occ.evidence[0] || {};

      let parsedDataFlow: any[] = [];
      try {
        if (evidence.dataFlowJson) {
          parsedDataFlow = JSON.parse(evidence.dataFlowJson);
        }
      } catch (_) {}

      return {
        metadata: {
          title: finding.title,
          severity: finding.severity,
          cwe: finding.cweId || "CWE-Unknown",
        },
        deterministic: {
          file: occ.filePath,
          lineNumber: occ.lineNumber,
          dataFlow: parsedDataFlow,
          trace: [
            {
              startLine: occ.lineNumber,
              highlightLine: occ.lineNumber,
              codeSnippet: evidence.unsafeCode || "// No code snippet",
            },
          ],
        },
        aiAnalysis: {
          semanticExplanation:
            finding.description || "No semantic explanation available.",
          remediation: {
            currentCode: evidence.unsafeCode || "N/A",
            secureReplacement: evidence.safeCode || "N/A",
            rationale: (analysis as any).rootCause || "N/A",
          },
          engineeringRootCause: (analysis as any).rootCause || "N/A",
          attackPath:
            (analysis as any).attackScenario
              ? [{ action: (analysis as any).attackScenario }]
              : [],
          impact: (analysis as any).impact || "N/A",
        },
        evidence: {
          status: "VERIFIED",
          detectionMethod: evidence.detectionMethod || "HYBRID",
        },
      };
    });

    const pipelineDuration =
      scan.completedAt
        ? new Date(scan.completedAt).getTime() - new Date(scan.createdAt).getTime()
        : 0;

    const metrics = {
      filesScanned: scan.filesAnalyzed || 0,
      findings: issues.length,
      pipelineDuration,
    };

    return NextResponse.json({
      status: investigation.status,
      issues,
      events: [],
      metrics,
    });
  } catch (error: any) {
    console.error(
      JSON.stringify({
        route: "GET /api/investigations/[id]",
        userId: auth.userId,
        message: error.message || "Internal server error",
        stack: error.stack,
        executionStage: "get_investigation",
      })
    );
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;

    // Authorization: verify user's org owns this investigation
    const accessError = await requireInvestigationAccess(id, auth.organizationIds);
    if (accessError) return accessError;

    await prisma.investigation.delete({ where: { id } });

    console.log(
      JSON.stringify({
        route: "DELETE /api/investigations/[id]",
        userId: auth.userId,
        investigationId: id,
        message: "Investigation deleted",
      })
    );

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error(
      JSON.stringify({
        route: "DELETE /api/investigations/[id]",
        userId: auth.userId,
        message: error.message || "Internal server error",
        stack: error.stack,
        executionStage: "delete_investigation",
      })
    );
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
