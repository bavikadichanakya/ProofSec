import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";



export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const installationId = searchParams.get("installation_id");
  const setupAction = searchParams.get("setup_action");

  if (installationId && setupAction === "install") {
    // 1. Get the current user session
    const supabase = await createClient();

    const { data: { session } } = await supabase.auth.getSession();

    if (!session?.user) {
      // If no session, redirect to login with a pending installation state (advanced)
      // For now, redirect to login
      return NextResponse.redirect(`${origin}/login?error=Session_Missing_For_Install`);
    }

    // 2. Link the installationId to the user's Organization
    // Since Phase 1 created the Organization via trigger, let's find the user's primary organization
    const member = await prisma.organizationMember.findFirst({
      where: { userId: session.user.id },
      include: { organization: true }
    });

    if (member) {
      // In a real enterprise app, an Installation would be a separate model (e.g., `GithubInstallation`)
      // linked to the Organization. For Phase 3, we can sync the repositories here.
      // We will let the webhook handle the actual syncing to keep it event-driven.
      
      // Let's redirect to a success page or back to the investigation dashboard
      return NextResponse.redirect(`${origin}/dashboard/investigate?success=installed`);
    } else {
      return NextResponse.redirect(`${origin}/dashboard/investigate?error=No_Organization_Found`);
    }
  }

  // Handle standard OAuth callback if we are also using this endpoint for user auth
  const code = searchParams.get("code");
  if (code) {
    // We already have auth/callback/route.ts for Supabase Auth, so if this hits, just redirect
    return NextResponse.redirect(`${origin}/dashboard`);
  }

  return NextResponse.redirect(`${origin}/dashboard?error=Invalid_Callback`);
}
