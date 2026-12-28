import { AnalysisContext } from "../context/AnalysisContext";
import { RawEngineResult } from "../models/RawEngineResult";
import { SecurityEnginePlugin } from "./SecurityEnginePlugin";
import { execFile } from "child_process";
import { promisify } from "util";
import path from "path";
import fs from "fs/promises";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { normalizeCweId } from "../scoring/securityScore";

const execFileAsync = promisify(execFile);

export interface SemgrepRunAttempt {
  args: string[];
  stdout: string;
  stderr: string;
  exitCode: number | null;
  parsed: any | null;
  errorMessage?: string;
}

export async function resolveSemgrepConfig(): Promise<string | null> {
  const candidates = [
    path.join(process.cwd(), "semgrep.yml"),
    path.join(process.cwd(), "semgrep.yaml"),
    path.join(process.cwd(), ".semgrep.yml"),
    "/app/semgrep.yml",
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

function buildSemgrepArgs(targetPath: string, configs: string[]): string[] {
  const args = ["scan"];
  for (const cfg of configs) {
    args.push("--config", cfg);
  }
  args.push(
    "--json",
    "--metrics=off",
    "--timeout",
    "120",
    "--max-memory",
    "768",
    targetPath
  );
  return args;
}

async function runSemgrepOnce(semgrepBin: string, args: string[]): Promise<SemgrepRunAttempt> {
  try {
    const { stdout, stderr } = await execFileAsync(semgrepBin, args, {
      maxBuffer: 50 * 1024 * 1024,
      timeout: 180_000,
    });
    let parsed: any | null = null;
    if (stdout && stdout.trim()) {
      try {
        parsed = JSON.parse(stdout);
      } catch {
        parsed = null;
      }
    }
    return { args, stdout: stdout || "", stderr: stderr || "", exitCode: 0, parsed };
  } catch (error: unknown) {
    const err = error as { stdout?: string; stderr?: string; code?: number; message?: string };
    const stdout = err.stdout || "";
    const stderr = err.stderr || "";
    let parsed: any | null = null;
    if (stdout.trim()) {
      try {
        parsed = JSON.parse(stdout);
      } catch {
        parsed = null;
      }
    }
    return {
      args,
      stdout,
      stderr,
      exitCode: typeof err.code === "number" ? err.code : 1,
      parsed,
      errorMessage: err.message || "Semgrep execution failed",
    };
  }
}

export class SemgrepEngine implements SecurityEnginePlugin {
  async initialize(): Promise<void> {}

  async scan(context: AnalysisContext): Promise<RawEngineResult[]> {
    if (!context.repositoryPath) {
      throw new Error("SemgrepEngine: repositoryPath is empty.");
    }

    const semgrepBin = getEnv().SEMGREP_BIN_PATH;
    const targetFileCount = context.files.length;

    try {
      await execFileAsync(semgrepBin, ["--version"], { timeout: 15_000 });
    } catch (error: unknown) {
      const err = error as { message?: string; code?: number | string };
      const msg = `Semgrep binary unavailable (${semgrepBin}): ${err.message || err.code || "not found"}`;
      logger.error(msg, error, { semgrepBin, targetFileCount });
      throw new Error(msg);
    }

    const semgrepConfigPath = await resolveSemgrepConfig();
    if (!semgrepConfigPath) {
      logger.warn("Local semgrep.yml not found; relying on --config auto", { cwd: process.cwd() });
    } else {
      logger.info("Resolved local Semgrep config", { semgrepConfigPath, targetFileCount });
    }

    const primaryConfigs = semgrepConfigPath ? [semgrepConfigPath, "auto"] : ["auto"];
    const primaryArgs = buildSemgrepArgs(context.repositoryPath, primaryConfigs);
    logger.info("Running Semgrep scan", { semgrepBin, args: primaryArgs, targetFileCount });

    let attempt = await runSemgrepOnce(semgrepBin, primaryArgs);
    const primaryHasFatalErrors =
      attempt.parsed &&
      Array.isArray(attempt.parsed.errors) &&
      attempt.parsed.errors.length > 0 &&
      (!Array.isArray(attempt.parsed.results) || attempt.parsed.results.length === 0);

    // If `--config auto` failed (network timeout, registry unreachable, or fatal error),
    // automatically fall back to local `semgrep.yml` ONLY.
    if ((!attempt.parsed || attempt.exitCode !== 0 && !attempt.parsed?.results) || primaryHasFatalErrors) {
      if (semgrepConfigPath) {
        const fallbackReason = attempt.stderr.trim() || attempt.errorMessage || "registry/auto config failed";
        logger.warn("Semgrep --config auto failed; falling back to local semgrep.yml only", {
          exitCode: attempt.exitCode,
          semgrepConfigPath,
          stderrPreview: fallbackReason.slice(0, 400),
        });
        context.errors.push({
          stage: "StaticAnalysisStage",
          severity: "WARNING",
          message: `Semgrep --config auto failed (exit=${attempt.exitCode}); fell back to local semgrep.yml only. ${fallbackReason.slice(0, 250)}`,
        });

        const fallbackArgs = buildSemgrepArgs(context.repositoryPath, [semgrepConfigPath]);
        attempt = await runSemgrepOnce(semgrepBin, fallbackArgs);
      }
    }

    if (!attempt.parsed) {
      const stderrPreview = attempt.stderr.trim().slice(0, 500);
      const diagnosticMsg =
        `Semgrep failed without valid JSON output ` +
        `(exitCode=${attempt.exitCode}, files=${targetFileCount}, ` +
        `semgrepYml=${semgrepConfigPath || "missing"}, args=${JSON.stringify(attempt.args)}, ` +
        `stderr=${stderrPreview || attempt.errorMessage || "empty"})`;
      logger.error(diagnosticMsg);
      throw new Error(diagnosticMsg);
    }

    if (Array.isArray(attempt.parsed.errors) && attempt.parsed.errors.length > 0) {
      const firstErr = attempt.parsed.errors[0];
      const errSummary = typeof firstErr === "string" ? firstErr : firstErr?.message || JSON.stringify(firstErr);
      logger.warn("Semgrep reported scan errors", {
        errorCount: attempt.parsed.errors.length,
        sample: errSummary.slice(0, 300),
      });
      context.errors.push({
        stage: "StaticAnalysisStage",
        severity: "WARNING",
        message: `Semgrep reported ${attempt.parsed.errors.length} warning(s): ${errSummary.slice(0, 250)}`,
      });
    }

    const results = attempt.parsed.results || [];
    logger.info("Parsed Semgrep findings", {
      count: results.length,
      exitCode: attempt.exitCode,
      targetFileCount,
      semgrepConfigPath: semgrepConfigPath || "auto-only",
    });

    const findings: RawEngineResult[] = [];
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
        cwe: normalizeCweId(r.extra?.metadata?.cwe) || "",
        owasp: Array.isArray(r.extra?.metadata?.owasp)
          ? r.extra.metadata.owasp[0]
          : r.extra?.metadata?.owasp || "",
        extra: r.extra,
        source: "STATIC",
      });
    }

    return findings;
  }

  async shutdown(): Promise<void> {}
}
