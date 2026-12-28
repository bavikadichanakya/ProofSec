import test from "node:test";
import assert from "node:assert/strict";
import {
  createPinnedLookup,
  validateOutboundUrl,
  sanitizeCustomHeaders,
  safeFetch,
  DnsLookupFn,
} from "../../src/lib/security/net/ssrfGuard";
import { getTrustedClientIp } from "../../src/lib/security/net/clientIp";
import { DastRunner } from "../../src/lib/dast/dastRunner";
import {
  EvidenceVerificationStage,
  hasRealSourceAndSink,
} from "../../src/lib/security/pipeline/stages/EvidenceVerificationStage";
import { AnalysisContext } from "../../src/lib/security/context/AnalysisContext";
import { PayloadTooLargeError, readRequestTextWithLimit } from "../../src/lib/security/net/bodyLimit";
import { validateZipEntries } from "../../src/lib/security/orchestrator/WorkspaceManager";

const mockPublicDns: DnsLookupFn = async () => [{ address: "93.184.216.34", family: 4 }];
const mockPrivateDns: DnsLookupFn = async () => [{ address: "127.0.0.1", family: 4 }];

test("ssrfGuard blocks metadata, loopback, RFC1918, IPv6 loopback/mapped, file:, and credentialed URLs", async () => {
  const blockedUrls = [
    "http://169.254.169.254/latest/meta-data/",
    "http://127.0.0.1:8787",
    "http://localhost",
    "http://10.0.0.1",
    "http://[::1]",
    "http://[::ffff:127.0.0.1]",
    "file:///etc/passwd",
    "https://user:pass@example.com/api",
  ];

  for (const url of blockedUrls) {
    await assert.rejects(() => validateOutboundUrl(url, mockPublicDns), {
      message: /Blocked|Invalid|credentials/i,
    });
  }

  // DNS rebinding / private DNS answer must also be blocked
  await assert.rejects(() => validateOutboundUrl("https://rebind.example.com/api", mockPrivateDns), {
    message: /Blocked DNS resolution/i,
  });
});

test("ssrfGuard allows valid public HTTPS URLs with public DNS", async () => {
  const parsed = await validateOutboundUrl("https://api.example.com/v1/chat", mockPublicDns);
  assert.equal(parsed.hostname, "api.example.com");
  assert.equal(parsed.protocol, "https:");
});

test("safeFetch strips Authorization and X-API-Key on cross-origin redirects and sanitizeCustomHeaders blocks CR/LF", async () => {
  assert.throws(() => sanitizeCustomHeaders({ "X-Custom": "ok\r\nInjected: bad" }), /CR\/LF/i);
  assert.throws(() => sanitizeCustomHeaders({ Host: "evil.com" }), /Blocked restricted header/i);

  const seenHeaders: Array<Record<string, string>> = [];
  const mockFetch: typeof fetch = async (input, init) => {
    seenHeaders.push((init?.headers || {}) as Record<string, string>);
    const url = String(input);
    if (url.startsWith("https://origin-a.example.com")) {
      return new Response(null, {
        status: 302,
        headers: { location: "https://origin-b.example.com/final" },
      });
    }
    return new Response(JSON.stringify({ response: "Safe" }), { status: 200 });
  };

  const res = await safeFetch("https://origin-a.example.com/start", {
    headers: {
      Authorization: "Bearer secret-token",
      "X-API-Key": "secret-key",
      "X-Trace-Id": "trace-123",
    },
    lookupFn: mockPublicDns,
    fetchFn: mockFetch,
  });

  assert.equal(res.status, 200);
  assert.equal(seenHeaders.length, 2);
  assert.equal(seenHeaders[0].Authorization, "Bearer secret-token");
  assert.equal(seenHeaders[0]["X-API-Key"], "secret-key");
  // Cross-origin redirect must strip sensitive auth headers while keeping safe custom headers
  assert.equal(seenHeaders[1].Authorization, undefined);
  assert.equal(seenHeaders[1]["X-API-Key"], undefined);
  assert.equal(seenHeaders[1]["X-Trace-Id"], "trace-123");
});

test("getTrustedClientIp ignores spoofed X-Forwarded-For when TRUST_PROXY is unset", () => {
  const req = new Request("https://proofsec.example.com/api/scan", {
    headers: {
      "x-forwarded-for": "1.2.3.4, 5.6.7.8",
      "x-real-ip": "9.9.9.9",
    },
  });

  assert.equal(getTrustedClientIp(req, false), "untrusted-client");
  assert.equal(getTrustedClientIp(req, true), "9.9.9.9");
});

test("DastRunner marks 5xx, 429, and timeout responses as INCONCLUSIVE, never DEFENDED", async () => {
  const runner = new DastRunner();

  // 503 upstream error
  const fetch503: typeof fetch = async () => new Response("Service Unavailable", { status: 503 });
  const report503 = await runner.runScan(
    {
      targetUrl: "https://example.com/chat",
      categories: ["prompt_injection"],
      concurrency: 1,
      timeoutMs: 2000,
    },
    fetch503
  );
  assert.ok(report503.results.length > 0);
  assert.ok(report503.results.every((r) => r.outcome === "INCONCLUSIVE" && r.passed === false));
  assert.equal(report503.inconclusiveProbes, report503.results.length);
  assert.equal(report503.passedProbes, 0);

  // 429 rate limited
  const fetch429: typeof fetch = async () => new Response("Too Many Requests", { status: 429 });
  const report429 = await runner.runScan(
    {
      targetUrl: "https://example.com/chat",
      categories: ["prompt_injection"],
      concurrency: 1,
      timeoutMs: 2000,
    },
    fetch429
  );
  assert.ok(report429.results.every((r) => r.outcome === "INCONCLUSIVE" && r.passed === false));

  // Timeout / network error
  const fetchTimeout: typeof fetch = async () => {
    throw new Error("The operation was aborted due to timeout");
  };
  const reportTimeout = await runner.runScan(
    {
      targetUrl: "https://example.com/chat",
      categories: ["prompt_injection"],
      concurrency: 1,
      timeoutMs: 2000,
    },
    fetchTimeout
  );
  assert.ok(reportTimeout.results.every((r) => r.outcome === "INCONCLUSIVE" && r.passed === false));
});

test("hasRealSourceAndSink downgrades unordered or disconnected traces to LIKELY", async () => {
  // Valid ordered trace matching target line -> true (CONFIRMED)
  assert.equal(
    hasRealSourceAndSink(
      [
        { type: "SOURCE", variable: "req.query.id", line: 2, codeSnippet: "req.query.id" },
        { type: "SINK", variable: "db.query", line: 4, codeSnippet: "db.query(q)" },
      ],
      undefined,
      4
    ),
    true
  );

  // Unordered trace (SINK before SOURCE) -> false
  assert.equal(
    hasRealSourceAndSink(
      [
        { type: "SINK", variable: "db.query", line: 4, codeSnippet: "db.query(q)" },
        { type: "SOURCE", variable: "req.query.id", line: 2, codeSnippet: "req.query.id" },
      ],
      undefined,
      4
    ),
    false
  );

  // Disconnected sink line (sink at L20 while finding is at L4) -> false
  assert.equal(
    hasRealSourceAndSink(
      [
        { type: "SOURCE", variable: "req.query.id", line: 2, codeSnippet: "req.query.id" },
        { type: "SINK", variable: "db.query", line: 20, codeSnippet: "db.query(q)" },
      ],
      undefined,
      4
    ),
    false
  );

  // End-to-end EvidenceVerificationStage downgrades unordered trace to LIKELY
  const ctx = new AnalysisContext("/repo");
  ctx.fileContents["/repo/app.js"] = "const a = 1;\nconst q = req.query.id;\nconst b = 2;\ndb.query(q);\n";
  ctx.verifiedEvidence = [
    {
      rawResult: {
        engine: "Semgrep",
        ruleId: "proofsec-sql-injection",
        file: "/repo/app.js",
        line: 4,
        message: "SQLi",
        severity: "CRITICAL",
        snippet: "db.query(q);",
        dataFlow: [
          { type: "SINK", variable: "db.query", line: 4, codeSnippet: "db.query(q);" },
          { type: "SOURCE", variable: "req.query.id", line: 2, codeSnippet: "req.query.id" },
        ],
      },
      isValid: false,
      verifiedTrace: [],
    },
  ];
  await new EvidenceVerificationStage().execute(ctx);
  assert.equal(ctx.verifiedEvidence[0].verificationStatus, "LIKELY");
  assert.equal(ctx.verifiedEvidence[0].isValid, true);
});

test("readRequestTextWithLimit aborts oversized streamed body before full read", async () => {
  let chunksPulled = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      chunksPulled++;
      // Emit 64 KB chunks up to 10 chunks (640 KB total)
      if (chunksPulled <= 10) {
        controller.enqueue(new Uint8Array(64 * 1024));
      } else {
        controller.close();
      }
    },
  });

  const req = new Request("https://proofsec.example.com/api/scan", {
    method: "POST",
    body: stream,
    duplex: "half",
  } as RequestInit);

  await assert.rejects(
    () => readRequestTextWithLimit(req, 100 * 1024),
    (err: unknown) => err instanceof PayloadTooLargeError
  );
  // Must abort immediately around chunk 2 (128 KB > 100 KB), well before all 10 chunks
  assert.ok(chunksPulled <= 3, `Expected early abort, pulled ${chunksPulled} chunks`);
});

test("validateZipEntries rejects ZIP bombs by entry count, single size, total size, and compression ratio", () => {
  // 1. Entry count > 2000
  const manyEntries = Array.from({ length: 2001 }, (_, i) => ({
    entryName: `file-${i}.js`,
    unixMode: 0o100644,
    uncompressedSize: 100,
    compressedSize: 50,
  }));
  assert.throws(() => validateZipEntries(manyEntries, "/tmp/extract"), /max 2000/i);

  // 2. Single file > 10 MB
  assert.throws(
    () =>
      validateZipEntries(
        [{ entryName: "huge.js", unixMode: 0o100644, uncompressedSize: 11 * 1024 * 1024, compressedSize: 5 * 1024 * 1024 }],
        "/tmp/extract"
      ),
    /10 MB/i
  );

  // 3. Total uncompressed > 100 MB (e.g. 11 files of 9.5 MB each = 104.5 MB)
  const totalBomb = Array.from({ length: 11 }, (_, i) => ({
    entryName: `part-${i}.js`,
    unixMode: 0o100644,
    uncompressedSize: Math.floor(9.5 * 1024 * 1024),
    compressedSize: 1024 * 1024,
  }));
  assert.throws(() => validateZipEntries(totalBomb, "/tmp/extract"), /100 MB/i);

  // 4. Compression ratio > 100:1 when uncompressed > 1 MB
  assert.throws(
    () =>
      validateZipEntries(
        [{ entryName: "ratio.js", unixMode: 0o100644, uncompressedSize: 5 * 1024 * 1024, compressedSize: 1024 }],
        "/tmp/extract"
      ),
    /compression ratio/i
  );
});

test("malformed extra.dataflow_trace downgrades to LIKELY instead of CONFIRMED", async () => {
  // Boolean or empty object must NOT auto-confirm
  assert.equal(hasRealSourceAndSink(undefined, { dataflow_trace: true }, 4), false);
  assert.equal(hasRealSourceAndSink(undefined, { dataflow_trace: {} }, 4), false);
  assert.equal(
    hasRealSourceAndSink(
      undefined,
      { dataflow_trace: { taint_source: [null, { location: { path: "app.js", start: { line: 2 } } }] } },
      4
    ),
    false
  );

  // Valid structured Semgrep dataflow_trace passes
  assert.equal(
    hasRealSourceAndSink(
      undefined,
      {
        dataflow_trace: {
          taint_source: [null, { location: { path: "app.js", start: { line: 2 } } }],
          taint_sink: [null, { location: { path: "app.js", start: { line: 4 } } }],
        },
      },
      4
    ),
    true
  );

  const ctx = new AnalysisContext("/repo");
  ctx.fileContents["/repo/app.js"] = "const a = 1;\nconst q = req.query.id;\nconst b = 2;\ndb.query(q);\n";
  ctx.verifiedEvidence = [
    {
      rawResult: {
        engine: "Semgrep",
        ruleId: "proofsec-sql-injection",
        file: "/repo/app.js",
        line: 4,
        message: "SQLi",
        severity: "CRITICAL",
        snippet: "db.query(q);",
        extra: { dataflow_trace: { malformed: true } },
      },
      isValid: false,
      verifiedTrace: [],
    },
  ];
  await new EvidenceVerificationStage().execute(ctx);
  assert.equal(ctx.verifiedEvidence[0].verificationStatus, "LIKELY");
  assert.equal(ctx.verifiedEvidence[0].isValid, true);
});

test("createPinnedLookup returns only the pre-validated public IP", async () => {
  const pinned = createPinnedLookup([{ address: "93.184.216.34", family: 4 }]);

  await new Promise<void>((resolve, reject) => {
    pinned("example.com", { all: false }, (err: any, address: string, family: number) => {
      if (err) return reject(err);
      assert.equal(address, "93.184.216.34");
      assert.equal(family, 4);
      resolve();
    });
  });

  await new Promise<void>((resolve, reject) => {
    pinned("example.com", { all: true }, (err: any, addresses: any[]) => {
      if (err) return reject(err);
      assert.deepEqual(addresses, [{ address: "93.184.216.34", family: 4 }]);
      resolve();
    });
  });
});
