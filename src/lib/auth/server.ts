/**
 * Server-side authentication and authorization helpers.
 * Used by all API routes to enforce consistent access control.
 */

import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { getEnv } from "@/lib/env";
import crypto from "crypto";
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

function timingSafeTokenMatch(provided: string, expected: string): boolean {
  const providedDigest = crypto.createHash("sha256").update(provided, "utf8").digest();
  const expectedDigest = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(providedDigest, expectedDigest);
}

/**
 * Authenticates the current request and verifies the user has OWNER or ADMIN role
 * in at least one organization.
 */
export async function requireAdmin(): Promise<AuthResult> {
  const auth = await requireAuth();
  if (!auth.ok) return auth;

  const adminMembership = await prisma.organizationMember.findFirst({
    where: {
      userId: auth.userId,
      role: { in: ["OWNER", "ADMIN"] },
    },
    select: { organizationId: true },
  });

  if (!adminMembership) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: Admin or Owner role required" },
        { status: 403 }
      ),
    };
  }

  return auth;
}

/**
 * Authorizes either a bearer API_SECRET_TOKEN / x-api-key (for CLI & service-to-service
 * traffic) or a standard Supabase user session. When neither API_SECRET_TOKEN nor
 * Supabase is configured in local/offline dev mode, allows local requests cleanly.
 */
export async function requireApiOrSessionAuth(req: Request): Promise<AuthResult> {
  const env = getEnv();
  const authHeader = req.headers.get("authorization") || "";
  const apiKeyHeader = req.headers.get("x-api-key") || "";

  if (env.API_SECRET_TOKEN) {
    if (
      timingSafeTokenMatch(authHeader, `Bearer ${env.API_SECRET_TOKEN}`) ||
      timingSafeTokenMatch(apiKeyHeader, env.API_SECRET_TOKEN)
    ) {
      return {
        ok: true,
        userId: "api-token-principal",
        organizationId: "default-org",
        organizationIds: ["default-org"],
      };
    }
  }

  if (env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return requireAuth();
  }

  if (env.API_SECRET_TOKEN) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return {
    ok: true,
    userId: "local-dev-principal",
    organizationId: "default-org",
    organizationIds: ["default-org"],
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
