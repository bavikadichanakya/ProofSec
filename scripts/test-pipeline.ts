/**
 * Pipeline Integration Test Script
 * 
 * Tests the full pipeline against a real repository WITHOUT needing the browser.
 * 
 * Usage:
 *   node --require tsconfig-paths/register --require ts-node/register scripts/test-pipeline.ts
 *
 * Or via:
 *   npx ts-node -e "require('./scripts/test-pipeline.ts')"
 */

const path = require('path');
const fs = require('fs/promises');
const os = require('os');

// Load env
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function main() {
  const startTime = Date.now();
  const log = (stage: string, status: string, detail: string = '') => {
    const ms = Date.now() - startTime;
    console.log(`[${ms.toString().padStart(5)}ms] ${status.padEnd(8)} ${stage}${detail ? ' — ' + detail : ''}`);
  };

  console.log('\n========================================');
  console.log('  ProofSec Pipeline Integration Test');
  console.log('========================================\n');

  // ============================================================
  // STEP 1: Download a real GitHub repo
  // ============================================================
  const TEST_REPO_OWNER = 'OWASP';
  const TEST_REPO_NAME = 'NodeGoat';
  const TEST_REF = 'master';
  const GITHUB_TOKEN = process.env.GITHUB_TOKEN_TEST || process.env.GITHUB_APP_PRIVATE_KEY || '';

  // Use a known-vulnerable test repo that's public (no token needed for public repos)
  // We'll download it as a zipball
  const zipUrl = `https://github.com/${TEST_REPO_OWNER}/${TEST_REPO_NAME}/archive/refs/heads/${TEST_REF}.zip`;
  
  log('Repository Download', 'START', zipUrl);
  
  let zipPath: string;
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'proofsec-test-'));
  
  try {
    const response = await fetch(zipUrl);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const buffer = await response.arrayBuffer();
    zipPath = path.join(tempDir, 'repo.zip');
    await fs.writeFile(zipPath, Buffer.from(buffer));
    const stat = await fs.stat(zipPath);
    log('Repository Download', 'PASS', `${(stat.size / 1024).toFixed(0)} KB`);
  } catch (err: any) {
    log('Repository Download', 'FAIL', err.message);
    process.exit(1);
  }

  // ============================================================
  // STEP 2: Extract ZIP
  // ============================================================
  log('ZIP Extraction', 'START');
  
  const { WorkspaceManager } = require('../src/lib/security/orchestrator/WorkspaceManager');
  const workspace = new WorkspaceManager();
  let targetPath: string;
  
  try {
    const result = await workspace.setupWorkspace(
      undefined, 'javascript', undefined, undefined, undefined, zipPath
    );
    targetPath = result.targetPath;
    log('ZIP Extraction', 'PASS', `targetPath = ${targetPath}`);
  } catch (err: any) {
    log('ZIP Extraction', 'FAIL', err.message);
    process.exit(1);
  }

  // ============================================================
  // STEP 3: Run Pipeline
  // ============================================================
  const { PipelineFactory } = require('../src/lib/security/orchestrator/PipelineFactory');
  const { TelemetryRecorder } = require('../src/lib/security/telemetry/TelemetryRecorder');
  const { AnalysisContext } = require('../src/lib/security/context/AnalysisContext');

  const telemetry = new TelemetryRecorder();
  const context = new AnalysisContext(targetPath, `${TEST_REPO_NAME}-test.zip`, targetPath);
  
  log('Pipeline Start', 'START', `targetPath = ${targetPath}`);
  
  try {
    const orchestrator = PipelineFactory.createStandardPipeline(telemetry);
    const finalContext = await orchestrator.run(context);
    
    // ============================================================
    // STEP 4: Report Results
    // ============================================================
    console.log('\n========================================');
    console.log('  PIPELINE EXECUTION REPORT');
    console.log('========================================');
    console.log(`Repository:        ${TEST_REPO_OWNER}/${TEST_REPO_NAME}@${TEST_REF}`);
    console.log(`Target Path:       ${targetPath}`);
    console.log(`Files Discovered:  ${finalContext.files.length}`);
    console.log(`Raw Engine Results: ${finalContext.rawEngineResults.length}`);
    console.log(`Evidence Items:    ${finalContext.verifiedEvidence.length}`);
    console.log(`Valid Evidence:    ${finalContext.verifiedEvidence.filter((e: any) => e.isValid).length}`);
    console.log(`AI Results:        ${finalContext.aiAnalysisResults?.length ?? 0}`);
    console.log(`Canonical Findings:${finalContext.canonicalFindings.length}`);
    console.log(`Pipeline Errors:   ${finalContext.errors.length}`);
    console.log(`Total Time:        ${Date.now() - startTime}ms`);
    console.log('');
    
    if (finalContext.errors.length > 0) {
      console.log('STAGE ERRORS:');
      for (const e of finalContext.errors) {
        console.log(`  - ${e.stage}: ${e.message}`);
      }
    }
    
    if (finalContext.canonicalFindings.length > 0) {
      console.log('\nSAMPLE FINDINGS (first 3):');
      for (const f of finalContext.canonicalFindings.slice(0, 3)) {
        console.log(`  [${f.metadata.severity}] ${f.metadata.title}`);
        console.log(`    File: ${f.deterministic.file}`);
        console.log(`    Line: ${f.deterministic.lineNumber}`);
      }
      console.log('\n✅ PIPELINE STATUS: SUCCESS');
    } else {
      console.log('\n❌ PIPELINE STATUS: NO FINDINGS — Check stage errors above');
    }
    
  } catch (err: any) {
    log('Pipeline', 'FAIL', err.message);
    console.error('\nStack:', err.stack);
    process.exit(1);
  } finally {
    await workspace.cleanup().catch(() => {});
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
