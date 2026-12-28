import { Job, JobHandler } from '../../queue/types';
import { prisma } from '@/lib/prisma';
import { getLoggerWithCorrelation } from '@/lib/logger';
import { getZipballLink } from '@/lib/github/archive';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { WorkspaceManager } from '@/lib/security/orchestrator/WorkspaceManager';
import { PipelineFactory } from '@/lib/security/orchestrator/PipelineFactory';
import { TelemetryRecorder } from '@/lib/security/telemetry/TelemetryRecorder';
import { AnalysisContext } from '@/lib/security/context/AnalysisContext';
import { calculateSecurityScore, normalizeCweId } from '@/lib/security/scoring/securityScore';

export interface InvestigationJobPayload {
  investigationId: string;
  commitId: string;
  repositoryId: string;
  token: string;
  owner: string;
  repo: string;
  branch: string;
  commitSha: string;
}

const updateInvestigationStage = async (investigationId: string, stageName: string, durationMs?: number, errorMessage?: string) => {
  await prisma.investigationStageHistory.create({
    data: {
      investigationId,
      stageName,
      completedAt: new Date(),
      durationMs,
      errorMessage,
    }
  });
};

export const handleInvestigationJob: JobHandler<InvestigationJobPayload> = async (job, heartbeat) => {
  const { investigationId, commitId, repositoryId, token, owner, repo, branch, commitSha } = job.payload;
  const logger = getLoggerWithCorrelation(job.correlationId || job.id, { investigationId, repo: `${owner}/${repo}` });
  
  logger.info(`Starting investigation pipeline`);
  
  await prisma.investigation.update({
    where: { id: investigationId },
    data: { status: 'RUNNING' }
  });
  
  await updateInvestigationStage(investigationId, 'DOWNLOADING_REPO');
  
  const workspaceManager = new WorkspaceManager();
  let localZipPath = '';
  
  try {
    let res: Response | null = null;
    const zipUrl = await getZipballLink(token, owner, repo, commitSha).catch(e => {
      logger.warn('GitHub API zipball resolution failed', e);
      return null;
    });

    if (zipUrl) res = await fetch(zipUrl);

    if (!res || !res.ok) {
      const publicUrl = `https://github.com/${owner}/${repo}/archive/refs/heads/${branch === "HEAD" ? "main" : branch}.zip`;
      logger.info(`Attempting public download: ${publicUrl}`);
      res = await fetch(publicUrl);
      if (!res.ok) {
        throw new Error(
          `Failed to download repository ${owner}/${repo} (branch: ${branch}, HTTP ${res.status}). Verify repository access and branch name.`
        );
      }
    }

    const arrayBuffer = await res.arrayBuffer();
    localZipPath = path.join(os.tmpdir(), `github-repo-${job.id}-${Date.now()}.zip`);
    await fs.writeFile(localZipPath, Buffer.from(arrayBuffer));
    
    await heartbeat();
    await updateInvestigationStage(investigationId, 'EXTRACTING_REPO');
    
    const { targetPath } = await workspaceManager.setupWorkspace(
      undefined, "javascript", undefined, undefined, undefined, localZipPath
    );
    
    await heartbeat();
    await updateInvestigationStage(investigationId, 'STATIC_ANALYSIS'); // We skip discovering in this simplified pipeline map for now, but could break it out later

    const telemetry = new TelemetryRecorder();
    const context = new AnalysisContext(targetPath, `${repo}.zip`, targetPath);
    
    logger.info(`Invoking Security Pipeline`);
    const orchestrator = PipelineFactory.createStandardPipeline(telemetry);
    const finalContext = await orchestrator.run(context);

    console.log(`[Worker] Downloaded repo -> ${finalContext.files.length} files extracted to ${finalContext.repositoryPath}`);
    
    await heartbeat();
    await updateInvestigationStage(investigationId, 'DATABASE_PERSISTENCE');

      const scanQueue = await prisma.scanQueue.create({
        data: { commitId, status: "COMPLETED", finishedAt: new Date() }
      });

      const pipelineExec = await prisma.pipelineExecution.create({
        data: { queueId: scanQueue.id, status: 'COMPLETED' }
      });

      const warningLogs = finalContext.errors
        .map((e: any) => e?.message || String(e))
        .filter(Boolean)
        .join("\n");

      const stageExec = await prisma.stageExecution.create({
        data: {
          pipelineId: pipelineExec.id,
          name: 'Security Analysis',
          order: 1,
          status: 'COMPLETED',
          logs: warningLogs || `Scanned ${finalContext.files.length} file(s); ${finalContext.canonicalFindings.length} finding(s) verified.`,
        }
      });

      const scan = await prisma.scan.create({
        data: {
          stageId: stageExec.id,
          commitId,
          repositoryId,
          status: "COMPLETED",
          securityScore: calculateSecurityScore(finalContext.canonicalFindings),
          filesAnalyzed: finalContext.files.length || finalContext.canonicalFindings.length,
          completedAt: new Date(),
          investigationId,
        }
      });

    let savedCount = 0;
    for (const finding of finalContext.canonicalFindings) {
      const cweId = normalizeCweId(finding.metadata.cwe);
      let persistedCweId: string | null = cweId;
      if (cweId) {
        try {
          await prisma.cWE.upsert({
            where: { id: cweId },
            update: {},
            create: { id: cweId, name: cweId },
          });
        } catch (cweErr: any) {
          console.error(`[Worker] prisma.cWE.upsert failed for ${cweId}:`, cweErr?.message || cweErr);
          logger.error(`prisma.cWE.upsert failed for ${cweId}`, cweErr);
          persistedCweId = null;
        }
      }

      try {
        const dbFinding = await prisma.finding.create({
          data: {
            title: finding.metadata.title || "Security Finding",
            description: finding.aiAnalysis.semanticExplanation || "No description provided.",
            severity: (finding.metadata.severity.toUpperCase() as any) || "MEDIUM",
            cweId: persistedCweId,
          }
        });

        const dbOccurrence = await prisma.occurrence.create({
          data: {
            findingId: dbFinding.id,
            scanId: scan.id,
            commitId,
            filePath: finding.deterministic.file || "unknown",
            lineNumber: finding.deterministic.lineNumber || 0,
          }
        });

        await prisma.analysis.create({
          data: {
            findingId: dbFinding.id,
            engine: "AI",
            confidence: (finding.aiAnalysis as any).confidence || 100,
            rootCause: (finding.aiAnalysis as any).remediation?.rationale || (finding.aiAnalysis as any).engineeringRootCause || "N/A",
            attackScenario: (finding.aiAnalysis as any).attackScenario || (finding.aiAnalysis as any).attackPath?.[0]?.action || "N/A",
            impact: (finding.aiAnalysis as any).impact || "N/A",
            recommendedFix: (finding.aiAnalysis as any).remediation?.secureReplacement || "N/A"
          }
        });

        await prisma.evidence.create({
          data: {
            occurrenceId: dbOccurrence.id,
            unsafeCode: finding.deterministic.trace?.[0]?.codeSnippet || finding.aiAnalysis.remediation?.currentCode || "N/A",
            safeCode: finding.aiAnalysis.remediation?.secureReplacement || "N/A",
            dataFlowJson: JSON.stringify(finding.deterministic.dataFlow || []),
            detectionMethod: "HYBRID"
          }
        });
        savedCount += 1;
      } catch (persistErr: any) {
        console.error(`[Worker] Failed to persist finding "${finding.metadata.title}":`, persistErr?.message || persistErr);
        logger.error("Failed to persist finding", persistErr);
      }
    }

    const verifiedCount = finalContext.verifiedEvidence.filter((e) => e.isValid).length;
    const semgrepRawCount = finalContext.rawEngineResults.filter((r) => r.engine === "Semgrep").length;
    const aiRawCount = finalContext.rawEngineResults.length - semgrepRawCount;
    console.log(
      `[Worker] Engine raw=${finalContext.rawEngineResults.length} (semgrep=${semgrepRawCount}, ai=${aiRawCount}), after verification=${verifiedCount}, saved=${savedCount}`
    );

    await prisma.investigation.update({
      where: { id: investigationId },
      data: { status: "COMPLETED", scanQueueId: scanQueue.id }
    });
    
    await updateInvestigationStage(investigationId, 'COMPLETED');
    logger.info(`Successfully completed investigation ${investigationId}`);
    
  } catch (error: any) {
    logger.error('Investigation failed', error);

    const failedQueue = await prisma.scanQueue.create({
      data: { commitId, status: "FAILED", finishedAt: new Date() }
    }).catch(() => null);

    if (failedQueue) {
      const failedPipeline = await prisma.pipelineExecution.create({
        data: { queueId: failedQueue.id, status: "FAILED" }
      }).catch(() => null);
      if (failedPipeline) {
        await prisma.stageExecution.create({
          data: {
            pipelineId: failedPipeline.id,
            name: "StaticAnalysisStage",
            order: 1,
            status: "FAILED",
            logs: error.message?.slice(0, 2000) || "Static analysis stage failed",
          }
        }).catch(() => null);
      }
    }
    
    await prisma.investigation.update({
      where: { id: investigationId },
      data: { 
        status: "FAILED", 
        failedStage: "WorkerPipeline", 
        failureReason: error.message?.slice(0, 1000),
        ...(failedQueue ? { scanQueueId: failedQueue.id } : {}),
      },
    });
    
    await updateInvestigationStage(investigationId, 'FAILED', undefined, error.message);
    throw error;
  } finally {
    await workspaceManager.cleanup().catch(err => logger.error("Cleanup failed:", err));
  }
};
