import fs from "fs/promises";
import os from "os";
import path from "path";
import AdmZip from "adm-zip";
import { createClient } from "@supabase/supabase-js";

export class WorkspaceManager {
  private tempDir: string = "";
  private supabase: any;

  constructor() {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
    this.supabase = createClient(supabaseUrl, supabaseAnonKey);
  }

  async setupWorkspace(
    code?: string, 
    language: string = "javascript", 
    bucketPath?: string, 
    bucketName: string = "uploads",
    fileName?: string,
    localZipPath?: string
  ): Promise<{ targetPath: string, originalFileName: string, tempDir: string }> {
    this.tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "scan-"));
    let targetPathToScan = "";
    
    // Fix: Path Traversal / Arbitrary File Write
    // Force path.basename to strip any directory traversal characters
    let rawFileName = fileName || (bucketPath ? bucketPath.split('/').pop() : "upload.tmp") || "upload.tmp";
    const originalFileName = path.basename(rawFileName);

    if (bucketPath) {
      const { data, error } = await this.supabase.storage.from(bucketName).download(bucketPath);
      if (error || !data) {
        throw new Error(`Failed to download file from Supabase: ${error?.message || "No data"}`);
      }

      const tempFilePath = path.join(this.tempDir, originalFileName);
      const arrayBuffer = await data.arrayBuffer();
      await fs.writeFile(tempFilePath, Buffer.from(arrayBuffer));
      
      if (tempFilePath.endsWith('.zip')) {
        const extractDir = path.join(this.tempDir, "extracted");
        await fs.mkdir(extractDir, { recursive: true });
        
        const zip = new AdmZip(tempFilePath);
        
        // Fix: Zip Slip Vulnerability
        // Validate all entries before extraction
        const zipEntries = zip.getEntries();
        for (const entry of zipEntries) {
          const entryName = entry.entryName;
          if (entryName.includes("../") || entryName.includes("..\\") || entryName.startsWith("/") || entryName.startsWith("\\")) {
             throw new Error("Invalid ZIP entry detected: Possible Zip Slip attack");
          }
        }
        
        zip.extractAllTo(extractDir, true);
        targetPathToScan = extractDir;
      } else {
        targetPathToScan = tempFilePath;
      }
    } else if (code !== undefined) {
      const ext = language === "javascript" ? ".js" : language === "typescript" ? ".ts" : ".txt";
      const genFileName = `scan-${Date.now()}${ext}`;
      targetPathToScan = path.join(this.tempDir, genFileName);
      await fs.writeFile(targetPathToScan, code);
    } else if (localZipPath) {
      const extractDir = path.join(this.tempDir, "extracted");
      await fs.mkdir(extractDir, { recursive: true });
      
      const zip = new AdmZip(localZipPath);
      
      // Fix: Zip Slip Vulnerability
      const zipEntries = zip.getEntries();
      for (const entry of zipEntries) {
        const entryName = entry.entryName;
        if (entryName.includes("../") || entryName.includes("..\\") || entryName.startsWith("/") || entryName.startsWith("\\")) {
           throw new Error("Invalid ZIP entry detected: Possible Zip Slip attack");
        }
      }
      
      zip.extractAllTo(extractDir, true);
      targetPathToScan = extractDir;
      
      // Cleanup the original zip file since we extracted it
      await fs.unlink(localZipPath).catch(() => {});
    } else {
      throw new Error("No code or file provided");
    }

    return { targetPath: targetPathToScan, originalFileName, tempDir: this.tempDir };
  }

  async cleanup(): Promise<void> {
    if (this.tempDir) {
      await fs.rm(this.tempDir, { recursive: true, force: true }).catch(err => {
        console.error("Failed to delete temp directory", err);
      });
    }
  }
}
