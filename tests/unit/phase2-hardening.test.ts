import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import AdmZip from "adm-zip";
import { getEnv, validateEnv } from "../../src/lib/env";
import { CircuitBreaker, fetchWithTimeout } from "../../src/lib/resilience/circuitBreaker";
import {
  checkInMemoryRateLimit,
  resetInMemoryRateLimits,
} from "../../src/lib/security/rateLimit";
import {
  logAuditEvent,
  getRecentAuditEvents,
  clearMemoryAuditEvents,
} from "../../src/lib/security/audit";
import { WorkspaceManager } from "../../src/lib/security/orchestrator/WorkspaceManager";

test("env.ts loads defaults without throwing when optional keys are absent", () => {
  const originalGemini = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const loaded = getEnv(true);
  assert.equal(loaded.GUARDRAIL_DEFAULT_POLICY, "block");
  assert.ok(loaded.AI_REQUEST_TIMEOUT_MS > 0);
  if (originalGemini !== undefined) process.env.GEMINI_API_KEY = originalGemini;
});

test("validateEnv throws descriptive error when required keys are missing", () => {
  const saved = {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
  delete process.env.GEMINI_API_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  assert.throws(() => validateEnv(), /Missing required environment variables/);

  if (saved.GEMINI_API_KEY) process.env.GEMINI_API_KEY = saved.GEMINI_API_KEY;
  if (saved.NEXT_PUBLIC_SUPABASE_URL)
    process.env.NEXT_PUBLIC_SUPABASE_URL = saved.NEXT_PUBLIC_SUPABASE_URL;
  if (saved.NEXT_PUBLIC_SUPABASE_ANON_KEY)
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = saved.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  getEnv(true);
});

test("CircuitBreaker opens after threshold failures and resets after timeout", async () => {
  const breaker = new CircuitBreaker({
    name: "test-breaker",
    failureThreshold: 2,
    resetTimeoutMs: 50,
  });

  await assert.rejects(
    () =>
      breaker.execute(async () => {
        throw new Error("boom 1");
      }),
    /boom 1/
  );
  assert.equal(breaker.getState(), "CLOSED");

  await assert.rejects(
    () =>
      breaker.execute(async () => {
        throw new Error("boom 2");
      }),
    /boom 2/
  );
  assert.equal(breaker.getState(), "OPEN");

  await assert.rejects(
    () => breaker.execute(async () => "should-not-run"),
    /is OPEN/
  );

  await new Promise((r) => setTimeout(r, 65));
  assert.equal(breaker.getState(), "HALF_OPEN");
  const ok = await breaker.execute(async () => "recovered");
  assert.equal(ok, "recovered");
  assert.equal(breaker.getState(), "CLOSED");
});

test("fetchWithTimeout aborts slow requests", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = ((_url: string | URL | Request, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        const err = new Error("Aborted");
        err.name = "AbortError";
        reject(err);
      });
    })) as typeof fetch;

  try {
    await assert.rejects(
      () => fetchWithTimeout("https://example.invalid/slow", {}, 25),
      /timed out after 25ms/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("checkInMemoryRateLimit enforces window limit", () => {
  resetInMemoryRateLimits();
  const r1 = checkInMemoryRateLimit({ key: "1.2.3.4", action: "test", limit: 2, windowMs: 10_000 });
  const r2 = checkInMemoryRateLimit({ key: "1.2.3.4", action: "test", limit: 2, windowMs: 10_000 });
  const r3 = checkInMemoryRateLimit({ key: "1.2.3.4", action: "test", limit: 2, windowMs: 10_000 });

  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 1);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 0);
  assert.equal(r3.allowed, false);
});

test("logAuditEvent records events into in-memory ring buffer without DB", async () => {
  clearMemoryAuditEvents();
  const prevDb = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;

  await logAuditEvent("GUARDRAIL_BLOCK", "user-1", "org-1", { rule: "pi-1" }, "127.0.0.1");
  const events = getRecentAuditEvents(10);
  assert.equal(events.length, 1);
  assert.equal(events[0].action, "GUARDRAIL_BLOCK");
  assert.equal(events[0].actorId, "user-1");

  if (prevDb !== undefined) process.env.DATABASE_URL = prevDb;
});

test("WorkspaceManager creates and cleans up code workspace and blocks Zip Slip", async () => {
  const wm = new WorkspaceManager();
  const { targetPath, tempDir } = await wm.setupWorkspace("const x = 1;", "javascript");
  const content = await fs.readFile(targetPath, "utf8");
  assert.equal(content, "const x = 1;");
  await wm.cleanup();
  await assert.rejects(() => fs.stat(tempDir));

  // Zip Slip test
  const zipPath = path.join(os.tmpdir(), `zipslip-test-${Date.now()}.zip`);
  const zip = new AdmZip();
  zip.addFile("evil.txt", Buffer.from("pwned"));
  zip.getEntries()[0].entryName = "../evil.txt";
  zip.writeZip(zipPath);

  const wm2 = new WorkspaceManager();
  try {
    await assert.rejects(
      () => wm2.setupWorkspace(undefined, "javascript", undefined, "uploads", undefined, zipPath),
      /Zip Slip/
    );
  } finally {
    await wm2.cleanup();
    await fs.rm(zipPath, { force: true }).catch(() => {});
  }
});
