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

function buildSemgrepArgs(targetPath: string, config: string): string[] {
  return [
    "scan",
    "--config",
    config,
    "--json",
    "--metrics=off",
    "--timeout",
    "120",
    "--max-memory",
    "768",
    targetPath,
  ];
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
      } catch (parseErr) {
        console.error("[SemgrepEngine] Failed to parse stdout JSON on exit 0:", parseErr);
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
      } catch (parseErr) {
        console.error("[SemgrepEngine] Failed to parse stdout JSON on non-zero exit:", parseErr);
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

function mapSemgrepResults(results: any[]): RawEngineResult[] {
  const mapped: RawEngineResult[] = [];
  for (const r of results) {
    mapped.push({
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
  return mapped;
}

export class SemgrepEngine implements SecurityEnginePlugin {
  async initialize(): Promise<void> {}

  async scan(context: AnalysisContext): Promise<RawEngineResult[]> {
    if (!context.repositoryPath) {
      throw new Error("SemgrepEngine: repositoryPath is empty.");
    }

    const semgrepBin = getEnv().SEMGREP_BIN_PATH;
    const targetDir = context.repositoryPath;
    const fileCount = context.files.length;

    try {
      await execFileAsync(semgrepBin, ["--version"], { timeout: 15_000 });
    } catch (error: unknown) {
      const err = error as { message?: string; code?: number | string };
      const msg = `Semgrep binary unavailable (${semgrepBin}): ${err.message || err.code || "not found"}`;
      console.error(`[SemgrepEngine] ${msg} (targetDir=${targetDir}, fileCount=${fileCount})`);
      logger.error(msg, error, { semgrepBin, targetDir, fileCount });
      throw new Error(msg);
    }

    const semgrepConfigPath = await resolveSemgrepConfig();
    const collectedFindings: RawEngineResult[] = [];
    const seenKeys = new Set<string>();

    const appendUnique = (items: RawEngineResult[]) => {
      for (const item of items) {
        const key = `${item.ruleId}:${item.file}:${item.line}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          collectedFindings.push(item);
        }
      }
    };

    // 1. Run local semgrep.yml FIRST (fast, offline, deterministic)
    if (semgrepConfigPath) {
      const localArgs = buildSemgrepArgs(targetDir, semgrepConfigPath);
      console.log(`[SemgrepEngine] Running local config: ${semgrepBin} ${localArgs.join(" ")} (fileCount=${fileCount})`);
      const localAttempt = await runSemgrepOnce(semgrepBin, localArgs);

      console.log(
        `[SemgrepEngine] Local scan finished: exitCode=${localAttempt.exitCode}, results=${localAttempt.parsed?.results?.length ?? 0}, targetDir=${targetDir}, fileCount=${fileCount}`
      );
      if (localAttempt.stderr.trim()) {
        console.log(`[SemgrepEngine] Local stderr preview: ${localAttempt.stderr.trim().slice(0, 400)}`);
      }

      if (!localAttempt.parsed) {
        const msg =
          `Semgrep local scan failed without valid JSON ` +
          `(exitCode=${localAttempt.exitCode}, targetDir=${targetDir}, fileCount=${fileCount}, ` +
          `stderr=${localAttempt.stderr.trim().slice(0, 400) || localAttempt.errorMessage || "empty"})`;
        console.error(`[SemgrepEngine] ${msg}`);
        logger.error(msg);
        throw new Error(msg);
      }

      if (Array.isArray(localAttempt.parsed.errors) && localAttempt.parsed.errors.length > 0) {
        const errPreview = JSON.stringify(localAttempt.parsed.errors[0]).slice(0, 300);
        console.warn(`[SemgrepEngine] Local scan warnings (${localAttempt.parsed.errors.length}): ${errPreview}`);
        context.errors.push({
          stage: "StaticAnalysisStage",
          severity: "WARNING",
          message: `Semgrep local scan reported ${localAttempt.parsed.errors.length} warning(s): ${errPreview}`,
        });
      }

      appendUnique(mapSemgrepResults(localAttempt.parsed.results || []));
    } else {
      console.warn(`[SemgrepEngine] Local semgrep.yml not found in cwd=${process.cwd()}; will attempt --config auto only.`);
    }

    // 2. Optionally run `--config auto` in an isolated try/catch so registry/network/OOM failures
    //    never discard findings from local semgrep.yml.
    try {
      const autoArgs = buildSemgrepArgs(targetDir, "auto");
      console.log(`[SemgrepEngine] Running optional registry scan (--config auto) on targetDir=${targetDir}`);
      const autoAttempt = await runSemgrepOnce(semgrepBin, autoArgs);

      if (!autoAttempt.parsed || (autoAttempt.exitCode !== 0 && (!autoAttempt.parsed.results || autoAttempt.parsed.results.length === 0))) {
        const reason = autoAttempt.stderr.trim().slice(0, 400) || autoAttempt.errorMessage || `exitCode=${autoAttempt.exitCode}`;
        console.warn(
          `[SemgrepEngine] --config auto failed (exitCode=${autoAttempt.exitCode}, targetDir=${targetDir}, fileCount=${fileCount}); keeping ${collectedFindings.length} local finding(s). Reason: ${reason}`
        );
        logger.warn("Semgrep --config auto failed; keeping local findings", {
          exitCode: autoAttempt.exitCode,
          localFindings: collectedFindings.length,
          reason,
        });
        context.errors.push({
          stage: "StaticAnalysisStage",
          severity: "WARNING",
          message: `Semgrep --config auto failed (exit=${autoAttempt.exitCode}); kept ${collectedFindings.length} local semgrep.yml finding(s). ${reason.slice(0, 200)}`,
        });

        if (!semgrepConfigPath) {
          throw new Error(`Semgrep --config auto failed and no local semgrep.yml was found: ${reason}`);
        }
      } else {
        const autoFindings = mapSemgrepResults(autoAttempt.parsed.results || []);
        console.log(
          `[SemgrepEngine] --config auto finished: exitCode=${autoAttempt.exitCode}, results=${autoFindings.length}, totalUnique=${collectedFindings.length + autoFindings.length}`
        );
        appendUnique(autoFindings);
      }
    } catch (autoErr: unknown) {
      if (!semgrepConfigPath) {
        throw autoErr;
      }
      const msg = autoErr instanceof Error ? autoErr.message : String(autoErr);
      console.warn(`[SemgrepEngine] --config auto threw error; keeping ${collectedFindings.length} local finding(s): ${msg}`);
      context.errors.push({
        stage: "StaticAnalysisStage",
        severity: "WARNING",
        message: `Semgrep --config auto failed (${msg.slice(0, 200)}); kept ${collectedFindings.length} local semgrep.yml finding(s).`,
      });
    }

    return collectedFindings;
  }

  async shutdown(): Promise<void> {}
}
