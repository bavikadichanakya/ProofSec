import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getZipballLink } from "@/lib/github/archive";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/server";
import crypto from "crypto";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { WorkspaceManager } from "@/lib/security/orchestrator/WorkspaceManager";
import { PipelineFactory } from "@/lib/security/orchestrator/PipelineFactory";
import { TelemetryRecorder } from "@/lib/security/telemetry/TelemetryRecorder";
import { AnalysisContext } from "@/lib/security/context/AnalysisContext";
import { logger } from "@/lib/logger";

// Deprecated sync pipeline removed

export async function POST(request: Request) {
  console.log("[Backend] API /investigations/github called");
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const supabase = await createClient();
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.provider_token || process.env.GITHUB_TOKEN || "";

    const body = await request.json();
    console.log("[Backend] Parsed payload:", body);
    let { owner, repo, branch, commitSha, repoId, repositoryId } = body;
    const targetRepoId = repositoryId || repoId;
    
    let repository = null;
    if (targetRepoId && targetRepoId !== "unknown") {
      repository = await prisma.repository.findUnique({ where: { id: targetRepoId } });
    }

    if (!owner || !repo) {
      if (repository) {
        owner = owner || repository.owner;
        repo = repo || repository.name;
      }
    }

    if (!owner && repo) {
      owner = "demo";
    }

    if (!repo) {
      console.log("[Backend] Missing repo name or id");
      return NextResponse.json({ error: "Missing repo name or id" }, { status: 400 });
    }
    
    branch = branch || "main";
    commitSha = commitSha || "HEAD";

    console.log(`[Backend] Resolving repository for ${owner}/${repo}`);
    // Step 1: Ensure Repository exists under user's organization
    if (!repository) {
      repository = await prisma.repository.findFirst({
        where: { owner, name: repo, organizationId: auth.organizationId }
      });
    }

    if (!repository) {
      const project = await prisma.project.findFirst({
        where: { organizationId: auth.organizationId }
      }) || await prisma.project.create({
        data: { name: "Default Project", organizationId: auth.organizationId }
      });

      repository = await prisma.repository.create({
        data: {
          owner, name: repo, projectId: project.id, organizationId: auth.organizationId
        }
      });
    }

    let dbBranch = await prisma.branch.findFirst({
      where: { repositoryId: repository.id, name: branch }
    });
    if (!dbBranch) {
      dbBranch = await prisma.branch.create({
        data: { repositoryId: repository.id, name: branch }
      });
    }

    let commit = await prisma.commit.findFirst({
      where: { branchId: dbBranch.id, sha: commitSha }
    });
    if (!commit) {
      commit = await prisma.commit.create({
        data: { branchId: dbBranch.id, sha: commitSha }
      });
    }

    const correlationId = crypto.randomUUID();
    
    // Create Investigation
    const investigation = await prisma.investigation.create({
      data: {
        repositoryId: repository.id,
        branchId: dbBranch.id,
        commitId: commit.id,
        correlationId,
        status: "QUEUED"
      }
    });

    // Add initial stage
    await prisma.investigationStageHistory.create({
      data: {
        investigationId: investigation.id,
        stageName: 'QUEUED',
        completedAt: new Date(),
      }
    });

    // Enqueue the job
    const { jobQueue } = await import('@/lib/queue/providers/PrismaQueueProvider');
    await jobQueue.enqueue('investigation.run', {
      investigationId: investigation.id,
      commitId: commit.id,
      repositoryId: repository.id,
      token,
      owner,
      repo,
      branch,
      commitSha
    }, {
      correlationId,
      priority: 1
    });

    return NextResponse.json({ investigationId: investigation.id, repositoryId: repository.id, correlationId }, { status: 202 });

  } catch (error: any) {
    console.error(JSON.stringify({
      route: "/api/investigations/github",
      message: error.message || "Internal server error",
      stack: error.stack,
      executionStage: "start_investigation"
    }));
    return NextResponse.json({
      error: error.message || "Internal server error",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    }, { status: 500 });
  }
}
