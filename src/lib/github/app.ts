/**
 * GitHub App Configuration & Environment Variables
 */

export const GITHUB_APP_ID = process.env.GITHUB_APP_ID!;
export const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID!;
export const GITHUB_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET!;
export const GITHUB_APP_PRIVATE_KEY = process.env.GITHUB_APP_PRIVATE_KEY ? process.env.GITHUB_APP_PRIVATE_KEY.replace(/\\n/g, '\n') : "";
export const GITHUB_WEBHOOK_SECRET = process.env.GITHUB_WEBHOOK_SECRET!;
export const GITHUB_APP_NAME = process.env.GITHUB_APP_NAME || "ProofSec XAI";
export const GITHUB_APP_SLUG = process.env.GITHUB_APP_SLUG || "proofsec-xai";
export const GITHUB_API_URL = process.env.GITHUB_API_URL || "https://api.github.com";

if (!GITHUB_APP_ID || !GITHUB_APP_PRIVATE_KEY || !GITHUB_WEBHOOK_SECRET) {
  console.warn("⚠️ GitHub App environment variables are missing. GitHub App integration will fail.");
}
