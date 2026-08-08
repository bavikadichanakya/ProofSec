import { prisma } from "@/lib/prisma";

export async function logAuditEvent(
  action: string,
  actorId: string,
  organizationId: string,
  details?: Record<string, any>,
  ipAddress?: string
) {
  try {
    await prisma.auditEvent.create({
      data: {
        action,
        actorId,
        organizationId,
        details: details ? JSON.stringify(details) : null,
        ipAddress
      }
    });
  } catch (error) {
    console.error("Failed to write audit event:", error);
  }
}
