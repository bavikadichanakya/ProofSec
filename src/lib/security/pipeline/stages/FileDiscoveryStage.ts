import { AnalysisContext } from "../../context/AnalysisContext";
import { PipelineStage } from "../interfaces/PipelineStage";
import fs from "fs/promises";
import path from "path";

const SCANNABLE_EXTENSIONS = new Set([
  ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs",
  ".py", ".rb", ".php", ".java", ".go", ".cs",
  ".cpp", ".c", ".h", ".rs", ".kt", ".swift",
  ".yaml", ".yml", ".json", ".tf", ".sh", ".bash",
  ".sql", ".env",
]);

const SKIP_DIRS = new Set([
  "node_modules", ".git", ".next", "dist", "build",
  "coverage", ".nyc_output", "__pycache__", "vendor",
  "target", ".gradle",
]);

/** Recursively walk a directory and return all scannable file paths. */
async function walkDir(dir: string, files: string[] = []): Promise<string[]> {
  let entries: string[];
  try {
    entries = await fs.readdir(dir);
  } catch {
    return files;
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = path.join(dir, entry);
    try {
      const st = await fs.stat(full);
      if (st.isDirectory()) {
        await walkDir(full, files);
      } else if (st.isFile()) {
        if (SCANNABLE_EXTENSIONS.has(path.extname(entry).toLowerCase())) {
          files.push(full);
        }
      }
    } catch {
      // skip unreadable entries
    }
  }
  return files;
}

export class FileDiscoveryStage implements PipelineStage {
  name = "FileDiscoveryStage";
  isCritical = true;

  async execute(context: AnalysisContext): Promise<void> {
    if (!context.repositoryPath) {
      throw new Error("[FileDiscoveryStage] No repository path provided");
    }

    console.log(`[FileDiscoveryStage] Discovering files in: ${context.repositoryPath}`);

    let stat: Awaited<ReturnType<typeof fs.stat>>;
    try {
      stat = await fs.stat(context.repositoryPath);
    } catch (e: any) {
      throw new Error(`[FileDiscoveryStage] Repository path does not exist: ${context.repositoryPath} — ${e.message}`);
    }

    if (stat.isFile()) {
      // Single-file scan (paste mode)
      context.files.push(context.repositoryPath);
      try {
        const content = await fs.readFile(context.repositoryPath, "utf8");
        context.fileContents[context.repositoryPath] = content;
        context.fileContents[path.basename(context.repositoryPath)] = content;
      } catch (e: any) {
        throw new Error(`[FileDiscoveryStage] Cannot read file: ${e.message}`);
      }
      console.log(`[FileDiscoveryStage] Single file mode. 1 file indexed.`);
    } else {
      // Directory mode — GitHub repo. Walk the entire extracted tree.
      // GitHub zips extract as: extracted/<owner>-<repo>-<sha>/...
      // We need to find the actual root (one level down from the extracted/ dir).
      let scanRoot = context.repositoryPath;
      try {
        const topLevel = await fs.readdir(context.repositoryPath);
        const singleDirCandidates: string[] = [];
        for (const name of topLevel) {
          if (SKIP_DIRS.has(name)) continue;
          const full = path.join(context.repositoryPath, name);
          try {
            const st = await fs.stat(full);
            if (st.isDirectory()) singleDirCandidates.push(name);
          } catch { /* skip */ }
        }
        if (singleDirCandidates.length === 1) {
          scanRoot = path.join(context.repositoryPath, singleDirCandidates[0]);
          console.log(`[FileDiscoveryStage] Resolved GitHub archive root: ${scanRoot}`);
        }
      } catch {
        // Stay at context.repositoryPath if readdir fails
      }

      const discoveredFiles = await walkDir(scanRoot);
      context.files = discoveredFiles;

      // Load file contents (cap at 500 files / 512KB per file to avoid OOM)
      let loaded = 0;
      for (const filePath of discoveredFiles) {
        const rel = path.relative(scanRoot, filePath).replace(/\\/g, "/");
        if (loaded >= 500) {
          context.skippedFiles.push({ path: rel, reason: "MAX_FILES_LIMIT" });
          continue;
        }
        try {
          const fileStat = await fs.stat(filePath);
          if (fileStat.size > 512 * 1024) {
            context.skippedFiles.push({ path: rel, reason: "SIZE_LIMIT" });
            continue;
          }
          const content = await fs.readFile(filePath, "utf8");
          context.fileContents[filePath] = content;
          // Also index by relative path from scanRoot for Semgrep result matching
          context.fileContents[rel] = content;
          loaded++;
        } catch {
          context.skippedFiles.push({ path: rel, reason: "BINARY_OR_UNREADABLE" });
        }
      }

      // Expose the resolved scan root for engines (Semgrep needs the actual dir)
      context.repositoryPath = scanRoot;

      console.log(
        `[FileDiscoveryStage] Discovered ${discoveredFiles.length} files, loaded ${loaded} into memory, skipped ${context.skippedFiles.length}. Scan root: ${scanRoot}`
      );
    }
  }
}
