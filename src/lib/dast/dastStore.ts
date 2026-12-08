import fs from "fs/promises";
import path from "path";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { DastScanReport, DastSchedule, DastScheduleSchema } from "./types";

const MAX_REPORTS = 200;

class DastStore {
  private reports: DastScanReport[] = [];
  private schedules = new Map<string, DastSchedule>();
  private initialized = false;

  private getDataDir(): string {
    return path.resolve(process.cwd(), getEnv().GUARDRAIL_DATA_DIR);
  }

  private getReportsFile(): string {
    return path.join(this.getDataDir(), "dast-reports.jsonl");
  }

  private getSchedulesFile(): string {
    return path.join(this.getDataDir(), "dast-schedules.json");
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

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
    await this.init();
    this.reports.push(report);
    if (this.reports.length > MAX_REPORTS) {
      this.reports.shift();
    }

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
      logger.warn("Failed to persist DAST schedule to disk", {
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
