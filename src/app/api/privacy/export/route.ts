import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import prisma from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { session }, error: authError } = await supabase.auth.getSession();

    if (authError || !session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    const [profile, organizations, auditEvents, workflows, consentRecords, grievances] = await Promise.all([
      prisma.profile.findUnique({
        where: { id: userId },
        select: { email: true, username: true, fullName: true, avatarUrl: true, provider: true, createdAt: true },
      }),
      prisma.organizationMember.findMany({
        where: { userId },
        include: { organization: { select: { id: true, name: true, slug: true } } },
      }),
      prisma.auditEvent.findMany({
        where: { actorId: userId },
        select: { action: true, createdAt: true, details: true, ipAddress: true, organizationId: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.workflow.findMany({
        where: { assignedTo: userId },
        select: { findingId: true, status: true, comment: true, createdAt: true },
      }),
      prisma.consentRecord.findMany({
        where: { userId },
        select: { purpose: true, noticeVersion: true, language: true, grantedAt: true, withdrawnAt: true },
        orderBy: { grantedAt: 'desc' },
      }),
      prisma.privacyGrievance.findMany({
        where: { userId },
        select: { subject: true, description: true, status: true, resolution: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const exportData = {
      generatedAt: new Date().toISOString(),
      user: profile,
      organizations: organizations.map(o => ({ ...o.organization, role: o.role })),
      consentRecords,
      grievances,
      auditEvents,
      workflows,
    };

    return new NextResponse(JSON.stringify(exportData, null, 2), {
      status: 200,
      headers: {
        'Content-Disposition': `attachment; filename="proofsec_data_export_${userId}.json"`,
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    console.error("Export GET error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
