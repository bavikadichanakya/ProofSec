/**
 * Extracts client IP safely for rate-limiting.
 * Only trusts X-Forwarded-For / X-Real-IP when TRUST_PROXY=true is explicitly enabled,
 * preventing clients from rotating rate-limit buckets via spoofed headers.
 */
export function getTrustedClientIp(
  req: Request,
  trustProxy: boolean = process.env.TRUST_PROXY === "true"
): string {
  if (!trustProxy) {
    return "untrusted-client";
  }

  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const hops = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (hops.length > 0) {
      // Use the right-most hop added by the trusted reverse proxy
      return hops[hops.length - 1];
    }
  }

  return "unknown";
}
