import dns from "dns";
import http from "http";
import https from "https";
import net from "net";

export interface DnsLookupAddress {
  address: string;
  family: number;
}

export type DnsLookupFn = (hostname: string) => Promise<DnsLookupAddress[]>;

const defaultDnsLookup: DnsLookupFn = (hostname: string) =>
  dns.promises.lookup(hostname, { all: true, verbatim: true });

const SENSITIVE_REDIRECT_HEADERS = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "x-api-key",
]);

const BLOCKED_HEADER_NAMES = new Set([
  "host",
  "connection",
  "content-length",
  "transfer-encoding",
  "te",
  "upgrade",
  "cookie",
  "x-real-ip",
]);

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0) return true;                                  // 0.0.0.0/8 (unspecified)
  if (a === 10) return true;                                 // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true;         // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true;                                // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true;                   // 169.254.0.0/16 (link-local / metadata)
  if (a === 172 && b >= 16 && b <= 31) return true;          // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 0 && c === 0) return true;          // 192.0.0.0/24 (IETF protocol)
  if (a === 192 && b === 0 && c === 2) return true;          // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 168) return true;                   // 192.168.0.0/16 (RFC1918)
  if (a === 198 && (b === 18 || b === 19)) return true;      // 198.18.0.0/15 (benchmark)
  if (a === 198 && b === 51 && c === 100) return true;       // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return true;        // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return true;                                 // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved
  return false;
}

function isBlockedIpv6(rawIp: string): boolean {
  const ip = rawIp.replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();
  if (ip === "::" || ip === "::1" || ip === "0:0:0:0:0:0:0:1" || ip === "0:0:0:0:0:0:0:0") {
    return true;
  }

  // IPv4-mapped IPv6 in dotted form: ::ffff:127.0.0.1
  const v4MappedDotted = ip.match(/^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
  if (v4MappedDotted) {
    return isBlockedIpv4(v4MappedDotted[1]);
  }

  // IPv4-mapped IPv6 in hex form: ::ffff:7f00:1 or 0:0:0:0:0:ffff:7f00:1
  const v4MappedHex = ip.match(/(?:^|:)ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (v4MappedHex) {
    const hi = parseInt(v4MappedHex[1], 16);
    const lo = parseInt(v4MappedHex[2], 16);
    const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
    return isBlockedIpv4(ipv4);
  }

  const firstHextet = parseInt(ip.split(":")[0] || "0", 16);
  if (Number.isNaN(firstHextet)) return true;

  // fc00::/7 (Unique Local Addresses: fc00..fdff)
  if ((firstHextet & 0xfe00) === 0xfc00) return true;
  // fe80::/10 (Link-local)
  if ((firstHextet & 0xffc0) === 0xfe80) return true;
  // ff00::/8 (Multicast)
  if ((firstHextet & 0xff00) === 0xff00) return true;

  return false;
}

export function isPublicIp(rawIp: string): boolean {
  const cleaned = rawIp.replace(/^\[|\]$/g, "");
  const version = net.isIP(cleaned);
  if (version === 4) return !isBlockedIpv4(cleaned);
  if (version === 6) return !isBlockedIpv6(cleaned);
  return false;
}

/**
 * Synchronous URL, scheme, credential, hostname, and literal-IP validation.
 */
export function validateUrlSyntaxAndHost(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Blocked URL scheme: ${parsed.protocol}`);
  }

  if (parsed.username || parsed.password) {
    throw new Error("URLs with embedded credentials are not allowed");
  }

  const host = parsed.hostname.toLowerCase();
  const bareHost = host.replace(/^\[|\]$/g, "");

  if (
    !bareHost ||
    bareHost === "localhost" ||
    bareHost.endsWith(".localhost") ||
    bareHost.endsWith(".local") ||
    bareHost.endsWith(".internal")
  ) {
    throw new Error(`Blocked internal/local hostname: ${host}`);
  }

  const ipVersion = net.isIP(bareHost);
  if (ipVersion !== 0) {
    if (!isPublicIp(bareHost)) {
      throw new Error(`Blocked non-public IP address: ${bareHost}`);
    }
    return parsed;
  }

  // Reject single-label hostnames (e.g. "redis", "metadata", "db")
  if (!bareHost.includes(".")) {
    throw new Error(`Blocked single-label hostname: ${bareHost}`);
  }

  return parsed;
}

/**
 * Validates URL syntax AND resolves DNS records to ensure every returned IP is public.
 */
export async function validateOutboundUrlWithIps(
  rawUrl: string,
  lookupFn: DnsLookupFn = defaultDnsLookup
): Promise<{ url: URL; addresses: DnsLookupAddress[] }> {
  const parsed = validateUrlSyntaxAndHost(rawUrl);
  const bareHost = parsed.hostname.replace(/^\[|\]$/g, "");

  const ipVersion = net.isIP(bareHost);
  if (ipVersion !== 0) {
    return { url: parsed, addresses: [{ address: bareHost, family: ipVersion }] };
  }

  let addresses: DnsLookupAddress[];
  try {
    addresses = await lookupFn(bareHost);
  } catch (err: any) {
    throw new Error(`DNS resolution failed for ${bareHost}: ${err?.message || "unknown error"}`);
  }

  if (!Array.isArray(addresses) || addresses.length === 0) {
    throw new Error(`DNS resolution returned no addresses for ${bareHost}`);
  }

  for (const entry of addresses) {
    if (!isPublicIp(entry.address)) {
      throw new Error(`Blocked DNS resolution to non-public IP ${entry.address} for ${bareHost}`);
    }
  }

  return { url: parsed, addresses };
}

export async function validateOutboundUrl(
  rawUrl: string,
  lookupFn: DnsLookupFn = defaultDnsLookup
): Promise<URL> {
  const { url } = await validateOutboundUrlWithIps(rawUrl, lookupFn);
  return url;
}

/**
 * Creates a Node net.lookup callback pinned to pre-validated public IPs
 * so DNS rebinding cannot occur between validation and TCP connect.
 */
export function createPinnedLookup(addresses: DnsLookupAddress[]) {
  if (!addresses || addresses.length === 0) {
    throw new Error("createPinnedLookup requires at least one validated IP");
  }
  const primary = addresses[0];
  return (
    _hostname: string,
    optionsOrCb: any,
    maybeCb?: any
  ) => {
    const cb = typeof optionsOrCb === "function" ? optionsOrCb : maybeCb;
    const opts = typeof optionsOrCb === "object" && optionsOrCb !== null ? optionsOrCb : {};
    if (opts.all) {
      cb(null, addresses);
    } else {
      cb(null, primary.address, primary.family);
    }
  };
}

/**
 * Validates and filters custom outbound headers against injection and spoofing denylist.
 */
export function sanitizeCustomHeaders(
  headers?: Record<string, string>
): Record<string, string> {
  if (!headers) return {};
  const clean: Record<string, string> = {};

  for (const [rawKey, rawVal] of Object.entries(headers)) {
    const key = rawKey.trim();
    const val = String(rawVal ?? "");

    if (!key || /[\r\n\0:]/.test(key)) {
      throw new Error(`Invalid header name: ${rawKey}`);
    }
    if (/[\r\n\0]/.test(val)) {
      throw new Error(`Invalid CR/LF characters in header value for ${key}`);
    }

    const lower = key.toLowerCase();
    if (
      BLOCKED_HEADER_NAMES.has(lower) ||
      lower.startsWith("proxy-") ||
      lower.startsWith("x-forwarded-")
    ) {
      throw new Error(`Blocked restricted header: ${key}`);
    }

    clean[key] = val;
  }

  return clean;
}

function stripSensitiveHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    if (!SENSITIVE_REDIRECT_HEADERS.has(k.toLowerCase())) {
      out[k] = v;
    }
  }
  return out;
}

export interface SafeFetchOptions extends RequestInit {
  timeoutMs?: number;
  maxRedirects?: number;
  lookupFn?: DnsLookupFn;
  fetchFn?: typeof fetch;
}

async function pinnedHttpRequest(
  targetUrl: URL,
  addresses: DnsLookupAddress[],
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const isHttps = targetUrl.protocol === "https:";
  const transport = isHttps ? https : http;
  const pinnedLookup = createPinnedLookup(addresses);

  return new Promise<Response>((resolve, reject) => {
    const req = transport.request(
      {
        protocol: targetUrl.protocol,
        hostname: targetUrl.hostname,
        port: targetUrl.port || (isHttps ? 443 : 80),
        path: `${targetUrl.pathname}${targetUrl.search}`,
        method: init.method || "GET",
        headers: init.headers as Record<string, string>,
        lookup: pinnedLookup as any,
        ...(isHttps ? { servername: targetUrl.hostname } : {}),
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          const bodyBuffer = Buffer.concat(chunks);
          const responseHeaders = new Headers();
          for (const [k, v] of Object.entries(res.headers)) {
            if (Array.isArray(v)) {
              v.forEach((item) => responseHeaders.append(k, item));
            } else if (v !== undefined) {
              responseHeaders.set(k, v);
            }
          }
          resolve(
            new Response(bodyBuffer, {
              status: res.statusCode || 200,
              statusText: res.statusMessage || "",
              headers: responseHeaders,
            })
          );
        });
      }
    );

    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`Request timed out after ${timeoutMs}ms`));
    });
    req.on("error", reject);

    if (typeof init.body === "string" || Buffer.isBuffer(init.body)) {
      req.write(init.body);
    }
    req.end();
  });
}

/**
 * SSRF-safe fetch wrapper with DNS-pinned connections (prevents TOCTOU rebinding),
 * manual redirect revalidation (max 3 hops), and stripping of sensitive headers on cross-origin redirects.
 */
export async function safeFetch(
  rawUrl: string,
  options: SafeFetchOptions = {}
): Promise<Response> {
  const {
    timeoutMs = 10_000,
    maxRedirects = 3,
    lookupFn = defaultDnsLookup,
    fetchFn,
    headers: rawHeaders,
    ...restInit
  } = options;

  let { url: currentUrl, addresses: currentAddresses } = await validateOutboundUrlWithIps(rawUrl, lookupFn);
  let currentHeaders = sanitizeCustomHeaders(
    rawHeaders && !Array.isArray(rawHeaders) && !(rawHeaders instanceof Headers)
      ? (rawHeaders as Record<string, string>)
      : undefined
  );

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = fetchFn
      ? await fetchFn(currentUrl.toString(), {
          ...restInit,
          headers: currentHeaders,
          redirect: "manual",
          signal: AbortSignal.timeout(timeoutMs),
        })
      : await pinnedHttpRequest(currentUrl, currentAddresses, { ...restInit, headers: currentHeaders }, timeoutMs);

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) {
        return res;
      }
      if (hop === maxRedirects) {
        throw new Error(`Too many redirects (max ${maxRedirects})`);
      }

      const nextUrlRaw = new URL(location, currentUrl).toString();
      const validatedNext = await validateOutboundUrlWithIps(nextUrlRaw, lookupFn);

      if (validatedNext.url.origin !== currentUrl.origin) {
        currentHeaders = stripSensitiveHeaders(currentHeaders);
      }

      currentUrl = validatedNext.url;
      currentAddresses = validatedNext.addresses;
      continue;
    }

    return res;
  }

  throw new Error(`Too many redirects (max ${maxRedirects})`);
}
