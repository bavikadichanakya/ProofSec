import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { logAuditEvent } from "@/lib/security/audit";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const member = await prisma.organizationMember.findFirst({
      where: { userId: user.id },
      include: { organization: true }
    });
    
    if (!member) return NextResponse.json({ error: "No organization found" }, { status: 400 });

    const apiKeys = await prisma.apiKey.findMany({
      where: { organizationId: member.organizationId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        lastFour: true,
        organizationId: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });

    return NextResponse.json({ apiKeys });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { name } = await req.json();
    if (!name) return NextResponse.json({ error: "Name is required" }, { status: 400 });

    const member = await prisma.organizationMember.findFirst({
      where: { userId: user.id }
    });
    
    if (!member) return NextResponse.json({ error: "No organization found" }, { status: 400 });

    const isAllowed = await checkRateLimit({
      key: user.id,
      action: "create_api_key",
      limit: 10,
      windowMs: 60 * 60 * 1000
    });

    if (!isAllowed) {
      return NextResponse.json({ error: "Rate limit exceeded. Try again later." }, { status: 429 });
    }

    // Generate a secure API Key
    const plainTextKey = "psx_" + crypto.randomBytes(24).toString("hex");
    const hashedKey = crypto.createHash("sha256").update(plainTextKey).digest("hex");
    const lastFour = plainTextKey.slice(-4);

    const apiKey = await prisma.apiKey.create({
      data: {
        name,
        hashedKey,
        lastFour,
        organizationId: member.organizationId
      }
    });

    await logAuditEvent("API_KEY_CREATED", user.id, member.organizationId, { apiKeyId: apiKey.id, name: apiKey.name });

    // Return the plain text key ONLY once
    return NextResponse.json({ success: true, plainTextKey });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    
    if (!id) return NextResponse.json({ error: "ID is required" }, { status: 400 });

    const member = await prisma.organizationMember.findFirst({
      where: { userId: user.id }
    });
    
    if (!member) return NextResponse.json({ error: "No organization found" }, { status: 400 });

    const existingKey = await prisma.apiKey.findFirst({
      where: { id, organizationId: member.organizationId }
    });

    if (!existingKey) return NextResponse.json({ error: "API key not found" }, { status: 404 });

    await prisma.apiKey.delete({
      where: { id }
    });

    await logAuditEvent("API_KEY_REVOKED", user.id, member.organizationId, { apiKeyId: existingKey.id, name: existingKey.name });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
