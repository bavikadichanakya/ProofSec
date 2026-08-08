import crypto from "crypto";
import { GITHUB_WEBHOOK_SECRET } from "./app";

/**
 * Verifies the GitHub Webhook payload signature.
 * Prevents unauthorized requests from spoofing webhook events.
 */
export function verifySignature(payload: string, signature: string | null): boolean {
  if (!GITHUB_WEBHOOK_SECRET) {
    console.error("GITHUB_WEBHOOK_SECRET is missing. Cannot verify signature.");
    return false;
  }
  
  if (!signature) {
    return false;
  }

  const hmac = crypto.createHmac("sha256", GITHUB_WEBHOOK_SECRET);
  hmac.update(payload);
  const calculatedSignature = `sha256=${hmac.digest("hex")}`;

  try {
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(calculatedSignature));
  } catch (e) {
    return false;
  }
}
