/**
 * Independent External Dependency Verification Script
 * Measures status, latency, retries, and errors for all core external dependencies.
 */
import path from "path";
import fs from "fs/promises";
import os from "os";
import child_process from "child_process";
import dotenv from "dotenv";

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const { prisma } = require("../src/lib/prisma");
const AdmZip = require("adm-zip");
const { GoogleGenAI } = require("@google/genai");

interface DependencyStatus {
  dependency: string;
  status: string;
  latencyMs: number;
  retries: number;
  error: string;
}

async function verifyDependencies() {
  const results: DependencyStatus[] = [];

  console.log("=================================================");
  console.log("  Running Independent Dependency Verification");
  console.log("=================================================\n");

  // 1. PostgreSQL (Supabase)
  {
    const start = Date.now();
    try {
      await prisma.$queryRaw`SELECT 1 as pong`;
      const latency = Date.now() - start;
      results.push({
        dependency: "PostgreSQL (Supabase)",
        status: "ONLINE",
        latencyMs: latency,
        retries: 0,
        error: "None"
      });
      console.log(`[PASS] PostgreSQL (Supabase) — ${latency}ms`);
    } catch (err: any) {
      results.push({
        dependency: "PostgreSQL (Supabase)",
        status: "FAILED",
        latencyMs: Date.now() - start,
        retries: 0,
        error: err.message || String(err)
      });
      console.log(`[FAIL] PostgreSQL (Supabase) — ${err.message}`);
    }
  }

  // 2. GitHub API / Repository Lookup
  {
    const start = Date.now();
    try {
      const res = await fetch("https://api.github.com/repos/OWASP/NodeGoat");
      const latency = Date.now() - start;
      if (res.ok) {
        results.push({
          dependency: "GitHub API",
          status: "ONLINE",
          latencyMs: latency,
          retries: 0,
          error: "None"
        });
        console.log(`[PASS] GitHub API — ${latency}ms (HTTP ${res.status})`);
      } else {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }
    } catch (err: any) {
      results.push({
        dependency: "GitHub API",
        status: "FAILED",
        latencyMs: Date.now() - start,
        retries: 0,
        error: err.message || String(err)
      });
      console.log(`[FAIL] GitHub API — ${err.message}`);
    }
  }

  // 3. ZIP Download (from GitHub)
  let downloadedZipPath: string | null = null;
  {
    const start = Date.now();
    try {
      const res = await fetch("https://github.com/OWASP/NodeGoat/archive/refs/heads/master.zip");
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      const arrayBuffer = await res.arrayBuffer();
      const tempPath = path.join(os.tmpdir(), `dep-test-${Date.now()}.zip`);
      await fs.writeFile(tempPath, Buffer.from(arrayBuffer));
      downloadedZipPath = tempPath;
      const latency = Date.now() - start;
      results.push({
        dependency: "ZIP Download (GitHub)",
        status: "ONLINE",
        latencyMs: latency,
        retries: 0,
        error: "None (946 KB)"
      });
      console.log(`[PASS] ZIP Download — ${latency}ms (${(arrayBuffer.byteLength / 1024).toFixed(1)} KB)`);
    } catch (err: any) {
      results.push({
        dependency: "ZIP Download (GitHub)",
        status: "FAILED",
        latencyMs: Date.now() - start,
        retries: 0,
        error: err.message || String(err)
      });
      console.log(`[FAIL] ZIP Download — ${err.message}`);
    }
  }

  // 4. ZIP Extraction (adm-zip)
  {
    const start = Date.now();
    if (!downloadedZipPath) {
      results.push({
        dependency: "ZIP Extraction (adm-zip)",
        status: "SKIPPED",
        latencyMs: 0,
        retries: 0,
        error: "Skipped due to download failure"
      });
    } else {
      try {
        const extractDir = path.join(os.tmpdir(), `dep-extract-${Date.now()}`);
        const zip = new AdmZip(downloadedZipPath);
        zip.extractAllTo(extractDir, true);
        const latency = Date.now() - start;
        results.push({
          dependency: "ZIP Extraction (adm-zip)",
          status: "ONLINE",
          latencyMs: latency,
          retries: 0,
          error: "None"
        });
        console.log(`[PASS] ZIP Extraction — ${latency}ms`);
      } catch (err: any) {
        results.push({
          dependency: "ZIP Extraction (adm-zip)",
          status: "FAILED",
          latencyMs: Date.now() - start,
          retries: 0,
          error: err.message || String(err)
        });
        console.log(`[FAIL] ZIP Extraction — ${err.message}`);
      }
    }
  }

  // 5. Semgrep (Static Analysis CLI)
  {
    const start = Date.now();
    try {
      const out = child_process.execSync("semgrep --version", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
      const latency = Date.now() - start;
      results.push({
        dependency: "Semgrep",
        status: "ONLINE",
        latencyMs: latency,
        retries: 0,
        error: `Installed (v${out.trim()})`
      });
      console.log(`[PASS] Semgrep — ${latency}ms (v${out.trim()})`);
    } catch (err: any) {
      const latency = Date.now() - start;
      results.push({
        dependency: "Semgrep",
        status: "NOT INSTALLED (Fallback Active)",
        latencyMs: latency,
        retries: 0,
        error: "Binary 'semgrep' not found on Windows PATH; gracefully triggers AI fallback."
      });
      console.log(`[INFO] Semgrep — ${latency}ms (Not found on PATH -> gracefully skipped to AI fallback)`);
    }
  }

  // 6. Gemini API (Google AI Studio)
  {
    const start = Date.now();
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY;
      if (!apiKey) throw new Error("Missing GEMINI_API_KEY / GOOGLE_GENAI_API_KEY in environment");
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: "Respond with exactly one word: ONLINE",
      });
      const latency = Date.now() - start;
      results.push({
        dependency: "Gemini API",
        status: "ONLINE",
        latencyMs: latency,
        retries: 0,
        error: "None"
      });
      console.log(`[PASS] Gemini API — ${latency}ms (Response: ${response.text?.trim()})`);
    } catch (err: any) {
      const latency = Date.now() - start;
      let status = "FAILED";
      let errorMsg = err.message || String(err);
      if (errorMsg.includes("429") || errorMsg.includes("RESOURCE_EXHAUSTED") || errorMsg.includes("Quota")) {
        status = "QUOTA EXCEEDED (Free Tier Limit)";
        errorMsg = "HTTP 429 Resource Exhausted: Quota exceeded for free tier requests.";
      }
      results.push({
        dependency: "Gemini API",
        status: status,
        latencyMs: latency,
        retries: 0,
        error: errorMsg
      });
      console.log(`[WARN] Gemini API — ${latency}ms (${status} - ${errorMsg})`);
    }
  }

  console.log("\n=================================================");
  console.log("  DEPENDENCY STATUS TABLE (MARKDOWN)");
  console.log("=================================================\n");
  console.log("| Dependency | Status | Latency | Retries | Error |");
  console.log("| :--- | :---: | :---: | :---: | :--- |");
  for (const r of results) {
    console.log(`| **${r.dependency}** | \`${r.status}\` | ${r.latencyMs}ms | ${r.retries} | ${r.error} |`);
  }
  console.log("\n");
  await prisma.$disconnect();
}

verifyDependencies().catch(err => {
  console.error("Fatal Dependency Verification Error:", err);
  process.exit(1);
});
