import http from "http";
import fs from "fs/promises";
import { interceptAndProxy } from "@/lib/guardrails/proxyInterceptor";
import { guardrailStore } from "@/lib/guardrails/guardrailStore";
import { GuardrailPolicyModeSchema } from "@/lib/guardrails/types";
import { dastRunner } from "@/lib/dast/dastRunner";
import { AttackCategorySchema } from "@/lib/dast/types";
import { complianceEngine } from "@/lib/compliance/complianceEngine";
import { ComplianceFrameworkSchema, ExportFormatSchema } from "@/lib/compliance/types";

function parseArgs(argv: string[]): { command: string; flags: Record<string, string> } {
  const [command = "help", ...rest] = argv;
  const flags: Record<string, string> = {};
  for (let i = 0; i < rest.length; i++) {
    const token = rest[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = rest[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = "true";
      }
    }
  }
  return { command, flags };
}

function printHelp(): void {
  console.log(`ProofSec Unified CLI

Usage:
  npm run cli -- <command> [options]

Commands:
  proxy       Start standalone Runtime Guardrail HTTP proxy
              --port <4010> --upstream <url> --policy <block|redact|log-only> --workflow <default>
  dast        Run Dynamic DAST & Adversarial Red-Team scan
              --target <url|mock://vulnerable|mock://hardened> --categories <comma-list>
  events      Inspect recent runtime guardrail traffic & blocked events
              --limit <25> --action <BLOCKED|REDACTED|LOGGED|ALLOWED>
  compliance  Generate EU AI Act / India DPDP compliance report
              --framework <ALL|EU_AI_ACT|INDIA_DPDP> --format <json|md|html> --out <file>
`);
}

async function runProxyCommand(flags: Record<string, string>): Promise<void> {
  const port = Number(flags.port || 4010);
  const upstreamUrl = flags.upstream;
  const workflowId = flags.workflow || "default";
  const mode = GuardrailPolicyModeSchema.parse(flags.policy || "block");

  await guardrailStore.upsertPolicy({
    workflowId,
    endpointPattern: "*",
    mode,
    enablePromptInjection: true,
    enableSensitiveData: true,
    customBlockPatterns: [],
  });

  const server = http.createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "healthy", workflowId, mode }));
      return;
    }

    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", async () => {
      try {
        const rawBody = Buffer.concat(chunks).toString("utf8");
        const parsed = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
        const decision = await interceptAndProxy({
          workflowId,
          endpoint: req.url || "/",
          actorId: (req.headers["x-actor-id"] as string) || "proxy-client",
          prompt: typeof parsed.prompt === "string" ? parsed.prompt : undefined,
          messages: Array.isArray(parsed.messages)
            ? (parsed.messages as Array<{ role: string; content: string }>)
            : undefined,
          upstreamUrl,
          modeOverride: mode,
        });

        res.writeHead(decision.allowed ? 200 : 403, {
          "Content-Type": "application/json",
          "X-ProofSec-Decision": decision.action,
          "X-ProofSec-Event-Id": decision.eventId,
        });
        res.end(JSON.stringify({ success: decision.allowed, decision }, null, 2));
      } catch (error) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            error: error instanceof Error ? error.message : "Bad request",
          })
        );
      }
    });
  });

  server.listen(port, () => {
    console.log(
      `[ProofSec Proxy] Listening on http://localhost:${port} (workflow=${workflowId}, policy=${mode}${upstreamUrl ? `, upstream=${upstreamUrl}` : ""})`
    );
  });
}

async function main(): Promise<void> {
  const { command, flags } = parseArgs(process.argv.slice(2));

  switch (command) {
    case "proxy": {
      await runProxyCommand(flags);
      break;
    }
    case "dast": {
      const targetUrl = flags.target || "mock://vulnerable";
      const categories = flags.categories
        ? flags.categories
            .split(",")
            .map((c) => AttackCategorySchema.parse(c.trim()))
        : undefined;
      const report = await dastRunner.runScan({
        targetUrl,
        categories,
        concurrency: 3,
        timeoutMs: 10_000,
      });
      console.log(JSON.stringify(report, null, 2));
      break;
    }
    case "events": {
      const limit = Number(flags.limit || 25);
      const events = await guardrailStore.listEvents(limit, flags.action);
      console.log(JSON.stringify({ count: events.length, events }, null, 2));
      break;
    }
    case "compliance": {
      const framework = ComplianceFrameworkSchema.parse(flags.framework || "ALL");
      const format = ExportFormatSchema.parse(flags.format || "json");
      const report = await complianceEngine.generateReport(framework);
      const output = complianceEngine.formatReport(report, format);
      if (flags.out) {
        await fs.writeFile(flags.out, output, "utf8");
        console.log(`Compliance report written to ${flags.out}`);
      } else {
        console.log(output);
      }
      break;
    }
    default: {
      printHelp();
      break;
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
