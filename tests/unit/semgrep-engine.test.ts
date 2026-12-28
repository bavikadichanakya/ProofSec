import test from "node:test";
import assert from "node:assert/strict";
import path from "path";
import { SemgrepEngine, resolveSemgrepConfig } from "../../src/lib/security/engines/SemgrepEngine";
import { AnalysisContext } from "../../src/lib/security/context/AnalysisContext";

test("resolveSemgrepConfig locates semgrep.yml in repository root", async () => {
  const found = await resolveSemgrepConfig();
  assert.ok(found, "Expected semgrep.yml to be resolved");
  assert.equal(path.basename(found), "semgrep.yml");
});

test("SemgrepEngine.scan throws descriptive error instead of returning [] when binary is missing", async () => {
  const prev = process.env.SEMGREP_BIN_PATH;
  process.env.SEMGREP_BIN_PATH = "nonexistent-semgrep-binary-xyz";
  try {
    const engine = new SemgrepEngine();
    const ctx = new AnalysisContext(process.cwd());
    await assert.rejects(
      () => engine.scan(ctx),
      /Semgrep binary unavailable/
    );
  } finally {
    if (prev === undefined) delete process.env.SEMGREP_BIN_PATH;
    else process.env.SEMGREP_BIN_PATH = prev;
  }
});
