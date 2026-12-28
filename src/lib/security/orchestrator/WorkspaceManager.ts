import fs from "fs/promises";
import os from "os";
import path from "path";
import AdmZip from "adm-zip";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

export const MAX_ZIP_ENTRIES = 2000;
export const MAX_ZIP_SINGLE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_ZIP_TOTAL_BYTES = 100 * 1024 * 1024;      // 100 MB
export const MAX_ZIP_COMPRESSION_RATIO = 100;
const RATIO_CHECK_MIN_UNCOMPRESSED_BYTES = 1024 * 1024;  // 1 MB

export interface ZipEntryMetadata {
  entryName: string;
  unixMode: number;
  uncompressedSize: number;
  compressedSize: number;
}

/**
 * Validates ZIP entry paths, symlinks, and ZIP-bomb resource limits
 * (entry count, per-file size, total uncompressed size, compression ratio).
 */
export function validateZipEntries(
  entries: ZipEntryMetadata[],
  extractDir: string
): void {
  if (entries.length > MAX_ZIP_ENTRIES) {
    throw new Error(
      `ZIP bomb protection: archive contains ${entries.length} entries (max ${MAX_ZIP_ENTRIES})`
    );
  }

  const resolvedRoot = path.resolve(extractDir);
  let totalUncompressed = 0;

  for (const entry of entries) {
    const { entryName, unixMode, uncompressedSize, compressedSize } = entry;
    if (
      entryName.includes("\0") ||
      entryName.includes("..") ||
      entryName.startsWith("/") ||
      entryName.startsWith("\\")
    ) {
      throw new Error("Invalid ZIP entry detected: Possible Zip Slip attack");
    }
    if (unixMode === 0o120000) {
      throw new Error("Invalid ZIP entry detected: Symlinks are not permitted");
    }
    const targetPath = path.resolve(extractDir, entryName);
    if (!targetPath.startsWith(resolvedRoot + path.sep) && targetPath !== resolvedRoot) {
      throw new Error("Invalid ZIP entry detected: Path escapes extraction root");
    }

    if (uncompressedSize > MAX_ZIP_SINGLE_FILE_BYTES) {
      throw new Error(
        `ZIP bomb protection: entry '${entryName}' exceeds 10 MB uncompressed limit`
      );
    }

    totalUncompressed += Math.max(0, uncompressedSize);
    if (totalUncompressed > MAX_ZIP_TOTAL_BYTES) {
      throw new Error(
        "ZIP bomb protection: total uncompressed size exceeds 100 MB limit"
      );
    }

    if (
      compressedSize > 0 &&
      uncompressedSize > RATIO_CHECK_MIN_UNCOMPRESSED_BYTES &&
      uncompressedSize / compressedSize > MAX_ZIP_COMPRESSION_RATIO
    ) {
      throw new Error(
        `ZIP bomb protection: entry '${entryName}' exceeds ${MAX_ZIP_COMPRESSION_RATIO}:1 compression ratio`
      );
    }
  }
}

/**
 * Safely extracts a ZIP archive after verifying all entries against Zip Slip traversal and ZIP bombs.
 */
async function extractZipSafely(zipPath: string, extractDir: string): Promise<void> {
  await fs.mkdir(extractDir, { recursive: true });
  const zip = new AdmZip(zipPath);
  const rawEntries = zip.getEntries();

  const metadata: ZipEntryMetadata[] = rawEntries.map((entry) => ({
    entryName: entry.entryName,
    unixMode: (entry.header.attr >>> 16) & 0o170000,
    uncompressedSize: Number(entry.header.size) || 0,
    compressedSize: Number(entry.header.compressedSize) || 0,
  }));

  validateZipEntries(metadata, extractDir);
  zip.extractAllTo(extractDir, true);
}

export class WorkspaceManager {
  private tempDir = "";
  private supabase: SupabaseClient | null = null;

  private getSupabaseClient(): SupabaseClient {
    if (!this.supabase) {
      const { url, anonKey } = requireSupabaseEnv();
      this.supabase = createClient(url, anonKey);
    }
    return this.supabase;
  }

  async setupWorkspace(
    code?: string,
    language = "javascript",
    bucketPath?: string,
    bucketName = "uploads",
    fileName?: string,
    localZipPath?: string
  ): Promise<{ targetPath: string; originalFileName: string; tempDir: string }> {
    this.tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "scan-"));
    let targetPathToScan = "";

    const rawFileName =
      fileName || (bucketPath ? bucketPath.split("/").pop() : "upload.tmp") || "upload.tmp";
    const originalFileName = path.basename(rawFileName);

    try {
      if (bucketPath) {
        const supabase = this.getSupabaseClient();
        const { data, error } = await supabase.storage.from(bucketName).download(bucketPath);
        if (error || !data) {
          throw new Error(`Failed to download file from Supabase: ${error?.message || "No data"}`);
        }

        const tempFilePath = path.join(this.tempDir, originalFileName);
        const arrayBuffer = await data.arrayBuffer();
        await fs.writeFile(tempFilePath, Buffer.from(arrayBuffer));

        if (tempFilePath.endsWith(".zip")) {
          const extractDir = path.join(this.tempDir, "extracted");
          await extractZipSafely(tempFilePath, extractDir);
          targetPathToScan = extractDir;
        } else {
          targetPathToScan = tempFilePath;
        }
      } else if (code !== undefined) {
        const ext = language === "javascript" ? ".js" : language === "typescript" ? ".ts" : ".txt";
        const genFileName = `scan-${Date.now()}${ext}`;
        targetPathToScan = path.join(this.tempDir, genFileName);
        await fs.writeFile(targetPathToScan, code, "utf8");
      } else if (localZipPath) {
        const extractDir = path.join(this.tempDir, "extracted");
        await extractZipSafely(localZipPath, extractDir);
        targetPathToScan = extractDir;
        await fs.unlink(localZipPath).catch(() => {});
      } else {
        throw new Error("No code or file provided");
      }
    } catch (err) {
      await this.cleanup();
      throw err;
    }

    return { targetPath: targetPathToScan, originalFileName, tempDir: this.tempDir };
  }

  async cleanup(): Promise<void> {
    if (this.tempDir) {
      await fs.rm(this.tempDir, { recursive: true, force: true }).catch((err) => {
        logger.error("Failed to delete temp directory", err, { tempDir: this.tempDir });
      });
      this.tempDir = "";
    }
  }
}
