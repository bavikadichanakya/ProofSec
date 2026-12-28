import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireInvestigationAccess } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const accessError = await requireInvestigationAccess(id, auth.organizationIds);
    if (accessError) return accessError;

    const { searchParams } = new URL(request.url);
    const filePath = searchParams.get("path");

    if (!filePath) {
      return NextResponse.json({ error: "Missing file path" }, { status: 400 });
    }

    const investigation = await prisma.investigation.findUnique({
      where: { id },
      include: {
        repository: true,
        commit: true,
        scans: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: {
            occurrences: {
              where: { filePath: filePath },
              include: {
                evidence: true,
                finding: true,
              },
            },
          },
        },
      },
    });

    if (!investigation) {
      return NextResponse.json({ error: "Investigation not found" }, { status: 404 });
    }

    let fileContent: string | null = null;
    let fromGitHub = false;

    // 1. Attempt live GitHub contents API retrieval (authenticated or public)
    if (investigation.repository?.owner && investigation.repository?.name && investigation.commit?.sha) {
      try {
        let token: string | undefined;
        try {
          const supabase = await createClient();
          const { data: { session } } = await supabase.auth.getSession();
          token = session?.provider_token ?? undefined;
        } catch {
          // Proceed unauthenticated for public repositories
        }

        const owner = investigation.repository.owner;
        const repo = investigation.repository.name;
        const ref = investigation.commit.sha;
        const encodedPath = encodeURIComponent(filePath).replace(/%2F/g, "/");

        const headers: Record<string, string> = {
          Accept: "application/vnd.github.v3+json",
        };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const githubRes = await fetch(
          `https://api.github.com/repos/${owner}/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(ref)}`,
          {
            headers,
            signal: AbortSignal.timeout(8000),
          }
        );

        if (githubRes.ok) {
          const githubData = await githubRes.json();
          if (githubData && githubData.content && githubData.encoding === "base64") {
            fileContent = Buffer.from(githubData.content, "base64").toString("utf-8");
            fromGitHub = true;
          }
        } else {
          // Fallback to raw.githubusercontent.com for public repos (avoids API rate limit / 1MB contents limit)
          const rawRes = await fetch(
            `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(ref)}/${encodedPath}`,
            {
              headers: token ? { Authorization: `Bearer ${token}` } : undefined,
              signal: AbortSignal.timeout(8000),
            }
          );
          if (rawRes.ok) {
            fileContent = await rawRes.text();
            fromGitHub = true;
          }
        }
      } catch (err) {
        console.warn(`Live GitHub file retrieval failed for ${filePath}, attempting offline fallback`, err);
      }
    }

    // 2. Local File System & Stored Workspace Retrieval
    if (!fileContent) {
      try {
        const fs = await import("fs/promises");
        const path = await import("path");
        
        let targetPath = filePath;
        if (investigation.commit?.cachedPath) {
          targetPath = path.join(investigation.commit.cachedPath, filePath);
        }

        const exists = await fs.stat(targetPath).catch(() => null);
        if (exists && exists.isFile()) {
          fileContent = await fs.readFile(targetPath, "utf-8");
        }
      } catch (e) {
        console.error("Local file retrieval failed:", e);
      }
    }

    if (!fileContent) {
      return NextResponse.json(
        { error: "File content unavailable in remote GitHub repository or persistent workspace storage." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      path: filePath,
      content: fileContent,
      fromGitHub,
    });
  } catch (error: any) {
    console.error(
      JSON.stringify({
        route: "GET /api/investigations/[id]/file",
        userId: auth.userId,
        message: error.message || "Internal server error",
      })
    );
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
