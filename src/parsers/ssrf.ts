// SSRF and DNS-rebinding guard for every outbound request.
//
// Flow per hop: validate URL -> resolve the host once -> every resolved IP must
// be public -> connect to that validated IP -> on redirect, repeat the whole
// check for the Location target before connecting.
//
// The default fetcher pins the connection to the validated IP on Bun (Host
// header and TLS server name keep the original hostname). Non-Bun runtimes fail
// closed with UnsafeUrlError("unpinned_runtime") unless the caller supplies an
// IP-pinned SafeFetcher.

export class UnsafeUrlError extends Error {
  readonly code = "422_unsafe_url" as const;
  constructor(readonly reason: string, message?: string) {
    super(message ?? `unsafe url: ${reason}`);
    this.name = "UnsafeUrlError";
  }
}

export interface NormalizedStoreUrl {
  /** origin + path + query, no fragment */
  url: string;
  origin: string;
  hostname: string;
  protocol: "http:" | "https:";
  port: string;
  path: string;
}

export type DnsResolver = (hostname: string) => Promise<string[]>;

export interface SafeFetchRequest {
  url: string;
  hostname: string;
  resolvedIp: string;
  method: "GET" | "HEAD";
  headers: Record<string, string>;
  redirect: "manual";
  signal?: AbortSignal;
}

export type SafeFetcher = (req: SafeFetchRequest) => Promise<Response>;

const BLOCKED_SUFFIXES = [".localhost", ".local", ".internal", ".arpa", ".lan", ".home", ".corp", ".intranet", ".localdomain"];
const BLOCKED_HOSTS = new Set(["localhost", "localhost.localdomain", "metadata", "metadata.google.internal"]);
const ALLOWED_PORTS = new Set(["", "80", "443", "8080", "8443"]);
const MAX_URL_LENGTH = 2048;

export function validateAndNormalizeStoreUrl(rawUrl: string): NormalizedStoreUrl {
  if (typeof rawUrl !== "string") throw new UnsafeUrlError("not_a_string");
  const trimmed = rawUrl.trim();
  if (!trimmed) throw new UnsafeUrlError("empty");
  if (trimmed.length > MAX_URL_LENGTH) throw new UnsafeUrlError("too_long");
  // Control characters, whitespace and backslashes are a parser-differential risk.
  if (/[\u0000- \u007f-\u009f\\]/.test(trimmed)) throw new UnsafeUrlError("control_chars");

  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new UnsafeUrlError("malformed");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new UnsafeUrlError("scheme");
  if (parsed.username || parsed.password) throw new UnsafeUrlError("credentials");
  if (!ALLOWED_PORTS.has(parsed.port)) throw new UnsafeUrlError("port");

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!hostname) throw new UnsafeUrlError("malformed_host");
  if (hostname.startsWith("[") || hostname.includes(":")) throw new UnsafeUrlError("ip_literal");
  // WHATWG URL already turns decimal/hex/octal IPv4 forms into dotted quads.
  if (/^[0-9.]+$/.test(hostname) || parseIpv4(hostname) !== null) throw new UnsafeUrlError("ip_literal");
  if (BLOCKED_HOSTS.has(hostname) || BLOCKED_SUFFIXES.some((s) => hostname.endsWith(s))) {
    throw new UnsafeUrlError("internal_host");
  }
  if (hostname.length > 253) throw new UnsafeUrlError("malformed_host");
  const labels = hostname.split(".");
  if (labels.length < 2) throw new UnsafeUrlError("malformed_host");
  for (const label of labels) {
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) throw new UnsafeUrlError("malformed_host");
  }
  if (!/^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/.test(labels[labels.length - 1]!)) throw new UnsafeUrlError("malformed_host");

  const protocol = parsed.protocol as "http:" | "https:";
  const defaultPort = protocol === "https:" ? "443" : "80";
  const port = parsed.port === defaultPort ? "" : parsed.port;
  const origin = `${protocol}//${hostname}${port ? `:${port}` : ""}`;
  const path = parsed.pathname || "/";
  return { url: `${origin}${path}${parsed.search}`, origin, hostname, protocol, port, path };
}

function parseIpv4(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const out: number[] = [];
  for (const part of parts) {
    if (!/^(?:0|[1-9][0-9]{0,2})$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    out.push(n);
  }
  return out;
}

function ipv4ToInt(o: number[]): number {
  return ((o[0]! << 24) >>> 0) + (o[1]! << 16) + (o[2]! << 8) + o[3]!;
}

const IPV4_BLOCKED: Array<[string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.31.196.0", 24],
  ["192.52.193.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["192.175.48.0", 24],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

function isPublicIpv4(octets: number[]): boolean {
  const value = ipv4ToInt(octets);
  for (const [base, bits] of IPV4_BLOCKED) {
    const mask = (~0 << (32 - bits)) >>> 0;
    if (((value & mask) >>> 0) === (ipv4ToInt(parseIpv4(base)!) & mask) >>> 0) return false;
  }
  return true;
}

/** Parses an IPv6 address into 8 16-bit groups. Returns null for anything malformed or zoned. */
function parseIpv6(input: string): number[] | null {
  let ip = input;
  if (ip.startsWith("[") && ip.endsWith("]")) ip = ip.slice(1, -1);
  if (!ip.includes(":") || ip.includes("%")) return null;
  let tail: number[] = [];
  const lastColon = ip.lastIndexOf(":");
  const maybeV4 = ip.slice(lastColon + 1);
  if (maybeV4.includes(".")) {
    const v4 = parseIpv4(maybeV4);
    if (!v4) return null;
    tail = [(v4[0]! << 8) | v4[1]!, (v4[2]! << 8) | v4[3]!];
    ip = ip.slice(0, lastColon + 1) + "0";
  }
  const halves = ip.split("::");
  if (halves.length > 2) return null;
  const parseGroups = (s: string): number[] | null => {
    if (s === "") return [];
    const out: number[] = [];
    for (const g of s.split(":")) {
      if (!/^[0-9a-f]{1,4}$/i.test(g)) return null;
      out.push(parseInt(g, 16));
    }
    return out;
  };
  const head = parseGroups(halves[0]!);
  const rest = halves.length === 2 ? parseGroups(halves[1]!) : [];
  if (!head || !rest) return null;
  let groups: number[];
  if (halves.length === 2) {
    const fill = 8 - head.length - rest.length - (tail.length ? 1 : 0);
    if (fill < 1) return null;
    groups = [...head, ...new Array<number>(fill).fill(0), ...rest];
  } else {
    groups = head;
  }
  // The "0" placeholder stands in for the two IPv4 groups.
  if (tail.length) groups = [...groups.slice(0, groups.length - 1), ...tail];
  return groups.length === 8 ? groups : null;
}

export function isPublicIp(ip: string): boolean {
  if (typeof ip !== "string" || !ip) return false;
  const v4 = parseIpv4(ip.trim());
  if (v4) return isPublicIpv4(v4);
  const g = parseIpv6(ip.trim().toLowerCase());
  if (!g) return false;

  const first = g[0]!;
  const allZeroPrefix = (n: number) => g.slice(0, n).every((x) => x === 0);
  // ::ffff:a.b.c.d (IPv4-mapped): judge the embedded IPv4.
  if (allZeroPrefix(5) && g[5] === 0xffff) return isPublicIpv4([g[6]! >> 8, g[6]! & 0xff, g[7]! >> 8, g[7]! & 0xff]);
  // ::, ::1 and deprecated IPv4-compatible ::a.b.c.d
  if (allZeroPrefix(6)) return false;
  // 64:ff9b::/96 and 64:ff9b:1::/48 NAT64
  if (first === 0x64 && g[1] === 0xff9b) return false;
  // 100::/64 discard
  if (first === 0x100 && g[1] === 0 && g[2] === 0 && g[3] === 0) return false;
  // 2001:db8::/32 documentation, 2001::/32 Teredo, 2001:2::/48 benchmarking, 2001:20::/28 ORCHIDv2
  if (first === 0x2001 && (g[1] === 0x0db8 || g[1] === 0 || g[1] === 0x0002 || (g[1]! & 0xfff0) === 0x0020)) return false;
  // 3fff::/20 documentation (RFC 9637)
  if (first === 0x3fff && (g[1]! & 0xf000) === 0x0000) return false;
  // 2002::/16 6to4: judge the embedded IPv4.
  if (first === 0x2002) return isPublicIpv4([g[1]! >> 8, g[1]! & 0xff, g[2]! >> 8, g[2]! & 0xff]);
  // Only global unicast 2000::/3 is public. This excludes ULA, link-local and multicast.
  return (first & 0xe000) === 0x2000;
}

/** OS resolver via node:dns. A runtime without it fails closed with dns_failed. */
export const defaultDnsResolver: DnsResolver = async (hostname) => {
  const specifier = ["node", "dns/promises"].join(":");
  const dns = (await import(specifier)) as {
    lookup(host: string, opts: { all: true; verbatim?: boolean }): Promise<Array<{ address: string }>>;
  };
  const rows = await dns.lookup(hostname, { all: true, verbatim: true });
  return rows.map((r) => r.address);
};

export const defaultSafeFetcher: SafeFetcher = (req) => {
  const base = { method: req.method, redirect: "manual" as const, signal: req.signal };
  // Fail closed outside Bun so callers cannot silently lose IP pinning against DNS rebinding.
  if (!("Bun" in globalThis)) {
    throw new UnsafeUrlError("unpinned_runtime", "Non-Bun runtimes require a custom IP-pinned SafeFetcher");
  }
  const url = new URL(req.url);
  const host = url.host;
  url.hostname = req.resolvedIp.includes(":") ? `[${req.resolvedIp}]` : req.resolvedIp;
  const pinned = {
    ...base,
    headers: { ...req.headers, host },
    // A pooled connection to a shared IP could belong to another hostname.
    keepalive: false,
    tls: { serverName: req.hostname },
  };
  return fetch(url.toString(), pinned);
};

const MAX_DNS_ANSWERS = 64;

/** Resolves a validated host and returns all validated public IPs (IPv4 first), or throws if any answer is non-public. */
export async function resolvePublicIps(hostname: string, resolver: DnsResolver = defaultDnsResolver): Promise<string[]> {
  let ips: string[];
  try {
    ips = await resolver(hostname);
  } catch {
    throw new UnsafeUrlError("dns_failed", `dns lookup failed for ${hostname}`);
  }
  if (!Array.isArray(ips) || ips.length === 0) throw new UnsafeUrlError("dns_empty");
  if (ips.length > MAX_DNS_ANSWERS) throw new UnsafeUrlError("dns_too_many");
  for (const ip of ips) {
    if (!isPublicIp(ip)) throw new UnsafeUrlError("non_public_ip", `${hostname} resolved to non-public address ${ip}`);
  }
  const seen = new Set<string>();
  const v4: string[] = [];
  const v6: string[] = [];
  for (const raw of ips) {
    const ip = raw.trim();
    if (seen.has(ip)) continue;
    seen.add(ip);
    if (ip.includes(":")) v6.push(ip);
    else v4.push(ip);
  }
  return [...v4, ...v6];
}

/** Resolves a validated host and returns its preferred public IP (IPv4 first), or throws if any answer is non-public. */
export async function resolvePublicIp(hostname: string, resolver: DnsResolver = defaultDnsResolver): Promise<string> {
  const ips = await resolvePublicIps(hostname, resolver);
  return ips[0]!;
}

const SENSITIVE_REDIRECT_HEADERS = new Set(["authorization", "cookie", "proxy-authorization"]);

function stripCrossOriginHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    if (!SENSITIVE_REDIRECT_HEADERS.has(k.toLowerCase())) out[k] = v;
  }
  return out;
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export interface SafeFetchOptions {
  resolver?: DnsResolver;
  fetcher?: SafeFetcher;
  method?: "GET" | "HEAD";
  headers?: Record<string, string>;
  maxRedirects?: number;
  /** Maximum number of validated IPs to attempt per hop on immediate connect failures (default 2, max 3). */
  maxIpAttempts?: number;
  /** Absolute epoch ms deadline; no further IP retry is started once reached. */
  deadlineAt?: number;
  now?: () => number;
  signal?: AbortSignal;
  /** Called before every network hop (including redirects). Throw to stop. */
  beforeRequest?: (url: NormalizedStoreUrl) => Promise<void> | void;
}

export interface SafeFetchResult {
  response: Response;
  finalUrl: string;
  resolvedIp: string;
  redirects: string[];
}

export async function safeFetchResolved(urlStr: string, opts: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const resolver = opts.resolver ?? defaultDnsResolver;
  const fetcher = opts.fetcher ?? defaultSafeFetcher;
  const maxRedirects = Math.min(opts.maxRedirects ?? 3, 3);
  const maxIpAttempts = Math.max(1, Math.min(3, opts.maxIpAttempts ?? 2));
  const now = opts.now ?? Date.now;
  const redirects: string[] = [];
  const visited = new Set<string>();
  let target = validateAndNormalizeStoreUrl(urlStr);
  let headers: Record<string, string> = { ...(opts.headers ?? {}) };

  for (let hop = 0; ; hop++) {
    if (visited.has(target.url)) throw new UnsafeUrlError("redirect_loop");
    visited.add(target.url);
    const resolvedIps = await resolvePublicIps(target.hostname, resolver);
    await opts.beforeRequest?.(target);
    let response: Response | null = null;
    let resolvedIp = resolvedIps[0]!;
    let lastErr: unknown;
    const candidates = resolvedIps.slice(0, maxIpAttempts);
    for (let i = 0; i < candidates.length; i++) {
      const ip = candidates[i]!;
      resolvedIp = ip;
      try {
        response = await fetcher({
          url: target.url,
          hostname: target.hostname,
          resolvedIp: ip,
          method: opts.method ?? "GET",
          headers: { ...headers },
          redirect: "manual",
          signal: opts.signal,
        });
        break;
      } catch (err) {
        const errName = (err as Error)?.name;
        if (
          err instanceof UnsafeUrlError ||
          opts.signal?.aborted ||
          errName === "TimeoutError" ||
          errName === "AbortError" ||
          (opts.deadlineAt !== undefined && now() >= opts.deadlineAt)
        ) {
          throw err;
        }
        lastErr = err;
      }
    }
    if (!response) throw lastErr;
    const location = response.headers.get("location");
    if (!REDIRECT_STATUSES.has(response.status) || !location) {
      return { response, finalUrl: target.url, resolvedIp, redirects };
    }
    // Drain the redirect body so the connection can close.
    await response.body?.cancel().catch(() => {});
    if (hop >= maxRedirects) throw new UnsafeUrlError("too_many_redirects");
    let next: string;
    try {
      next = new URL(location, target.url).toString();
    } catch {
      throw new UnsafeUrlError("bad_redirect");
    }
    const nextTarget = validateAndNormalizeStoreUrl(next);
    if (target.protocol === "https:" && nextTarget.protocol === "http:") {
      throw new UnsafeUrlError("https_downgrade");
    }
    if (nextTarget.origin !== target.origin) {
      headers = stripCrossOriginHeaders(headers);
    }
    target = nextTarget;
    redirects.push(target.url);
  }
}

/** Reads a response body as text, stopping at maxBytes. */
export async function readTextCapped(response: Response, maxBytes = 2_000_000): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: false });
  let out = "";
  let total = 0;
  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done || !value) return out + decoder.decode();
    const chunk = value.subarray(0, maxBytes - total);
    total += chunk.byteLength;
    out += decoder.decode(chunk, { stream: true });
  }
  await reader.cancel().catch(() => {});
  return out + decoder.decode();
}
