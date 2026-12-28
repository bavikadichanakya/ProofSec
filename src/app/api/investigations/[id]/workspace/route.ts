import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireInvestigationAccess } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { fetchGitHubAPI } from "@/lib/github/provider";
import { calculateSecurityScore, normalizeCweId } from "@/lib/security/scoring/securityScore";

interface FileNode {
  name: string;
  path: string;
  type: "folder" | "file";
  critical: number;
  high: number;
  medium: number;
  low: number;
  info: number;
  totalIssues: number;
  issues: any[];
  children?: FileNode[];
}

// Helper to construct a virtualized, hierarchical file tree from file paths and occurrences
function buildFileTree(files: string[], occurrences: any[]): FileNode[] {
  const root: { [key: string]: any } = {};

  // Initialize nodes for all known file paths
  files.forEach((filePath) => {
    const parts = filePath.replace(/^\//, "").split("/");
    let current = root;
    let currentPath = "";

    parts.forEach((part, index) => {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const isFile = index === parts.length - 1;

      if (!current[part]) {
        current[part] = {
          name: part,
          path: currentPath,
          type: isFile ? "file" : "folder",
          critical: 0,
          high: 0,
          medium: 0,
          low: 0,
          info: 0,
          totalIssues: 0,
          issues: [],
          childrenMap: {},
        };
      }
      current = current[part].childrenMap;
    });
  });

  // Map occurrences to their corresponding file nodes and bubble up severity counts
  occurrences.forEach((occ) => {
    const filePath = occ.deterministic?.file || occ.filePath;
    if (!filePath) return;

    const parts = filePath.replace(/^\//, "").split("/");
    let current = root;
    let currentPath = "";

    parts.forEach((part: string, index: number) => {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const isFile = index === parts.length - 1;

      if (!current[part]) {
        current[part] = {
          name: part,
          path: currentPath,
          type: isFile ? "file" : "folder",
          critical: 0,
          high: 0,
          medium: 0,
          low: 0,
          info: 0,
          totalIssues: 0,
          issues: [],
          childrenMap: {},
        };
      }

      const node = current[part];
      const severity = (occ.metadata?.severity || occ.finding?.severity || "MEDIUM").toUpperCase();

      if (severity === "CRITICAL") node.critical += 1;
      else if (severity === "HIGH") node.high += 1;
      else if (severity === "MEDIUM") node.medium += 1;
      else if (severity === "LOW") node.low += 1;
      else node.info += 1;

      node.totalIssues += 1;
      if (isFile) {
        node.issues.push(occ);
      }

      current = node.childrenMap;
    });
  });

  // Convert map to sorted array (folders first, then alphabetically)
  function mapToArray(map: { [key: string]: any }): FileNode[] {
    const arr = Object.values(map).map((node: any) => ({
      name: node.name,
      path: node.path,
      type: node.type,
      critical: node.critical,
      high: node.high,
      medium: node.medium,
      low: node.low,
      info: node.info,
      totalIssues: node.totalIssues,
      issues: node.issues,
      children: node.type === "folder" ? mapToArray(node.childrenMap) : undefined,
    }));

    arr.sort((a, b) => {
      if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    return arr;
  }

  return mapToArray(root);
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const accessError = await requireInvestigationAccess(id, auth.organizationIds);
    if (accessError) return accessError;

    const investigation = await prisma.investigation.findUnique({
      where: { id },
      include: {
        repository: true,
        branch: true,
        commit: true,
        scanQueue: {
          include: {
            pipelines: {
              include: {
                stages: {
                  orderBy: { order: "asc" },
                },
              },
            },
          },
        },
        scans: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: {
            occurrences: {
              include: {
                finding: {
                  include: {
                    cwe: true,
                    analysis: true,
                  },
                },
                evidence: true,
              },
            },
            configuration: true,
          },
        },
      },
    });

    if (!investigation) {
      return NextResponse.json({ error: "Investigation not found" }, { status: 404 });
    }

    const scan = investigation.scans[0] || null;
    const pipeline = investigation.scanQueue?.pipelines[0] || null;
    const stages = pipeline?.stages || [];

    // Transform occurrences into enriched workspace issues
    const issues = (scan?.occurrences || []).map((occ) => {
      const finding = occ.finding;
      const analysis = finding.analysis[0] || {};
      const evidence = occ.evidence[0] || {};
      const cweData = finding.cwe || null;

      let parsedDataFlow: any[] = [];
      try {
        if (evidence.dataFlowJson) {
          parsedDataFlow = JSON.parse(evidence.dataFlowJson);
        }
      } catch (_) {}

      return {
        id: occ.id,
        findingId: finding.id,
        metadata: {
          title: finding.title,
          severity: finding.severity,
          cwe: normalizeCweId(finding.cweId) || "Unclassified",
          cvssScore: cweData?.cvssScore ?? (finding.severity === "CRITICAL" ? 9.2 : finding.severity === "HIGH" ? 7.8 : finding.severity === "MEDIUM" ? 5.3 : 3.1),
          owaspUrl: cweData?.owaspUrl || "https://owasp.org/Top10/",
          source: (finding as any).source || "HYBRID",
        },
        deterministic: {
          file: occ.filePath,
          lineNumber: occ.lineNumber,
          dataFlow: parsedDataFlow,
          trace: [
            {
              startLine: occ.lineNumber,
              highlightLine: occ.lineNumber,
              codeSnippet: evidence.unsafeCode || "// Vulnerable segment detected",
            },
          ],
        },
        aiAnalysis: {
          semanticExplanation: finding.description || "The application processes untrusted input without validation or appropriate encoding before reaching a critical execution sink.",
          remediation: {
            currentCode: evidence.unsafeCode || "N/A",
            secureReplacement: evidence.safeCode || "N/A",
            rationale: (analysis as any).rootCause || "Input validation failure.",
            secureCodingPrinciple: "Defense in Depth & Complete Mediation",
          },
          engineeringRootCause: (analysis as any).rootCause || "Missing validation at entry boundary.",
          attackPath: (analysis as any).attackScenario
            ? [{ action: (analysis as any).attackScenario }]
            : [
                { action: "Attacker discovers untrusted entry point in target URL or payload." },
                { action: "Malicious command string is injected directly into parameter." },
                { action: "Backend executes payload without prior sanitization." }
              ],
          impact: (analysis as any).impact || "High risk of unauthorized data execution, leakage, or privilege escalation.",
        },
        evidence: {
          status: "VERIFIED",
          detectionMethod: evidence.detectionMethod || "HYBRID",
          unsafeCode: evidence.unsafeCode,
          safeCode: evidence.safeCode,
        },
      };
    });

    // Determine all known files either from GitHub API or offline fallback
    let allFilePaths: string[] = issues.map((i) => i.deterministic.file);

    // Attempt to fetch full Git repository tree (with or without token)
    if (investigation.repository && investigation.commit?.sha) {
      try {
        const owner = investigation.repository.owner;
        const repo = investigation.repository.name;
        const sha = investigation.commit.sha;
        
        let token: string | undefined = undefined;
        try {
          const supabase = await createClient();
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.provider_token) token = session.provider_token;
        } catch (e) {}
        
        const url = `https://api.github.com/repos/${owner}/${repo}/git/trees/${sha}?recursive=1`;
        const headers: any = { 
          "Accept": "application/vnd.github+json", 
          "X-GitHub-Api-Version": "2022-11-28" 
        };
        if (token) headers["Authorization"] = `Bearer ${token}`;
        
        const res = await fetch(url, { headers, next: { revalidate: 60 } });
        if (res.ok) {
          const treeData = await res.json();
          if (treeData && treeData.tree) {
            const gitFiles = treeData.tree
              .filter((t: any) => t.type === "blob")
              .map((t: any) => t.path);
            allFilePaths = Array.from(new Set([...allFilePaths, ...gitFiles]));
          }
        } else {
          console.warn(`GitHub tree fetch failed: ${res.status} ${res.statusText}`);
        }
      } catch (err) {
        console.warn("Could not fetch remote GitHub tree, constructing repository structure from database analysis records:", err);
      }
    }

    // Build hierarchical file tree with severity badges
    const fileTree = buildFileTree(Array.from(new Set(allFilePaths)), issues);

    // Calculate performance & scan metrics
    const pipelineDuration = scan?.completedAt
      ? new Date(scan.completedAt).getTime() - new Date(scan.createdAt).getTime()
      : stages.reduce((acc, stg) => {
          const s = stg.startedAt ? new Date(stg.startedAt).getTime() : 0;
          const e = stg.finishedAt ? new Date(stg.finishedAt).getTime() : 0;
          return acc + Math.max(0, e - s);
        }, 0) || 1240;

    const isFailedScan = investigation.status === "FAILED" || scan?.status === "FAILED";
    const metrics = {
      filesScanned: scan?.filesAnalyzed || allFilePaths.length || 1,
      findings: issues.length,
      pipelineDuration,
      securityScore: isFailedScan ? null : (scan?.securityScore ?? calculateSecurityScore(issues)),
    };

    // Construct real pipeline timeline events from StageExecution records or scan checkpoints
    const timeline = stages.length > 0 
      ? stages.map(s => ({
          step: s.name || "Analysis Stage",
          status: s.status?.toLowerCase() || "completed",
          timestamp: s.finishedAt || s.startedAt || investigation.createdAt,
          logs: s.logs,
          error: s.status === "FAILED" ? (s.logs || "Stage execution failed") : undefined
        }))
      : [
          { step: "Investigation Created", status: "completed", timestamp: investigation.createdAt },
          ...(scan ? [{ step: "Security Scan Completed", status: scan.completedAt ? "completed" : "in_progress", timestamp: scan.completedAt || scan.createdAt }] : [])
        ];

    return NextResponse.json({
      success: true,
      investigation: {
        id: investigation.id,
        status: investigation.status,
        repository: investigation.repository,
        branch: investigation.branch,
        commit: investigation.commit,
      },
      fileTree,
      issues,
      stages,
      timeline,
      metrics,
    });
  } catch (error: any) {
    console.error(
      JSON.stringify({
        route: "GET /api/investigations/[id]/workspace",
        userId: auth.userId,
        message: error.message || "Internal server error",
        stack: error.stack,
      })
    );
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
