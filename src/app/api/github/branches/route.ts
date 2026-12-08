import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { listBranches } from "@/lib/github/branches";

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

    if (!owner || !repo) {
      return NextResponse.json({ error: "Missing owner or repo" }, { status: 400 });
    }

    const branches = await listBranches(session.provider_token, owner, repo);
    return NextResponse.json(branches);
  } catch (error: any) {
    console.error(JSON.stringify({
      route: "/api/github/branches",
      message: error.message || "Internal server error",
      stack: error.stack,
      executionStage: "fetch_branches"
    }));
    return NextResponse.json({
      error: error.message || "Internal server error",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    }, { status: 500 });
  }
}
