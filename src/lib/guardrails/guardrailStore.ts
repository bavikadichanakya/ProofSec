import fs from "fs/promises";
import path from "path";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { GuardrailEvent, WorkflowPolicy, WorkflowPolicySchema } from "./types";

const MAX_EVENTS = 1000;

class GuardrailStore {
  private events: GuardrailEvent[] = [];
  private policies = new Map<string, WorkflowPolicy>();
  private initialized = false;

  private getDataDir(): string {
    return path.resolve(process.cwd(), getEnv().GUARDRAIL_DATA_DIR);
  }

  private getEventsFile(): string {
    return path.join(this.getDataDir(), "guardrail-events.jsonl");
  }

  private getPoliciesFile(): string {
    return path.join(this.getDataDir(), "guardrail-policies.json");
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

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
    await this.init();
    if (this.policies.size === 0) {
      return [await this.getPolicy("default")];
    }
    return Array.from(this.policies.values());
  }

  async upsertPolicy(policy: WorkflowPolicy): Promise<WorkflowPolicy> {
    await this.init();
    const validated = WorkflowPolicySchema.parse({
      ...policy,
      updatedAt: new Date().toISOString(),
    });
    this.policies.set(validated.workflowId, validated);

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
    await this.init();
    this.events.push(event);
    if (this.events.length > MAX_EVENTS) {
      this.events.shift();
    }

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
