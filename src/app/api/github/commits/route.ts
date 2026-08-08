import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { listCommits } from "@/lib/github/commits";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();

    const { data: { session } } = await supabase.auth.getSession();

    if (!session?.provider_token) {
      return NextResponse.json({ error: "No GitHub token found in session." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const owner = searchParams.get("owner");
    const repo = searchParams.get("repo");
    const sha = searchParams.get("sha") || undefined;

    if (!owner || !repo) {
      return NextResponse.json({ error: "Missing owner or repo" }, { status: 400 });
    }

    const commits = await listCommits(session.provider_token, owner, repo, sha);
    return NextResponse.json(commits);
  } catch (error: any) {
    console.error(JSON.stringify({
      route: "/api/github/commits",
      message: error.message || "Internal server error",
      stack: error.stack,
      executionStage: "fetch_commits"
    }));
    return NextResponse.json({
      error: error.message || "Internal server error",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    }, { status: 500 });
  }
}
