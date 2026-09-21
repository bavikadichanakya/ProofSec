import { AnalysisContext } from "../context/AnalysisContext";
import { RawEngineResult } from "../models/RawEngineResult";
import { SecurityEnginePlugin } from "./SecurityEnginePlugin";
import { execFile } from "child_process";
import { promisify } from "util";
import path from "path";
import fs from "fs/promises";

const execFileAsync = promisify(execFile);

// Resolve the semgrep config YAML path relative to the project root (process.cwd()),
// NOT relative to __dirname which in Next.js Turbopack points into .next/
function resolveSemgrepConfig(): string | null {
  const candidates = [
    path.join(process.cwd(), "semgrep.yml"),
    path.join(process.cwd(), "semgrep.yaml"),
    path.join(process.cwd(), ".semgrep.yml"),
  ];
  for (const c of candidates) {
    try {
      require("fs").statSync(c);
      return c;
    } catch {
      // not found
    }
  }
  return null;
}

export class SemgrepEngine implements SecurityEnginePlugin {
  async initialize(): Promise<void> {}

  async scan(context: AnalysisContext): Promise<RawEngineResult[]> {
    if (!context.repositoryPath) return [];

    const semgrepBin = process.env.SEMGREP_BIN_PATH || "semgrep";

    // Check if semgrep is available before attempting to run it
    try {
      await execFileAsync(semgrepBin, ["--version"]);
    } catch {
      console.warn(`[SemgrepEngine] semgrep not found at '${semgrepBin}'. Skipping static analysis. Set SEMGREP_BIN_PATH env var if semgrep is installed elsewhere.`);
      return [];
    }

    const semgrepConfigPath = resolveSemgrepConfig();

    // Build args: always use --config auto, optionally add local config
    const args = [
      "scan",
      "--config", "auto",
      "--json",
      "--timeout", "120",
      "--max-memory", "1024",
      context.repositoryPath,
    ];

    if (semgrepConfigPath) {
      // Replace "auto" with our custom config path
      args[2] = semgrepConfigPath;
      console.log(`[SemgrepEngine] Using custom config: ${semgrepConfigPath}`);
    }

    console.log(`[SemgrepEngine] Running: ${semgrepBin} ${args.join(" ")}`);

    let semgrepOutput = "";
    try {
      const { stdout } = await execFileAsync(semgrepBin, args, {
        maxBuffer: 50 * 1024 * 1024, // 50MB
        timeout: 180_000, // 3 min
      });
      semgrepOutput = stdout;
    } catch (error: any) {
      // Semgrep exits with code 1 when it finds issues — stdout still contains JSON
      if (error.stdout) {
        semgrepOutput = error.stdout;
        console.log(`[SemgrepEngine] Semgrep exited with code ${error.code} (normal when findings exist)`);
      } else {
        console.error(`[SemgrepEngine] Execution failed: ${error.message}`);
        return [];
      }
    }

    if (!semgrepOutput) return [];

    const findings: RawEngineResult[] = [];
    try {
      const parsed = JSON.parse(semgrepOutput);
      const results = parsed.results || [];
      console.log(`[SemgrepEngine] Parsed ${results.length} findings from Semgrep`);
      for (const r of results) {
        findings.push({
          engine: "Semgrep",
          ruleId: r.check_id || r.rule_id || "unknown",
          file: r.path,
          line: r.start?.line || 0,
          endLine: r.end?.line || r.start?.line || 0,
          message: r.extra?.message || r.extra?.lines || "",
          severity: r.extra?.severity || "INFO",
          snippet: r.extra?.lines || "",
          cwe: Array.isArray(r.extra?.metadata?.cwe)
            ? r.extra.metadata.cwe[0]
            : r.extra?.metadata?.cwe || "",
          owasp: Array.isArray(r.extra?.metadata?.owasp)
            ? r.extra.metadata.owasp[0]
            : r.extra?.metadata?.owasp || "",
          extra: r.extra,
          source: "STATIC",
        });
      }
    } catch (e: any) {
      console.error(`[SemgrepEngine] Failed to parse JSON output: ${e.message}`);
      console.error(`[SemgrepEngine] Raw output (first 500 chars): ${semgrepOutput.slice(0, 500)}`);
    }

    return findings;
  }

  async shutdown(): Promise<void> {}
}
