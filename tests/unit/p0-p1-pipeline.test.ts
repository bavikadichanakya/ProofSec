import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { AnalysisContext } from "../../src/lib/security/context/AnalysisContext";
import { EvidenceExtractionStage } from "../../src/lib/security/pipeline/stages/EvidenceExtractionStage";
import { EvidenceVerificationStage } from "../../src/lib/security/pipeline/stages/EvidenceVerificationStage";
import { CanonicalFindingBuilderStage } from "../../src/lib/security/pipeline/stages/CanonicalFindingBuilderStage";
import { FindingNormalizationStage } from "../../src/lib/security/pipeline/stages/FindingNormalizationStage";

test("EvidenceExtractionStage does not fabricate SOURCE/SINK dataFlow when missing", async () => {
  const ctx = new AnalysisContext("/repo");
  ctx.fileContents["/repo/app.js"] = "const x = req.query.id;\nres.send(x);\n";
  ctx.rawEngineResults.push({
    engine: "Semgrep",
    ruleId: "proofsec-xss",
    file: "app.js",
    line: 2,
    message: "XSS",
    severity: "ERROR",
    snippet: "res.send(x);",
    cwe: "CWE-79",
    source: "STATIC",
  });

  await new EvidenceExtractionStage().execute(ctx);

  assert.equal(ctx.verifiedEvidence.length, 1);
  assert.deepEqual(ctx.verifiedEvidence[0].rawResult.dataFlow, []);
  assert.equal(ctx.verifiedEvidence[0].dataFlowStatus, "NOT_ESTABLISHED");
  assert.equal(ctx.verifiedEvidence[0].rawResult.extra?.dataFlowStatus, "NOT_ESTABLISHED");
});

test("EvidenceVerificationStage rejects missing/out-of-bounds lines and does not auto-verify AI-discovered findings", async () => {
  const ctx = new AnalysisContext("/repo");
  ctx.fileContents["/repo/real.js"] = "// just a comment\nconst a = eval(req.body.x);\n";

  ctx.verifiedEvidence = [
    // Out of bounds line
    {
      rawResult: {
        engine: "Semgrep",
        ruleId: "r1",
        file: "/repo/real.js",
        line: 99,
        message: "Out of bounds",
        severity: "ERROR",
        snippet: "",
        source: "STATIC",
      },
      isValid: false,
      verifiedTrace: [],
    },
    // Comment-only line
    {
      rawResult: {
        engine: "Semgrep",
        ruleId: "r2",
        file: "/repo/real.js",
        line: 1,
        message: "Comment line",
        severity: "ERROR",
        snippet: "",
        source: "STATIC",
      },
      isValid: false,
      verifiedTrace: [],
    },
    // AI-discovered finding with missing file (must FAIL, never auto-verify)
    {
      rawResult: {
        engine: "Gemini-Fallback",
        ruleId: "ai-1",
        file: "/repo/nonexistent.js",
        line: 5,
        message: "AI hypothesis",
        severity: "HIGH",
        snippet: "",
        source: "AI_DISCOVERED",
      },
      isValid: false,
      verifiedTrace: [],
    },
    // AI-discovered finding on real line (must be UNVERIFIED, not CONFIRMED)
    {
      rawResult: {
        engine: "Gemini-Fallback",
        ruleId: "ai-2",
        file: "/repo/real.js",
        line: 2,
        message: "AI hypothesis on real line",
        severity: "HIGH",
        snippet: "eval(req.body.x)",
        source: "AI_DISCOVERED",
      },
      isValid: false,
      verifiedTrace: [],
    },
  ];

  await new EvidenceVerificationStage().execute(ctx);

  assert.equal(ctx.verifiedEvidence[0].isValid, false);
  assert.equal(ctx.verifiedEvidence[0].verificationStatus, "FAILED");

  assert.equal(ctx.verifiedEvidence[1].isValid, false);
  assert.equal(ctx.verifiedEvidence[1].verificationStatus, "FAILED");

  assert.equal(ctx.verifiedEvidence[2].isValid, false);
  assert.equal(ctx.verifiedEvidence[2].verificationStatus, "FAILED");

  assert.equal(ctx.verifiedEvidence[3].isValid, false);
  assert.equal(ctx.verifiedEvidence[3].verificationStatus, "UNVERIFIED");
});

test("CanonicalFindingBuilderStage assigns HIGH / MEDIUM / LOW / FAILED honestly", async () => {
  const ctx = new AnalysisContext("/repo");
  ctx.verifiedEvidence = [
    {
      rawResult: {
        engine: "Semgrep",
        ruleId: "r-confirmed",
        file: "a.js",
        line: 10,
        message: "Confirmed taint",
        severity: "CRITICAL",
        snippet: "db.query(q)",
        cwe: "CWE-89",
        dataFlow: [
          { type: "SOURCE", variable: "req.body.id", line: 8, codeSnippet: "req.body.id" },
          { type: "SINK", variable: "db.query", line: 10, codeSnippet: "db.query(q)" },
        ],
      },
      isValid: true,
      verificationStatus: "CONFIRMED",
      verifiedTrace: [],
    },
    {
      rawResult: {
        engine: "Semgrep",
        ruleId: "r-likely",
        file: "b.js",
        line: 5,
        message: "Likely pattern",
        severity: "HIGH",
        snippet: "eval(x)",
        cwe: "CWE-95",
      },
      isValid: true,
      verificationStatus: "LIKELY",
      verifiedTrace: [],
    },
    {
      rawResult: {
        engine: "Gemini-Fallback",
        ruleId: "r-unverified",
        file: "c.js",
        line: 3,
        message: "AI hypothesis",
        severity: "MEDIUM",
        snippet: "foo()",
        source: "AI_DISCOVERED",
      },
      isValid: false,
      verificationStatus: "UNVERIFIED",
      verifiedTrace: [],
    },
    {
      rawResult: {
        engine: "Semgrep",
        ruleId: "r-failed",
        file: "missing.js",
        line: 999,
        message: "Missing file",
        severity: "LOW",
        snippet: "",
      },
      isValid: false,
      verificationStatus: "FAILED",
      reason: "File not found",
      verifiedTrace: [],
    },
  ];

  await new CanonicalFindingBuilderStage().execute(ctx);

  assert.equal(ctx.canonicalFindings.length, 4);
  assert.equal(ctx.canonicalFindings[0].evidence.strength, "HIGH");
  assert.equal(ctx.canonicalFindings[0].evidence.status, "CONFIRMED");

  assert.equal(ctx.canonicalFindings[1].evidence.strength, "MEDIUM");
  assert.equal(ctx.canonicalFindings[1].evidence.status, "LIKELY");

  assert.equal(ctx.canonicalFindings[2].evidence.strength, "LOW");
  assert.equal(ctx.canonicalFindings[2].evidence.status, "UNVERIFIED");

  assert.equal(ctx.canonicalFindings[3].evidence.strength, "FAILED");
  assert.equal(ctx.canonicalFindings[3].evidence.status, "FAILED");
});

test("FindingNormalizationStage merges 3 NodeGoat eval() hits into 1 finding preserving all 3 lines", async () => {
  const ctx = new AnalysisContext("/repo");
  const code = [
    "function ContributionsHandler(db) {",
    "  this.handleContributionsUpdate = (req, res) => {",
    "    const preTax = eval(req.body.preTax);",
    "    const afterTax = eval(req.body.afterTax);",
    "    const roth = eval(req.body.roth);",
    "  };",
    "}",
  ].join("\n");
  ctx.fileContents["/repo/app/routes/contributions.js"] = code;
  ctx.fileContents["app/routes/contributions.js"] = code;

  ctx.verifiedEvidence = [3, 4, 5].map((line) => ({
    rawResult: {
      engine: "Semgrep",
      ruleId: "javascript.lang.security.audit.eval-detected",
      file: "/repo/app/routes/contributions.js",
      line,
      message: "Dangerous execution of untrusted string via eval().",
      severity: "ERROR",
      snippet: `line ${line}`,
      cwe: "CWE-95",
    },
    isValid: true,
    verifiedTrace: [{ file: "/repo/app/routes/contributions.js", startLine: line, endLine: line, highlightLine: line, codeSnippet: `line ${line}` }],
  }));

  await new FindingNormalizationStage().execute(ctx);

  assert.equal(ctx.verifiedEvidence.length, 1);
  const merged = ctx.verifiedEvidence[0];
  assert.equal(merged.rawResult.line, 3);
  assert.deepEqual(
    merged.rawResult.extra?.affectedLocations?.map((l: any) => l.line),
    [3, 4, 5]
  );
});

test("FindingNormalizationStage does not blindly turn every Semgrep ERROR into CRITICAL", async () => {
  const ctx = new AnalysisContext("/repo");
  ctx.verifiedEvidence = [
    {
      rawResult: {
        engine: "Semgrep",
        ruleId: "proofsec-weak-auth-md5",
        file: "hash.js",
        line: 2,
        message: "MD5 used",
        severity: "ERROR",
        snippet: "crypto.createHash('md5')",
        cwe: "CWE-328",
      },
      isValid: true,
      verifiedTrace: [],
    },
    {
      rawResult: {
        engine: "Semgrep",
        ruleId: "custom-unknown-error",
        file: "other.js",
        line: 5,
        message: "Unknown rule with ERROR severity",
        severity: "ERROR",
        snippet: "foo()",
      },
      isValid: true,
      verifiedTrace: [],
    },
  ];

  await new FindingNormalizationStage().execute(ctx);

  assert.equal(ctx.verifiedEvidence[0].rawResult.severity, "MEDIUM");
  assert.equal(ctx.verifiedEvidence[1].rawResult.severity, "HIGH");
});

test("Semgrep finding with extra.lines='requires login' and real file on disk verifies as LIKELY (not UNVERIFIED)", async () => {
  const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "proofsec-verify-"));
  const targetFile = path.join(tmpRoot, "app.min.js");
  try {
    await fs.writeFile(
      targetFile,
      "function init(){return 1;}\nconst el = document.getElementById('x');\nel.innerHTML = location.hash;\n",
      "utf8"
    );

    const ctx = new AnalysisContext(tmpRoot);
    ctx.rawEngineResults.push({
      engine: "Semgrep",
      ruleId: "javascript.browser.security.insecure-document-method",
      file: targetFile,
      line: 3,
      message: "Potential DOM XSS via innerHTML",
      severity: "WARNING",
      snippet: "requires login",
      cwe: "CWE-79",
      extra: { lines: "requires login" },
      source: "STATIC",
    });

    await new EvidenceExtractionStage().execute(ctx);
    await new EvidenceVerificationStage().execute(ctx);

    assert.equal(ctx.verifiedEvidence.length, 1);
    assert.equal(ctx.verifiedEvidence[0].verificationStatus, "LIKELY");
    assert.equal(ctx.verifiedEvidence[0].isValid, true);
  } finally {
    await fs.rm(tmpRoot, { recursive: true, force: true });
  }
});
