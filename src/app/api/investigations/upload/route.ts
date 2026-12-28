import { NextResponse } from "next/server";
import crypto from "crypto";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { requireApiOrSessionAuth } from "@/lib/auth/server";
import { checkRateLimitWithResult } from "@/lib/security/rateLimit";
import { WorkspaceManager } from "@/lib/security/orchestrator/WorkspaceManager";
import { PipelineFactory } from "@/lib/security/orchestrator/PipelineFactory";
import { TelemetryRecorder } from "@/lib/security/telemetry/TelemetryRecorder";
import { AnalysisContext } from "@/lib/security/context/AnalysisContext";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { calculateSecurityScore, normalizeCweId } from "@/lib/security/scoring/securityScore";

const MAX_ZIP_BYTES = 20 * 1024 * 1024; // 20 MB

export async function POST(request: Request) {
  const auth = await requireApiOrSessionAuth(request);
  if (!auth.ok) return auth.response;

  const ip = request.headers.get("x-forwarded-for") || auth.userId || "unknown";
  const rl = await checkRateLimitWithResult({
    key: ip,
    action: "zip_upload_scan",
    limit: 10,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many upload requests" }, { status: 429 });
  }

  const workspaceManager = new WorkspaceManager();
  let tempZipPath = "";

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing 'file' in form data" }, { status: 400 });
    }

    const safeName = path.basename(file.name || "archive.zip");
    if (!safeName.toLowerCase().endsWith(".zip")) {
      return NextResponse.json({ error: "Only .zip archives are supported" }, { status: 400 });
    }

    if (file.size === 0 || file.size > MAX_ZIP_BYTES) {
      return NextResponse.json(
        { error: "ZIP archive must be between 1 byte and 20 MB" },
        { status: 400 }
      );
    }

    tempZipPath = path.join(os.tmpdir(), `proofsec-upload-${crypto.randomUUID()}.zip`);
    const bytes = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(tempZipPath, bytes);

    const { targetPath } = await workspaceManager.setupWorkspace(
      undefined,
      "javascript",
      undefined,
      undefined,
      safeName,
      tempZipPath
    );

    const telemetry = new TelemetryRecorder();
    const context = new AnalysisContext(targetPath, safeName, targetPath);
    const orchestrator = PipelineFactory.createStandardPipeline(telemetry);
    const finalContext = await orchestrator.run(context);

    let investigationId: string | null = null;

    if (process.env.DATABASE_URL && auth.organizationIds.length > 0 && auth.organizationId !== "default-org") {
      const orgId = auth.organizationId;
      let project = await prisma.project.findFirst({ where: { organizationId: orgId } });
      if (!project) {
        project = await prisma.project.create({
          data: { name: "Default Project", organizationId: orgId },
        });
      }

      const repoName = safeName.replace(/\.zip$/i, "") || "uploaded-archive";
      let repository = await prisma.repository.findFirst({
        where: { owner: "local-upload", name: repoName, organizationId: orgId },
      });
      if (!repository) {
        repository = await prisma.repository.create({
          data: {
            organizationId: orgId,
            projectId: project.id,
            owner: "local-upload",
            name: repoName,
            provider: "upload",
            defaultBranch: "upload",
            isPrivate: true,
            status: "READY",
          },
        });
      }

      let branch = await prisma.branch.findFirst({
        where: { repositoryId: repository.id, name: "upload" },
      });
      if (!branch) {
        branch = await prisma.branch.create({
          data: { repositoryId: repository.id, name: "upload" },
        });
      }

      const commitSha = crypto.createHash("sha256").update(bytes).digest("hex");
      let commit = await prisma.commit.findFirst({
        where: { branchId: branch.id, sha: commitSha },
      });
      if (!commit) {
        commit = await prisma.commit.create({
          data: {
            branchId: branch.id,
            sha: commitSha,
            message: `ZIP upload: ${safeName}`,
          },
        });
      }

      const scanQueue = await prisma.scanQueue.create({
        data: { commitId: commit.id, status: "COMPLETED", finishedAt: new Date() },
      });
      const pipelineExec = await prisma.pipelineExecution.create({
        data: { queueId: scanQueue.id, status: "COMPLETED" },
      });
      const stageExec = await prisma.stageExecution.create({
        data: {
          pipelineId: pipelineExec.id,
          name: "ZIP Security Analysis",
          order: 1,
          status: "COMPLETED",
        },
      });

      const investigation = await prisma.investigation.create({
        data: {
          correlationId: crypto.randomUUID(),
          repositoryId: repository.id,
          branchId: branch.id,
          commitId: commit.id,
          scanQueueId: scanQueue.id,
          status: "COMPLETED",
        },
      });
      investigationId = investigation.id;

      const scan = await prisma.scan.create({
        data: {
          stageId: stageExec.id,
          commitId: commit.id,
          repositoryId: repository.id,
          status: "COMPLETED",
          securityScore: calculateSecurityScore(finalContext.canonicalFindings),
          filesAnalyzed: finalContext.files.length || finalContext.canonicalFindings.length,
          completedAt: new Date(),
          investigationId: investigation.id,
        },
      });

      for (const finding of finalContext.canonicalFindings) {
        const cweId = normalizeCweId(finding.metadata.cwe);
        if (cweId) {
          await prisma.cWE.upsert({
            where: { id: cweId },
            update: {},
            create: { id: cweId, name: cweId },
          });
        }
        const dbFinding = await prisma.finding.create({
          data: {
            title: finding.metadata.title || "Security Finding",
            description: finding.aiAnalysis.semanticExplanation || "No description provided.",
            severity: (finding.metadata.severity.toUpperCase() as any) || "MEDIUM",
            cweId,
          },
        });
        const dbOccurrence = await prisma.occurrence.create({
          data: {
            findingId: dbFinding.id,
            scanId: scan.id,
            commitId: commit.id,
            filePath: finding.deterministic.file || "unknown",
            lineNumber: finding.deterministic.lineNumber || 0,
          },
        });
        await prisma.analysis.create({
          data: {
            findingId: dbFinding.id,
            engine: "AI",
            confidence: 90,
            rootCause:
              finding.aiAnalysis?.remediation?.rationale ||
              finding.aiAnalysis?.engineeringRootCause ||
              "N/A",
            attackScenario: finding.aiAnalysis?.attackPath?.[0]?.step || "N/A",
            impact: finding.aiAnalysis?.impact || "N/A",
            recommendedFix: finding.aiAnalysis?.remediation?.secureReplacement || "N/A",
          },
        });
        await prisma.evidence.create({
          data: {
            occurrenceId: dbOccurrence.id,
            unsafeCode:
              finding.deterministic.trace?.[0]?.codeSnippet ||
              finding.aiAnalysis?.remediation?.currentCode ||
              "N/A",
            safeCode: finding.aiAnalysis?.remediation?.secureReplacement || "N/A",
            dataFlowJson: JSON.stringify(finding.deterministic.dataFlow || []),
            detectionMethod: "HYBRID",
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      investigationId,
      findingsCount: finalContext.canonicalFindings.length,
      issues: finalContext.canonicalFindings,
    });
  } catch (error) {
    logger.error("ZIP upload scan failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ZIP upload scan failed" },
      { status: 500 }
    );
  } finally {
    if (tempZipPath) {
      await fs.unlink(tempZipPath).catch(() => {});
    }
    await workspaceManager.cleanup().catch(() => {});
  }
}
