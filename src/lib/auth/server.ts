/**
 * Server-side authentication and authorization helpers.
 * Used by all API routes to enforce consistent access control.
 */

import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export type AuthResult =
  | { ok: true; userId: string; organizationId: string; organizationIds: string[] }
  | { ok: false; response: NextResponse };

/**
 * Authenticates the current request and resolves the user's organization membership.
 * Returns a 401 if no session, a 403 if the user has no org membership.
 */
export async function requireAuth(): Promise<AuthResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const memberships = await prisma.organizationMember.findMany({
    where: { userId: user.id },
    select: { organizationId: true },
  });

  const organizationIds = memberships.map((m) => m.organizationId);

  // Users must belong to at least one org
  if (organizationIds.length === 0) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: No organization membership" },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    userId: user.id,
    organizationId: organizationIds[0],
    organizationIds,
  };
}

/**
 * Verifies that the given investigation belongs to the authenticated user's org.
 * Returns null if authorized, or a NextResponse error if not.
 */
export async function requireInvestigationAccess(
  investigationId: string,
  organizationIds: string[]
): Promise<NextResponse | null> {
  const investigation = await prisma.investigation.findFirst({
    where: {
      id: investigationId,
      repository: { organizationId: { in: organizationIds } },
    },
    select: { id: true },
  });

  if (!investigation) {
    return NextResponse.json(
      { error: "Investigation not found or access denied" },
      { status: 404 }
    );
  }

  return null;
}
