import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),

  // Core AI & Database (optional at module load for offline/test/CLI contexts)
  AI_PROVIDER: z.enum(["gemini", "local"]).default("gemini"),
  LOCAL_AI_URL: z.string().default("http://127.0.0.1:8787"),
  LOCAL_API_TOKEN: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  OPENROUTER_API_KEY: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  DATABASE_SSL_REJECT_UNAUTHORIZED: z
    .string()
    .optional()
    .transform((v) => v !== "false"),

  // Supabase
  NEXT_PUBLIC_SUPABASE_URL: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),

  // Security & Auth
  API_SECRET_TOKEN: z.string().optional(),
  ALLOWED_ORIGINS: z.string().default("http://localhost:3000"),
  SEMGREP_BIN_PATH: z.string().default("semgrep"),

  // Resilience & Timeouts
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
  CIRCUIT_BREAKER_THRESHOLD: z.coerce.number().int().positive().default(5),
  CIRCUIT_BREAKER_RESET_MS: z.coerce.number().int().positive().default(60_000),

  // Runtime Guardrails & DAST
  GUARDRAIL_DEFAULT_POLICY: z.enum(["block", "redact", "log-only"]).default("block"),
  GUARDRAIL_UPSTREAM_URL: z.string().optional(),
  GUARDRAIL_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
  GUARDRAIL_DATA_DIR: z.string().default(".proofsec"),
  DAST_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
});

export type AppEnv = z.infer<typeof EnvSchema>;

let cachedEnv: AppEnv | null = null;

/**
 * Parses and caches environment variables using Zod without throwing on
 * optional external service keys during offline/test/build execution.
 */
export function getEnv(forceReload = false): AppEnv {
  if (cachedEnv && !forceReload) {
    return cachedEnv;
  }

  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

/**
 * Validates that required keys for full web/SAST operation are present.
 * Kept for backwards compatibility with callers expecting explicit validation.
 */
export function validateEnv(): AppEnv {
  const current = getEnv(true);
  const required: Array<keyof AppEnv> = [
    "GEMINI_API_KEY",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  ];

  const missing = required.filter((key) => !current[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  return current;
}

export function requireGeminiKey(): string {
  const key = getEnv().GEMINI_API_KEY;
  if (!key) {
    throw new Error("GEMINI_API_KEY is required for AI analysis");
  }
  return key;
}

export function requireSupabaseEnv(): { url: string; anonKey: string } {
  const current = getEnv();
  if (!current.NEXT_PUBLIC_SUPABASE_URL || !current.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required for Supabase access"
    );
  }
  return {
    url: current.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: current.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

/**
 * Backwards-compatible lazy proxy so importing `env` never crashes
 * offline tests or CLI commands when optional keys are absent.
 */
export const env: AppEnv = new Proxy({} as AppEnv, {
  get(_target, prop: string | symbol) {
    const current = getEnv();
    return current[prop as keyof AppEnv];
  },
});
