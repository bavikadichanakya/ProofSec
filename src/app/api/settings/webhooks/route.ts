import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { logAuditEvent } from "@/lib/security/audit";
import { isSafeWebhookUrl } from "@/lib/security/urlValidation";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const member = await prisma.organizationMember.findFirst({
      where: { userId: user.id }
    });
    
    if (!member) return NextResponse.json({ error: "No organization found" }, { status: 400 });

    const webhooks = await prisma.webhook.findMany({
      where: { organizationId: member.organizationId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        url: true,
        events: true,
        isActive: true,
        organizationId: true,
        lastDeliveryAt: true,
        lastDeliveryStatus: true,
        lastResponseCode: true,
        lastDurationMs: true,
        failureCount: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ webhooks });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { name, url } = await req.json();
    if (!name || !url) return NextResponse.json({ error: "Name and URL are required" }, { status: 400 });
    
    if (!isSafeWebhookUrl(url)) {
      return NextResponse.json(
        { error: "Webhook URL must use HTTPS and point to a public host" },
        { status: 400 }
      );
    }

    const member = await prisma.organizationMember.findFirst({
      where: { userId: user.id }
    });
    
    if (!member) return NextResponse.json({ error: "No organization found" }, { status: 400 });

    const isAllowed = await checkRateLimit({
      key: user.id,
      action: "create_webhook",
      limit: 10,
      windowMs: 60 * 60 * 1000
    });

    if (!isAllowed) {
      return NextResponse.json({ error: "Rate limit exceeded. Try again later." }, { status: 429 });
    }

    const secret = crypto.randomBytes(32).toString("hex");

    const webhook = await prisma.webhook.create({
      data: {
        name,
        url,
        secret,
        organizationId: member.organizationId
      }
    });

    await logAuditEvent("WEBHOOK_ADDED", user.id, member.organizationId, { webhookId: webhook.id, url: webhook.url });

    return NextResponse.json({ success: true, webhook });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const urlObj = new URL(req.url);
    const id = urlObj.searchParams.get("id");
    
    if (!id) return NextResponse.json({ error: "ID is required" }, { status: 400 });

    const member = await prisma.organizationMember.findFirst({
      where: { userId: user.id }
    });
    
    if (!member) return NextResponse.json({ error: "No organization found" }, { status: 400 });

    const existingWebhook = await prisma.webhook.findFirst({
      where: { id, organizationId: member.organizationId }
    });

    if (!existingWebhook) return NextResponse.json({ error: "Webhook not found" }, { status: 404 });

    await prisma.webhook.delete({
      where: { id }
    });

    await logAuditEvent("WEBHOOK_DELETED", user.id, member.organizationId, { webhookId: existingWebhook.id, url: existingWebhook.url });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
