import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  let currentStage = "Initializing";
  let requestPayload: any = {};
  
  console.log("[Backend] API /repositories/import called");
  try {
    currentStage = "Authenticating user";
    const supabase = await createClient();

    const { data: { session } } = await supabase.auth.getSession();
    
    console.log("[Backend] Session check:", !!session?.user, session?.user?.id);
    
    if (!session?.user) {
      console.log("[Backend] Unauthorized - no user session");
      return NextResponse.json({ error: "Unauthorized - User session missing" }, { status: 401 });
    }

    currentStage = "Parsing payload";
    requestPayload = await request.json();
    console.log("[Backend] Parsed payload:", requestPayload);
    const { owner, name, isPrivate, defaultBranch, provider, language, githubRepoId } = requestPayload;

    if (!owner || !name) {
      console.log("[Backend] Missing required fields owner or name");
      return NextResponse.json({ error: "Missing repository details (owner or name)" }, { status: 400 });
    }

    currentStage = "Fetching organization";
    // Get the user's organization
    let member = await prisma.organizationMember.findFirst({
      where: { userId: session.user.id },
      include: { organization: true }
    });

    if (!member) {
      console.log("[Backend] No organization member found for user:", session.user.id, "- Ensuring personal organization exists...");
      
      // Ensure Profile exists to satisfy foreign key constraint
      await prisma.profile.upsert({
        where: { id: session.user.id },
        update: {
          email: session.user.email || "unknown@example.com",
        },
        create: {
          id: session.user.id,
          email: session.user.email || "unknown@example.com",
          fullName: session.user.user_metadata?.full_name || session.user.email,
          avatarUrl: session.user.user_metadata?.avatar_url,
        }
      });

      const slug = `personal-${session.user.id}`;
      let newOrg = await prisma.organization.findUnique({ where: { slug } });
      
      if (!newOrg) {
        newOrg = await prisma.organization.create({
          data: {
            name: "Personal Organization",
            slug
          }
        });
      }

      member = await prisma.organizationMember.create({
        data: {
          userId: session.user.id,
          organizationId: newOrg.id,
          role: "OWNER"
        },
        include: { organization: true }
      });
    }
    
    console.log("[Backend] Found user organization:", member.organization.id);

    currentStage = "Fetching/Creating Project";
    // Get or create default project
    let project = await prisma.project.findFirst({
      where: { organizationId: member.organizationId }
    });

    if (!project) {
      project = await prisma.project.create({
        data: {
          name: "Default Project",
          organizationId: member.organizationId
        }
      });
    }

    currentStage = "Fetching/Creating Repository";
    // Find if repo already exists
    let repository = await prisma.repository.findFirst({
      where: { owner, name, organizationId: member.organizationId }
    });

    if (!repository) {
      console.log("[Backend] Creating new repository record...");
      repository = await prisma.repository.create({
        data: {
          organizationId: member.organizationId,
          projectId: project.id,
          name,
          owner,
          isPrivate: isPrivate || false,
          provider: provider || "github",
          defaultBranch: defaultBranch || "main",
          githubRepoId: githubRepoId ? githubRepoId.toString() : null,
          status: "READY"
        }
      });
      console.log("[Backend] Created new repository:", repository.id);
    } else {
      console.log("[Backend] Repository already exists:", repository.id);
    }

    return NextResponse.json({ success: true, repository });
  } catch (error: any) {
    console.error(JSON.stringify({
      route: "/api/repositories/import",
      message: error.message || "Internal server error",
      stack: error.stack,
      executionStage: "import_repository"
    }));
    return NextResponse.json({
      error: error.message || "Internal server error",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    }, { status: 500 });
  }
}
