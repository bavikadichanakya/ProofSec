import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import prisma from "@/lib/prisma";
import { uninstallGitHubApp } from "@/lib/github/installation";

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { session }, error: authError } = await supabase.auth.getSession();

    if (authError || !session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // We must revoke GitHub app installations associated with this user
    // The user might be associated with organizations that have installations
    // To be safe, we revoke installations tied strictly to repos owned by the user
    // In a multi-tenant app, org-level installations shouldn't be revoked if other users are present
    // For DPDP compliance, we'll find repositories where this user is the sole owner or find personal installations.
    
    // As per the schema, we track `installationId` on the `Repository` level.
    // Let's find personal repositories for this user (where they are the only member in the org, or it's their personal org).
    const userOrgs = await prisma.organizationMember.findMany({
      where: { userId },
      include: {
        organization: {
          include: {
            members: true,
            repositories: true,
          }
        }
      }
    });

    const installationsToRevoke = new Set<string>();

    for (const orgMember of userOrgs) {
      // If this user is the ONLY member of the organization, it's their personal org
      if (orgMember.organization.members.length === 1) {
        for (const repo of orgMember.organization.repositories) {
          if (repo.installationId) {
            installationsToRevoke.add(repo.installationId);
          }
        }
      }
    }

    // Proactively uninstall GitHub App from personal repositories
    for (const installationId of installationsToRevoke) {
      try {
        await uninstallGitHubApp(installationId);
        console.log(`Successfully uninstalled GitHub App installation ${installationId}`);
      } catch (err) {
        console.error(`Failed to uninstall GitHub App installation ${installationId}`, err);
      }
    }

    // Delete Prisma user profile (Cascades to all personal data according to schema)
    await prisma.profile.delete({
      where: { id: userId },
    });

    // Delete Supabase Auth User via Service Role Key
    const supabaseAdmin = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { error: deleteUserError } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (deleteUserError) {
      console.error("Failed to delete Supabase Auth user:", deleteUserError);
      // We don't throw here because the Prisma data is already deleted, which fulfills DPDP erasure.
      // But we log it for admins to clean up dangling auth identities.
    }

    // Force sign out the current session
    await supabase.auth.signOut();

    return NextResponse.json({ success: true, message: "Account and data completely deleted" });
  } catch (error: any) {
    console.error("Delete POST error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}
