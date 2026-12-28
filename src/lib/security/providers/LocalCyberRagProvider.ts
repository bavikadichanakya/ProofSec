import { AIProvider, AIAnalysis } from "./AIProvider";
import { VerifiedEvidence } from "../context/AnalysisContext";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { fetchWithTimeout } from "@/lib/resilience/circuitBreaker";

const LOCAL_ANALYZE_TIMEOUT_MS = 90_000;

interface LocalAnalyzeResponse {
  semanticExplanation: string;
  engineeringRootCause: string;
  attackPath: string;
  impact: string;
  remediation: string;
  confidence: "high" | "medium" | "low";
  citations: string[];
  error?: string;
}

function isValidLocalResponse(obj: unknown): obj is LocalAnalyzeResponse {
  if (!obj || typeof obj !== "object") return false;
  const r = obj as Record<string, unknown>;
  return (
    typeof r.semanticExplanation === "string" &&
    typeof r.engineeringRootCause === "string" &&
    typeof r.attackPath === "string" &&
    typeof r.impact === "string" &&
    typeof r.remediation === "string" &&
    (r.confidence === "high" || r.confidence === "medium" || r.confidence === "low") &&
    Array.isArray(r.citations) &&
    r.citations.every((c) => typeof c === "string")
  );
}

function extractCweId(evidence: VerifiedEvidence): string | null {
  const raw = evidence.rawResult as unknown as Record<string, unknown>;
  const direct = typeof raw.cwe === "string" ? raw.cwe : "";
  const haystack = `${direct} ${evidence.rawResult.ruleId ?? ""} ${evidence.rawResult.message ?? ""}`;
  const match = haystack.match(/CWE-\d+/i);
  return match ? match[0].toUpperCase() : null;
}

export class LocalCyberRagProvider implements AIProvider {
  private readonly baseUrl: string;
  private readonly apiToken?: string;

  constructor() {
    const env = getEnv();
    this.baseUrl = (env.LOCAL_AI_URL || "http://127.0.0.1:8787").replace(/\/+$/, "");
    this.apiToken = env.LOCAL_API_TOKEN || undefined;
  }

  async initialize(): Promise<void> {
    // No API key required for local mode.
  }

  async analyze(input: VerifiedEvidence[]): Promise<AIAnalysis[]> {
    if (!input.length) return [];

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (this.apiToken) {
      headers["X-ProofSec-Token"] = this.apiToken;
    }

    const results: AIAnalysis[] = [];
    for (const evidence of input) {
      const cweId = extractCweId(evidence);
      const snippet = evidence.rawResult.snippet || "";
      const ruleMessage = evidence.rawResult.message || evidence.rawResult.ruleId || "";
      const fileName = evidence.rawResult.file || "";

      try {
        const res = await fetchWithTimeout(
          `${this.baseUrl}/analyze`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({
              code_snippet: snippet || ruleMessage,
              cwe_id: cweId,
              rule_message: ruleMessage,
              file_name: fileName,
            }),
          },
          LOCAL_ANALYZE_TIMEOUT_MS
        );

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          throw new Error(`HTTP ${res.status} ${res.statusText} ${errText}`.trim());
        }

        const data: unknown = await res.json();
        if (!isValidLocalResponse(data)) {
          throw new Error("Local cyber-rag-brain returned invalid JSON schema.");
        }

        if (data.error) {
          throw new Error(data.error);
        }

        const citationsNote = data.citations.length
          ? ` (Sources: ${data.citations.join("; ")})`
          : "";

        results.push({
          semanticExplanation: data.semanticExplanation,
          engineeringRootCause: data.engineeringRootCause,
          attackPath: [{ step: "Exploit Scenario", description: data.attackPath }],
          impact: data.impact,
          remediation: {
            currentCode: snippet,
            secureReplacement: data.remediation,
            rationale: `Confidence: ${data.confidence}.${citationsNote}`,
            secureCodingPrinciple: cweId ? `Mitigate ${cweId}` : "Secure Coding",
            relatedCWE: cweId || "N/A",
          },
        });
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        const friendly = `Local Cyber-RAG API unreachable at ${this.baseUrl} (${msg}). Start it with: python api_server.py`;
        logger.warn(friendly, { file: fileName, cwe: cweId });
        throw new Error(friendly);
      }
    }

    return results;
  }

  async discoverVulnerabilities(_code: string, _fileName: string): Promise<Array<Record<string, unknown>>> {
    // Local mode relies on Semgrep for deterministic detection rather than slow small-model full-file scanning.
    return [];
  }

  async dispose(): Promise<void> {}
}
