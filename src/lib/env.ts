export function validateEnv() {
  const required = [
    "GEMINI_API_KEY",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  ];

  const missing = required.filter(key => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  return {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY!,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    API_SECRET_TOKEN: process.env.API_SECRET_TOKEN,
    SEMGREP_BIN_PATH: process.env.SEMGREP_BIN_PATH || "semgrep"
  };
}

export const env = validateEnv();
