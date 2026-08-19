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

    const { searchParams } = new URL(req.url);
    const noticeVersion = searchParams.get("noticeVersion");

    if (!noticeVersion) {
      return NextResponse.json({ error: "Missing noticeVersion" }, { status: 400 });
    }

    const consent = await prisma.consentRecord.findFirst({
      where: {
        userId: session.user.id,
        noticeVersion,
        withdrawnAt: null,
      },
      orderBy: { grantedAt: "desc" },
    });

    return NextResponse.json({ consent });
  } catch (error) {
    console.error("Consent GET error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { session }, error: authError } = await supabase.auth.getSession();

    if (authError || !session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { purpose, noticeVersion, language } = body;

    if (!purpose || !noticeVersion) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const ipAddress = req.headers.get("x-forwarded-for") || req.ip || null;
    const userAgent = req.headers.get("user-agent") || null;

    const consent = await prisma.consentRecord.create({
      data: {
        userId: session.user.id,
        purpose,
        noticeVersion,
        language: language || "en",
        ipAddress,
        userAgent,
      },
    });

    return NextResponse.json({ success: true, consent });
  } catch (error) {
    console.error("Consent POST error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
