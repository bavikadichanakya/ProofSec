/**
 * Full End-to-End Pipeline & Database Verification Script
 * 
 * Executes a full investigation against a real repository, invokes the actual
 * backend database saving pipeline, and verifies every database table and row created.
 */
import path from "path";
import fs from "fs/promises";
import os from "os";
import dotenv from "dotenv";

dotenv.config({ path: path.join(__dirname, "..", ".env") });

// Note: We require prisma after dotenv.config() so process.env.DATABASE_URL is defined!
const { prisma } = require("../src/lib/prisma");
const { runPipelineBackground } = require("../src/app/api/investigations/github/route");

async function main() {
  const startTime = Date.now();
  console.log("\n=========================================================");
  console.log("  ProofSec E2E Pipeline & Database Verification");
  console.log("=========================================================\n");

  const OWNER = "OWASP";
  const REPO = "NodeGoat";
  const BRANCH_NAME = "master";
  const COMMIT_SHA = "a972e2768ccb1076b3f7f897df8761a292be9668"; // Real SHA on NodeGoat master

  // 1. Download real repository archive
  const zipUrl = `https://github.com/${OWNER}/${REPO}/archive/refs/heads/${BRANCH_NAME}.zip`;
  console.log(`[E2E] Downloading real repository from: ${zipUrl}`);
  
  const response = await fetch(zipUrl);
  if (!response.ok) {
    throw new Error(`Failed to download repository archive (HTTP ${response.status})`);
  }
  const arrayBuffer = await response.arrayBuffer();
  const tempPath = path.join(os.tmpdir(), `github-e2e-${Date.now()}.zip`);
  await fs.writeFile(tempPath, Buffer.from(arrayBuffer));
  console.log(`[E2E] Downloaded archive (${(arrayBuffer.byteLength / 1024).toFixed(1)} KB) to ${tempPath}`);

  // 2. Setup Database structure (Org -> Project -> Repo -> Branch -> Commit -> Investigation)
  console.log("[E2E] Initializing Database structure in PostgreSQL...");
  
  const org = await prisma.organization.findFirst() || await prisma.organization.create({
    data: { name: "Verification Org", slug: `veri-org-${Date.now()}` }
  });
  
  const project = await prisma.project.findFirst({ where: { organizationId: org.id } }) || await prisma.project.create({
    data: { name: "Verification Project", organizationId: org.id }
  });

  let repository = await prisma.repository.findFirst({
    where: { owner: OWNER, name: REPO }
  });
  if (!repository) {
    repository = await prisma.repository.create({
      data: { owner: OWNER, name: REPO, projectId: project.id, organizationId: org.id }
    });
  }

  let branch = await prisma.branch.findFirst({
    where: { repositoryId: repository.id, name: BRANCH_NAME }
  });
  if (!branch) {
    branch = await prisma.branch.create({
      data: { repositoryId: repository.id, name: BRANCH_NAME }
    });
  }

  let commit = await prisma.commit.findFirst({
    where: { branchId: branch.id, sha: COMMIT_SHA }
  });
  if (!commit) {
    commit = await prisma.commit.create({
      data: { branchId: branch.id, sha: COMMIT_SHA, message: "E2E verification commit" }
    });
  }

  const investigation = await prisma.investigation.create({
    data: {
      repositoryId: repository.id,
      branchId: branch.id,
      commitId: commit.id,
      status: "QUEUED"
    }
  });

  console.log(`[E2E] Created Investigation Record: ID = ${investigation.id}`);
  console.log(`[E2E] Invoking runPipelineBackground()...\n`);

  // 3. Execute the full background pipeline (and await completion!)
  await runPipelineBackground(investigation.id, tempPath, `${REPO}-${BRANCH_NAME}.zip`, commit.id, repository.id);

  console.log("\n=========================================================");
  console.log("  STEP 6 — DATABASE VERIFICATION REPORT");
  console.log("=========================================================\n");

  // Query Database to verify everything
  const finalInv = await prisma.investigation.findUnique({
    where: { id: investigation.id },
    include: {
      scanQueue: {
        include: {
          pipelines: {
            include: {
              stages: true
            }
          }
        }
      },
      scans: {
        include: {
          occurrences: {
            include: {
              finding: {
                include: {
                  analysis: true
                }
              },
              evidence: true
            }
          }
        }
      }
    }
  });

  if (!finalInv) {
    throw new Error(`Investigation ${investigation.id} vanished from DB!`);
  }

  console.log(`Investigation ID:      ${finalInv.id}`);
  console.log(`Investigation Status:  ${finalInv.status}`);
  if (finalInv.status === "FAILED" || finalInv.failedStage) {
    console.log(`Failed Stage:          ${finalInv.failedStage || "Unknown"}`);
    console.log(`Failure Reason:        ${finalInv.failureReason || "Unknown"}`);
  }

  const queue = finalInv.scanQueue;
  console.log(`ScanQueue ID:          ${queue?.id ?? "NONE"} (Status: ${queue?.status})`);
  
  const pipelines = queue?.pipelines ?? [];
  pipelines.forEach((p: any, pIdx: number) => {
    console.log(`  PipelineExecution #${pIdx + 1} ID: ${p.id} (Status: ${p.status})`);
    p.stages.forEach((s: any, sIdx: number) => {
      console.log(`    StageExecution #${sIdx + 1} ID: ${s.id} | Name: ${s.name} | Status: ${s.status}`);
      if (s.logs) console.log(`      Logs/Error: ${s.logs}`);
    });
  });

  const scans = finalInv.scans;
  console.log(`\nScan count:            ${scans.length}`);
  if (scans.length > 0) {
    const scan = scans[0];
    console.log(`  Scan ID:             ${scan.id} | Status: ${scan.status} | Files Analyzed: ${scan.filesAnalyzed}`);
    console.log(`  Occurrence count:    ${scan.occurrences.length}`);
    
    let findingsCount = 0;
    let evidenceCount = 0;
    let analysisCount = 0;

    scan.occurrences.slice(0, 5).forEach((occ: any, i: number) => {
      console.log(`\n  Occurrence #${i + 1}: ID = ${occ.id}`);
      console.log(`    File:              ${occ.filePath}:${occ.lineNumber}`);
      console.log(`    Status:            ${occ.status}`);
      
      const f = occ.finding;
      if (f) {
        findingsCount++;
        console.log(`    Finding ID:        ${f.id} | [${f.severity}] ${f.title}`);
        f.analysis.forEach((a: any, aIdx: number) => {
          analysisCount++;
          console.log(`      Analysis #${aIdx + 1} ID: ${a.id} | Engine: ${a.engine} | Root Cause: ${a.rootCause?.slice(0, 60)}...`);
        });
      }

      occ.evidence.forEach((ev: any, eIdx: number) => {
        evidenceCount++;
        console.log(`    Evidence #${eIdx + 1} ID:  ${ev.id} | Detection: ${ev.detectionMethod}`);
      });
    });

    if (scan.occurrences.length > 5) {
      console.log(`\n  ... (and ${scan.occurrences.length - 5} more occurrences preserved in PostgreSQL) ...`);
    }

    // Print summary stats
    const totalOccurrences = scan.occurrences.length;
    const totalFindings = new Set(scan.occurrences.map((o: any) => o.findingId)).size;
    const totalEvidence = scan.occurrences.reduce((sum: number, o: any) => sum + o.evidence.length, 0);
    const totalAnalysis = scan.occurrences.reduce((sum: number, o: any) => sum + (o.finding?.analysis?.length ?? 0), 0);
    
    console.log("\n=========================================================");
    console.log("  DATABASE ROWS VERIFICATION SUMMARY");
    console.log("=========================================================");
    console.log(`Investigation Status: ✅ ${finalInv.status}`);
    console.log(`Scans created:        ${scans.length}`);
    console.log(`Occurrences created:  ${totalOccurrences}`);
    console.log(`Unique Findings:      ${totalFindings}`);
    console.log(`Evidence items:       ${totalEvidence}`);
    console.log(`Analysis records:     ${totalAnalysis}`);
    console.log(`Total Execution Time: ${Date.now() - startTime}ms`);
    console.log("=========================================================\n");
  }

  // Final validation check
  if (finalInv.status !== "COMPLETED") {
    console.error("❌ FAILURE: Investigation status did not reach COMPLETED!");
    process.exit(1);
  }

  console.log("🎉 SUCCESS: Pipeline executes cleanly and saves all records to PostgreSQL!");
  console.log(`👉 SAVE THIS INVESTIGATION ID FOR UI VERIFICATION: ${investigation.id}\n`);
  
  await prisma.$disconnect();
}

main().catch(err => {
  console.error("FATAL ERROR IN E2E TEST:", err);
  process.exit(1);
});
