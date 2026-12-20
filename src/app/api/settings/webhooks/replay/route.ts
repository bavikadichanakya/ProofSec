import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
import { getLoggerWithCorrelation } from '@/lib/logger';
import { isSafeWebhookUrl } from '@/lib/security/urlValidation';

export async function POST(req: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const { webhookId } = await req.json();
    const correlationId = crypto.randomUUID();
    const logger = getLoggerWithCorrelation(correlationId, { webhookId });

    if (!webhookId) return NextResponse.json({ error: 'Missing webhookId' }, { status: 400 });

    const webhook = await prisma.webhook.findFirst({
      where: {
        id: webhookId,
        organizationId: { in: auth.organizationIds }
      }
    });

    if (!webhook) {
      return NextResponse.json({ error: 'Webhook not found' }, { status: 404 });
    }

    if (!isSafeWebhookUrl(webhook.url)) {
      return NextResponse.json({ error: 'Unsafe webhook target URL' }, { status: 400 });
    }

    if (!webhook.lastPayload) {
      return NextResponse.json({ error: 'No previous payload to replay' }, { status: 400 });
    }

    logger.info('Replaying webhook');

    const startTs = Date.now();
    let status: 'success' | 'failed' = 'failed';
    let statusCode: number | null = null;

    try {
      // Re-sign the payload with the current secret (not the historical signature)
      const payloadString = webhook.lastPayload as string;
      const signature = crypto.createHmac('sha256', webhook.secret || '').update(payloadString).digest('hex');

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-ProofSec-Signature': signature,
        'X-ProofSec-Event': 'replay',
      };

      const res = await fetch(webhook.url, {
        method: 'POST',
        headers,
        body: payloadString,
      });

      statusCode = res.status;
      status = res.ok ? 'success' : 'failed';
      logger.info(`Webhook replay finished with status ${status} and code ${statusCode}`);
    } catch (e: any) {
      logger.error('Webhook replay failed', e);
    }

    const durationMs = Date.now() - startTs;

    await prisma.webhook.update({
      where: { id: webhook.id },
      data: {
        lastDeliveryAt: new Date(),
        lastDeliveryStatus: status,
        lastResponseCode: statusCode,
        lastDurationMs: durationMs,
        failureCount: status === 'failed' ? { increment: 1 } : 0,
      }
    });

    return NextResponse.json({ success: true, status, statusCode, durationMs });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
