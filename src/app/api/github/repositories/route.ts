import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { listRepositories } from "@/lib/github/repositories";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();

    const { data: { session } } = await supabase.auth.getSession();

    if (!session?.provider_token) {
      return NextResponse.json({ error: "No GitHub token found in session." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const perPage = parseInt(searchParams.get("per_page") || "100", 10);

    const repos = await listRepositories(session.provider_token, perPage, page);
    return NextResponse.json(repos);
  } catch (error: any) {
    console.error(JSON.stringify({
      route: "/api/github/repositories",
      message: error.message || "Internal server error",
      stack: error.stack,
      executionStage: "fetch_repositories"
    }));
    return NextResponse.json({
      error: error.message || "Internal server error",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    }, { status: 500 });
  }
}
