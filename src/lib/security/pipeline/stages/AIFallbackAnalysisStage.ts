import { AnalysisContext } from "../../context/AnalysisContext";
import { PipelineStage } from "../interfaces/PipelineStage";
import { AIProvider } from "../../providers/AIProvider";
import fs from "fs/promises";
import path from "path";

const SCANNABLE_EXTENSIONS = new Set([
  ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs",
  ".py", ".rb", ".php", ".java", ".go", ".cs",
  ".cpp", ".c", ".rs",
]);

const SKIP_DIRS = new Set([
  "node_modules", ".git", ".next", "dist", "build",
  "coverage", "__pycache__", "vendor",
]);

// MAX files to scan via AI to stay within token & free-tier rate limits (5 req/min)
const MAX_AI_FILES = 4;
const MAX_FILE_SIZE = 64 * 1024; // 64KB per file

async function collectScannableFiles(root: string): Promise<string[]> {
  const files: string[] = [];

  async function walk(dir: string) {
    if (files.length >= MAX_AI_FILES) return;
    let entries: string[];
    try {
      entries = await fs.readdir(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      if (files.length >= MAX_AI_FILES) break;
      if (SKIP_DIRS.has(entry)) continue;
      const full = path.join(dir, entry);
      try {
        const st = await fs.stat(full);
        if (st.isDirectory()) {
          await walk(full);
        } else if (
          st.isFile() &&
          SCANNABLE_EXTENSIONS.has(path.extname(entry).toLowerCase())
        ) {
          files.push(full);
        }
      } catch { /* skip */ }
    }
  }

  let stat: Awaited<ReturnType<typeof fs.stat>>;
  try {
    stat = await fs.stat(root);
  } catch {
    return files;
  }

  if (stat.isFile()) {
    files.push(root);
  } else {
    await walk(root);
  }

  return files;
}

export class AIFallbackAnalysisStage implements PipelineStage {
  name = "AIFallbackAnalysisStage";
  isCritical = false;

  constructor(private aiProvider: AIProvider) {}

  async execute(context: AnalysisContext): Promise<void> {
    // Only run if deterministic engines found nothing
    if (context.rawEngineResults.length > 0) {
      console.log(`[AIFallbackAnalysisStage] Skipping — ${context.rawEngineResults.length} Semgrep findings already found.`);
      return;
    }

    console.log("[AIFallbackAnalysisStage] No Semgrep results. Running AI Fallback Analysis...");

    try {
      await this.aiProvider.initialize();

      // Determine files to scan: use pre-discovered list if available, else walk the repo
      const filesToScan =
        context.files.length > 0
          ? context.files.filter((f) => SCANNABLE_EXTENSIONS.has(path.extname(f).toLowerCase())).slice(0, MAX_AI_FILES)
          : await collectScannableFiles(context.repositoryPath);

      console.log(`[AIFallbackAnalysisStage] Scanning ${filesToScan.length} files via AI.`);

      for (const filePath of filesToScan) {
        try {
          const stat = await fs.stat(filePath);
          if (stat.size > MAX_FILE_SIZE) {
            console.log(`[AIFallbackAnalysisStage] Skipping large file: ${filePath} (${stat.size} bytes)`);
            continue;
          }
          const content = await fs.readFile(filePath, "utf8");
          if (!content.trim()) continue;

          console.log(`[AIFallbackAnalysisStage] AI scanning: ${path.basename(filePath)}`);
          const relativeName = filePath.startsWith(context.repositoryPath) 
            ? path.relative(context.repositoryPath, filePath).replace(/\\/g, '/')
            : path.basename(filePath);
          const findings = this.aiProvider.discoverVulnerabilities
            ? await this.aiProvider.discoverVulnerabilities(content, relativeName)
            : [];
          findings.forEach((f) => {
            f.source = "AI_DISCOVERED";
            f.file = filePath; // full path for evidence extraction
          });
          context.rawEngineResults.push(...(findings as unknown as typeof context.rawEngineResults));
          console.log(`[AIFallbackAnalysisStage] Found ${findings.length} findings in ${path.basename(filePath)}`);
        } catch (err: any) {
          console.error(`[AIFallbackAnalysisStage] Error scanning ${filePath}: ${err.message}`);
        }
      }

      console.log(`[AIFallbackAnalysisStage] Total AI findings: ${context.rawEngineResults.length}`);
    } catch (e: any) {
      console.error(`[AIFallbackAnalysisStage] Stage failed: ${e.message}`);
    } finally {
      await this.aiProvider.dispose();
    }
  }
}
