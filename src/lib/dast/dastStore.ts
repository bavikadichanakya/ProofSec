import fs from "fs/promises";
import path from "path";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { DastScanReport, DastSchedule, DastScheduleSchema } from "./types";

const MAX_REPORTS = 200;

class DastStore {
  private reports: DastScanReport[] = [];
  private schedules = new Map<string, DastSchedule>();
  private initialized = false;

  private getDataDir(): string {
    return path.resolve(/*turbopackIgnore: true*/ process.cwd(), getEnv().GUARDRAIL_DATA_DIR);
  }

  private getReportsFile(): string {
    return path.join(/*turbopackIgnore: true*/ this.getDataDir(), "dast-reports.jsonl");
  }

  private getSchedulesFile(): string {
    return path.join(/*turbopackIgnore: true*/ this.getDataDir(), "dast-schedules.json");
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    if (process.env.DATABASE_URL) {
      return;
    }

    try {
      const rawReports = await fs.readFile(this.getReportsFile(), "utf8");
      const lines = rawReports.split("\n").filter(Boolean).slice(-MAX_REPORTS);
      this.reports = lines.map((l) => JSON.parse(l) as DastScanReport);
    } catch {
      // No reports yet
    }

    try {
      const rawSchedules = await fs.readFile(this.getSchedulesFile(), "utf8");
      const parsed = JSON.parse(rawSchedules) as unknown[];
      for (const item of parsed) {
        const res = DastScheduleSchema.safeParse(item);
        if (res.success) {
          this.schedules.set(res.data.id, res.data);
        }
      }
    } catch {
      // No schedules yet
    }
  }

  async saveReport(report: DastScanReport): Promise<void> {
    this.reports.push(report);
    if (this.reports.length > MAX_REPORTS) {
      this.reports.shift();
    }

    if (process.env.DATABASE_URL) {
      try {
        await prisma.dastReport.create({
          data: {
            scanId: report.scanId,
            targetUrl: report.targetUrl,
            startedAt: new Date(report.startedAt),
            completedAt: new Date(report.completedAt),
            totalProbes: report.totalProbes,
            passedProbes: report.passedProbes,
            failedProbes: report.failedProbes,
            passRate: report.passRate,
            overallRisk: report.overallRisk,
            resultsJson: report as any,
          },
        });
        return;
      } catch (error) {
        logger.warn("DB DAST saveReport failed; falling back to disk", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    await this.init();
    try {
      await fs.mkdir(this.getDataDir(), { recursive: true });
      await fs.appendFile(this.getReportsFile(), JSON.stringify(report) + "\n", "utf8");
    } catch (error) {
      logger.warn("Failed to persist DAST report to disk", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async listReports(limit = 25): Promise<DastScanReport[]> {
    if (process.env.DATABASE_URL) {
      try {
        const rows = await prisma.dastReport.findMany({
          orderBy: { completedAt: "desc" },
          take: limit,
        });
        return rows.map((row) => row.resultsJson as unknown as DastScanReport);
      } catch (error) {
        logger.warn("DB DAST listReports failed; falling back to local store", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    await this.init();
    return this.reports.slice(-limit).reverse();
  }

  async upsertSchedule(schedule: DastSchedule): Promise<DastSchedule> {
    await this.init();
    const validated = DastScheduleSchema.parse(schedule);
    this.schedules.set(validated.id, validated);

    try {
      await fs.mkdir(this.getDataDir(), { recursive: true });
      await fs.writeFile(
        this.getSchedulesFile(),
        JSON.stringify(Array.from(this.schedules.values()), null, 2),
        "utf8"
      );
    } catch (error) {
      logger.warn("Failed to persist DAST schedules to disk", {
        error: error instanceof Error ? error.message : String(error),
      });
    }

    return validated;
  }

  async listSchedules(): Promise<DastSchedule[]> {
    await this.init();
    return Array.from(this.schedules.values());
  }

  async clearForTest(): Promise<void> {
    this.reports = [];
    this.schedules.clear();
    this.initialized = true;
  }
}

export const dastStore = new DastStore();
