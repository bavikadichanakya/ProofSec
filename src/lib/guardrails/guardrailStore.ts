import fs from "fs/promises";
import path from "path";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { GuardrailEvent, WorkflowPolicy, WorkflowPolicySchema } from "./types";

const MAX_EVENTS = 1000;

class GuardrailStore {
  private events: GuardrailEvent[] = [];
  private policies = new Map<string, WorkflowPolicy>();
  private initialized = false;

  private getDataDir(): string {
    return path.resolve(/*turbopackIgnore: true*/ process.cwd(), getEnv().GUARDRAIL_DATA_DIR);
  }

  private getEventsFile(): string {
    return path.join(/*turbopackIgnore: true*/ this.getDataDir(), "guardrail-events.jsonl");
  }

  private getPoliciesFile(): string {
    return path.join(/*turbopackIgnore: true*/ this.getDataDir(), "guardrail-policies.json");
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    if (process.env.DATABASE_URL) {
      return;
    }

    try {
      const rawPolicies = await fs.readFile(this.getPoliciesFile(), "utf8");
      const parsed = JSON.parse(rawPolicies) as unknown[];
      for (const item of parsed) {
        const res = WorkflowPolicySchema.safeParse(item);
        if (res.success) {
          this.policies.set(res.data.workflowId, res.data);
        }
      }
    } catch {
      // No persisted policies yet
    }

    try {
      const rawEvents = await fs.readFile(this.getEventsFile(), "utf8");
      const lines = rawEvents.split("\n").filter(Boolean).slice(-MAX_EVENTS);
      this.events = lines.map((line) => JSON.parse(line) as GuardrailEvent);
    } catch {
      // No persisted events yet
    }
  }

  async getPolicy(workflowId: string): Promise<WorkflowPolicy> {
    if (process.env.DATABASE_URL) {
      try {
        const row =
          (await prisma.guardrailPolicy.findUnique({ where: { workflowId } })) ??
          (await prisma.guardrailPolicy.findUnique({ where: { workflowId: "default" } }));
        if (row) {
          return WorkflowPolicySchema.parse({
            workflowId: row.workflowId,
            endpointPattern: row.endpointPattern,
            mode: row.mode,
            enablePromptInjection: row.enablePromptInjection,
            enableSensitiveData: row.enableSensitiveData,
            customBlockPatterns: row.customBlockPatterns,
            updatedAt: row.updatedAt.toISOString(),
          });
        }
      } catch (error) {
        logger.warn("DB guardrail getPolicy failed; using default", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    await this.init();
    const existing = this.policies.get(workflowId) ?? this.policies.get("default");
    if (existing) return existing;

    return {
      workflowId,
      endpointPattern: "*",
      mode: getEnv().GUARDRAIL_DEFAULT_POLICY,
      enablePromptInjection: true,
      enableSensitiveData: true,
      customBlockPatterns: [],
    };
  }

  async listPolicies(): Promise<WorkflowPolicy[]> {
    if (process.env.DATABASE_URL) {
      try {
        const rows = await prisma.guardrailPolicy.findMany();
        if (rows.length > 0) {
          return rows.map((row) =>
            WorkflowPolicySchema.parse({
              workflowId: row.workflowId,
              endpointPattern: row.endpointPattern,
              mode: row.mode,
              enablePromptInjection: row.enablePromptInjection,
              enableSensitiveData: row.enableSensitiveData,
              customBlockPatterns: row.customBlockPatterns,
              updatedAt: row.updatedAt.toISOString(),
            })
          );
        }
      } catch (error) {
        logger.warn("DB guardrail listPolicies failed; falling back to local store", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    await this.init();
    if (this.policies.size === 0) {
      return [await this.getPolicy("default")];
    }
    return Array.from(this.policies.values());
  }

  async upsertPolicy(policy: WorkflowPolicy): Promise<WorkflowPolicy> {
    const validated = WorkflowPolicySchema.parse({
      ...policy,
      updatedAt: new Date().toISOString(),
    });
    this.policies.set(validated.workflowId, validated);

    if (process.env.DATABASE_URL) {
      try {
        await prisma.guardrailPolicy.upsert({
          where: { workflowId: validated.workflowId },
          update: {
            endpointPattern: validated.endpointPattern,
            mode: validated.mode,
            enablePromptInjection: validated.enablePromptInjection,
            enableSensitiveData: validated.enableSensitiveData,
            customBlockPatterns: validated.customBlockPatterns,
          },
          create: {
            workflowId: validated.workflowId,
            endpointPattern: validated.endpointPattern,
            mode: validated.mode,
            enablePromptInjection: validated.enablePromptInjection,
            enableSensitiveData: validated.enableSensitiveData,
            customBlockPatterns: validated.customBlockPatterns,
          },
        });
        return validated;
      } catch (error) {
        logger.warn("DB guardrail upsertPolicy failed; falling back to disk", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    await this.init();
    try {
      await fs.mkdir(this.getDataDir(), { recursive: true });
      await fs.writeFile(
        this.getPoliciesFile(),
        JSON.stringify(Array.from(this.policies.values()), null, 2),
        "utf8"
      );
    } catch (error) {
      logger.warn("Failed to persist guardrail policies to disk", {
        error: error instanceof Error ? error.message : String(error),
      });
    }

    return validated;
  }

  async recordEvent(event: GuardrailEvent): Promise<void> {
    this.events.push(event);
    if (this.events.length > MAX_EVENTS) {
      this.events.shift();
    }

    if (process.env.DATABASE_URL) {
      try {
        await prisma.guardrailEvent.create({
          data: {
            id: event.id,
            timestamp: new Date(event.timestamp),
            workflowId: event.workflowId,
            endpoint: event.endpoint,
            actorId: event.actorId,
            direction: "inbound",
            policyMode: event.policyMode,
            action: event.action,
            allowed: event.action !== "BLOCKED",
            latencyMs: event.latencyMs,
            highestSeverity: event.highestSeverity,
            detectionCount: event.detectionCount,
            detectionsJson: event as any,
            preview: event.preview,
          },
        });
        return;
      } catch (error) {
        logger.warn("DB guardrail recordEvent failed; falling back to disk", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    await this.init();
    try {
      await fs.mkdir(this.getDataDir(), { recursive: true });
      await fs.appendFile(this.getEventsFile(), JSON.stringify(event) + "\n", "utf8");
    } catch (error) {
      logger.warn("Failed to append guardrail event to disk", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async listEvents(limit = 50, actionFilter?: string): Promise<GuardrailEvent[]> {
    if (process.env.DATABASE_URL) {
      try {
        const rows = await prisma.guardrailEvent.findMany({
          where: actionFilter ? { action: actionFilter } : undefined,
          orderBy: { timestamp: "desc" },
          take: limit,
        });
        return rows.map((row) => row.detectionsJson as unknown as GuardrailEvent);
      } catch (error) {
        logger.warn("DB guardrail listEvents failed; falling back to local store", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    await this.init();
    const filtered = actionFilter
      ? this.events.filter((e) => e.action === actionFilter)
      : this.events;
    return filtered.slice(-limit).reverse();
  }

  async clearForTest(): Promise<void> {
    this.events = [];
    this.policies.clear();
    this.initialized = true;
  }
}

export const guardrailStore = new GuardrailStore();
