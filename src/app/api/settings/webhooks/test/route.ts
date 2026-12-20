import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { logAuditEvent } from "@/lib/security/audit";
import { isSafeWebhookUrl } from "@/lib/security/urlValidation";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { webhookId } = await req.json();
    if (!webhookId) return NextResponse.json({ error: "Webhook ID is required" }, { status: 400 });

    const member = await prisma.organizationMember.findFirst({
      where: { userId: user.id }
    });
    
    if (!member) return NextResponse.json({ error: "No organization found" }, { status: 400 });

    const isAllowed = await checkRateLimit({
      key: user.id,
      action: "test_webhook",
      limit: 10,
      windowMs: 60 * 1000 // 10 per minute
    });

    if (!isAllowed) {
      return NextResponse.json({ error: "Rate limit exceeded. Try again later." }, { status: 429 });
    }

    const webhook = await prisma.webhook.findFirst({
      where: { id: webhookId, organizationId: member.organizationId }
    });
    
    if (!webhook) return NextResponse.json({ error: "Webhook not found" }, { status: 404 });

    if (!isSafeWebhookUrl(webhook.url)) {
      return NextResponse.json({ error: "Unsafe webhook target URL" }, { status: 400 });
    }

    // Send a test payload
    const testPayload = {
      event: "test",
      message: "This is a test notification from ProofSec XAI.",
      timestamp: new Date().toISOString()
    };

    let deliveryStatus = "failed";
    let isSuccess = false;
    let responseCode: number | null = null;
    let responseBody: string | null = null;
    let durationMs: number | null = null;

    const payloadString = JSON.stringify(testPayload);
    const signature = webhook.secret 
      ? crypto.createHmac("sha256", webhook.secret).update(payloadString).digest("hex")
      : "";

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const startTime = Date.now();

    try {
      const response = await fetch(webhook.url, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(signature && { "X-ProofSec-Signature": signature })
        },
        body: payloadString,
        signal: controller.signal
      });
      
      durationMs = Date.now() - startTime;
      responseCode = response.status;
      try {
        responseBody = await response.text();
        responseBody = responseBody.slice(0, 1000); // Truncate to 1000 chars
      } catch (e) {
        responseBody = "Failed to read response body";
      }

      if (response.ok) {
        deliveryStatus = "success";
        isSuccess = true;
      }
    } catch (err: any) {
      durationMs = Date.now() - startTime;
      responseBody = err.message || "Fetch failed entirely (timeout or network error)";
    } finally {
      clearTimeout(timeoutId);
    }

    // Update webhook status
    await prisma.webhook.update({
      where: { id: webhookId },
      data: {
        lastDeliveryAt: new Date(),
        lastDeliveryStatus: deliveryStatus,
        lastResponseCode: responseCode,
        lastResponseBody: responseBody,
        lastDurationMs: durationMs,
        failureCount: isSuccess ? 0 : { increment: 1 }
      }
    });

    await logAuditEvent(
      isSuccess ? "WEBHOOK_SUCCESS" : "WEBHOOK_FAILED", 
      user.id, 
      member.organizationId, 
      { webhookId, url: webhook.url, responseCode }
    );

    if (!isSuccess) {
      return NextResponse.json({ error: "Failed to deliver payload", success: false }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
