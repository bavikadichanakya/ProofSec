import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

export interface AuditRecord {
  id: string;
  action: string;
  actorId: string;
  organizationId: string;
  details: Record<string, unknown> | null;
  ipAddress?: string;
  createdAt: string;
}

const MAX_MEMORY_AUDIT_EVENTS = 500;
const recentAuditEvents: AuditRecord[] = [];

export function getRecentAuditEvents(limit = 100): AuditRecord[] {
  return recentAuditEvents.slice(-limit).reverse();
}

export function clearMemoryAuditEvents(): void {
  recentAuditEvents.length = 0;
}

export async function logAuditEvent(
  action: string,
  actorId: string,
  organizationId: string,
  details?: Record<string, unknown>,
  ipAddress?: string
): Promise<void> {
  const entry: AuditRecord = {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    action,
    actorId,
    organizationId,
    details: details ?? null,
    ipAddress,
    createdAt: new Date().toISOString(),
  };

  recentAuditEvents.push(entry);
  if (recentAuditEvents.length > MAX_MEMORY_AUDIT_EVENTS) {
    recentAuditEvents.shift();
  }

  logger.info("Audit event recorded", {
    action,
    actorId,
    organizationId,
    ipAddress,
  });

  if (!process.env.DATABASE_URL) {
    return;
  }

  try {
    await prisma.auditEvent.create({
      data: {
        action,
        actorId,
        organizationId,
        details: details ? JSON.stringify(details) : null,
        ipAddress,
      },
    });
  } catch (error) {
    logger.warn("Failed to persist audit event to database; retained in memory ring buffer", {
      action,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
