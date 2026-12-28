import test from "node:test";
import assert from "node:assert/strict";
import path from "path";
import { AnalysisContext } from "../../src/lib/security/context/AnalysisContext";
import { EvidenceExtractionStage } from "../../src/lib/security/pipeline/stages/EvidenceExtractionStage";
import { EvidenceVerificationStage } from "../../src/lib/security/pipeline/stages/EvidenceVerificationStage";
import { FindingNormalizationStage } from "../../src/lib/security/pipeline/stages/FindingNormalizationStage";
import { CanonicalFindingBuilderStage } from "../../src/lib/security/pipeline/stages/CanonicalFindingBuilderStage";

interface BenchmarkFixture {
  id: string;
  cwe: string;
  ruleId: string;
  file: string;
  code: string;
  line: number;
  snippet: string;
  expectedValid: boolean; // true = vulnerable fixture (TP if kept valid), false = clean/invalid fixture (FP if marked valid)
  dataFlow?: any[];
}

const CORPUS: BenchmarkFixture[] = [
  {
    id: "vuln-cwe95-eval",
    cwe: "CWE-95",
    ruleId: "proofsec-eval",
    file: "fixtures/eval.js",
    code: "function calc(req) {\n  return eval(req.body.expr);\n}\n",
    line: 2,
    snippet: "return eval(req.body.expr);",
    expectedValid: true,
  },
  {
    id: "vuln-cwe943-nosqli",
    cwe: "CWE-943",
    ruleId: "proofsec-nosql-injection",
    file: "fixtures/nosql.js",
    code: "async function findUser(req, db) {\n  return db.find({ email: req.body.email });\n}\n",
    line: 2,
    snippet: "return db.find({ email: req.body.email });",
    expectedValid: true,
  },
  {
    id: "vuln-cwe89-sqli",
    cwe: "CWE-89",
    ruleId: "proofsec-sql-injection",
    file: "fixtures/sql.ts",
    code: "export async function getUser(req: any, db: any) {\n  return db.query(`SELECT * FROM users WHERE id = ${req.query.id}`);\n}\n",
    line: 2,
    snippet: "db.query(",
    expectedValid: true,
    dataFlow: [
      { type: "SOURCE", variable: "req.query.id", line: 1, codeSnippet: "req.query.id" },
      { type: "SINK", variable: "db.query", line: 2, codeSnippet: "db.query" },
    ],
  },
  {
    id: "vuln-cwe78-cmdi",
    cwe: "CWE-78",
    ruleId: "proofsec-command-injection",
    file: "fixtures/cmd.js",
    code: "const { exec } = require('child_process');\nfunction ping(req) {\n  exec('ping -c 1 ' + req.query.host);\n}\n",
    line: 3,
    snippet: "exec('ping -c 1 ' + req.query.host);",
    expectedValid: true,
  },
  {
    id: "vuln-cwe22-traversal",
    cwe: "CWE-22",
    ruleId: "proofsec-path-traversal",
    file: "fixtures/read.js",
    code: "const fs = require('fs');\nfunction readDoc(req) {\n  return fs.readFileSync(req.query.file, 'utf8');\n}\n",
    line: 3,
    snippet: "fs.readFileSync(req.query.file, 'utf8');",
    expectedValid: true,
  },
  {
    id: "vuln-cwe79-xss",
    cwe: "CWE-79",
    ruleId: "proofsec-xss",
    file: "fixtures/xss.js",
    code: "function greet(req, res) {\n  res.send('<h1>' + req.query.name + '</h1>');\n}\n",
    line: 2,
    snippet: "res.send('<h1>' + req.query.name + '</h1>');",
    expectedValid: true,
  },
  {
    id: "vuln-cwe352-csrf",
    cwe: "CWE-352",
    ruleId: "proofsec-broken-access-control-csrf",
    file: "fixtures/csrf.js",
    code: "app.post('/transfer', (req, res) => {\n  transferFunds(req.body.to, req.body.amount);\n});\n",
    line: 1,
    snippet: "app.post('/transfer'",
    expectedValid: true,
  },
  {
    id: "vuln-cwe601-redirect",
    cwe: "CWE-601",
    ruleId: "proofsec-open-redirect",
    file: "fixtures/redirect.js",
    code: "function go(req, res) {\n  res.redirect(req.query.next);\n}\n",
    line: 2,
    snippet: "res.redirect(req.query.next);",
    expectedValid: true,
  },
  // Clean / safe / non-verifiable fixtures (expectedValid = false)
  {
    id: "clean-comment-only",
    cwe: "CWE-95",
    ruleId: "proofsec-eval",
    file: "fixtures/clean-comment.js",
    code: "// eval(req.body.x) is forbidden here\nconst safe = 42;\n",
    line: 1,
    snippet: "// eval(req.body.x) is forbidden here",
    expectedValid: false,
  },
  {
    id: "clean-out-of-bounds",
    cwe: "CWE-89",
    ruleId: "proofsec-sql-injection",
    file: "fixtures/clean-bounds.js",
    code: "const ok = true;\n",
    line: 50,
    snippet: "",
    expectedValid: false,
  },
];

test("Deterministic pipeline accuracy benchmark prints TP, FP, FN, Precision, Recall", async () => {
  const root = path.resolve("/bench");
  const ctx = new AnalysisContext(root);

  for (const fx of CORPUS) {
    ctx.fileContents[path.resolve(root, fx.file)] = fx.code;
    ctx.fileContents[fx.file] = fx.code;
    ctx.rawEngineResults.push({
      engine: "Semgrep",
      ruleId: fx.ruleId,
      file: fx.file,
      line: fx.line,
      message: `${fx.id} (${fx.cwe})`,
      severity: "ERROR",
      snippet: fx.snippet,
      cwe: fx.cwe,
      dataFlow: fx.dataFlow,
      source: "STATIC",
    });
  }

  await new EvidenceExtractionStage().execute(ctx);
  await new EvidenceVerificationStage().execute(ctx);
  await new FindingNormalizationStage().execute(ctx);
  await new CanonicalFindingBuilderStage().execute(ctx);

  let tp = 0;
  let fp = 0;
  let fn = 0;

  for (const fx of CORPUS) {
    const matched = ctx.canonicalFindings.find(
      (f) => f.deterministic.file === fx.file && f.metadata.title.includes(fx.id)
    );
    const predictedValid = matched ? matched.evidence.status === "CONFIRMED" || matched.evidence.status === "LIKELY" : false;

    if (fx.expectedValid && predictedValid) tp++;
    else if (!fx.expectedValid && predictedValid) fp++;
    else if (fx.expectedValid && !predictedValid) fn++;
  }

  const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 1;

  console.log(
    `[Benchmark] TP=${tp}, FP=${fp}, FN=${fn}, Precision=${precision.toFixed(2)}, Recall=${recall.toFixed(2)}`
  );

  assert.equal(tp, 8);
  assert.equal(fp, 0);
  assert.equal(fn, 0);
  assert.ok(precision >= 0.9);
  assert.ok(recall >= 0.9);
});
