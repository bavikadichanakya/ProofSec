import { AnalysisContext } from "../context/AnalysisContext";
import { RawEngineResult } from "../models/RawEngineResult";
import { SecurityEnginePlugin } from "./SecurityEnginePlugin";
import { execFile } from "child_process";
import { promisify } from "util";
import path from "path";
import fs from "fs/promises";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

const execFileAsync = promisify(execFile);

async function resolveSemgrepConfig(): Promise<string | null> {
  const candidates = [
    path.join(process.cwd(), "semgrep.yml"),
    path.join(process.cwd(), "semgrep.yaml"),
    path.join(process.cwd(), ".semgrep.yml"),
  ];
  for (const candidate of candidates) {
    try {
      await fs.stat(candidate);
      return candidate;
    } catch {
      // candidate does not exist
    }
  }
  return null;
}

export class SemgrepEngine implements SecurityEnginePlugin {
  async initialize(): Promise<void> {}

  async scan(context: AnalysisContext): Promise<RawEngineResult[]> {
    if (!context.repositoryPath) return [];

    const semgrepBin = getEnv().SEMGREP_BIN_PATH;

    try {
      await execFileAsync(semgrepBin, ["--version"]);
    } catch {
      logger.warn("Semgrep binary not available; skipping static analysis", { semgrepBin });
      return [];
    }

    const semgrepConfigPath = await resolveSemgrepConfig();

    const args = [
      "scan",
      "--config",
      "auto",
      "--json",
      "--timeout",
      "120",
      "--max-memory",
      "1024",
      context.repositoryPath,
    ];

    if (semgrepConfigPath) {
      args.splice(2, 0, "--config", semgrepConfigPath);
      logger.info("Using custom Semgrep config", { semgrepConfigPath });
    }

    logger.info("Running Semgrep scan", { semgrepBin, target: context.repositoryPath });

    let semgrepOutput = "";
    try {
      const { stdout } = await execFileAsync(semgrepBin, args, {
        maxBuffer: 50 * 1024 * 1024,
        timeout: 180_000,
      });
      semgrepOutput = stdout;
    } catch (error: unknown) {
      const err = error as { stdout?: string; code?: number; message?: string };
      if (err.stdout) {
        semgrepOutput = err.stdout;
        logger.debug("Semgrep exited with findings", { exitCode: err.code });
      } else {
        logger.error("Semgrep execution failed", error);
        return [];
      }
    }

    if (!semgrepOutput) return [];

    const findings: RawEngineResult[] = [];
    try {
      const parsed = JSON.parse(semgrepOutput);
      const results = parsed.results || [];
      logger.info("Parsed Semgrep findings", { count: results.length });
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
    } catch (error) {
      logger.error("Failed to parse Semgrep JSON output", error, {
        preview: semgrepOutput.slice(0, 300),
      });
    }

    return findings;
  }

  async shutdown(): Promise<void> {}
}
