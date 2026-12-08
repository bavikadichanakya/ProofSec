import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";



export async function GET(request: Request) {
  try {
    const supabase = await createClient();

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get the user's organization
    const member = await prisma.organizationMember.findFirst({
      where: { userId: session.user.id }
    });

    if (!member) {
      return NextResponse.json({ repositories: [] });
    }

    // Fetch the connected repositories
    const repositories = await prisma.repository.findMany({
      where: { organizationId: member.organizationId },
      orderBy: { updatedAt: "desc" }
    });

    return NextResponse.json({ repositories });
  } catch (error: any) {
    console.error(JSON.stringify({
      route: "/api/repositories",
      message: error.message || "Internal server error",
      stack: error.stack,
      executionStage: "list_repositories"
    }));
    return NextResponse.json({
      error: error.message || "Internal server error",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    }, { status: 500 });
  }
}
