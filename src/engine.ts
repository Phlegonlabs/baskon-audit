// Audit engine.
//
// Live audit invariants: at most 15 GET requests (redirect hops count), at least
// 2 s before every request after the first, a 180 s deadline, an honest
// User-Agent, robots.txt respected for our own token, never a cart, checkout,
// order, account or payment URL, no POST and no MCP tools/call. A 401, 403, 429
// or challenge stops the audit; it never retries with other headers.

import { type AuditContext, clean, looksLikeHtml, type PageData, type Resource, type ResourceName } from "./packs/context.ts";
import { commercePack, productDataOf } from "./packs/commerce.ts";
import { agenticPack } from "./packs/agentic.ts";
import { geoPack } from "./packs/geo.ts";
import { seoPack } from "./packs/seo.ts";
import { parseFeed } from "./parsers/feed.ts";
import {
  detectPlatform,
  extractVisiblePrices,
  findProductNodes,
  type HtmlDocument,
  isProductPath,
  jsonLdNodes,
  parseHtml,
  parseSitemap,
  productLinks,
  readProduct,
} from "./parsers/html.ts";
import { CHECKER_TOKENS, evaluateAiBots, evaluateRobots, type ParsedRobots, parseRobots } from "./parsers/robots.ts";
import {
  defaultSafeFetcher,
  readTextCapped,
  safeFetchResolved,
  type SafeFetcher,
  UnsafeUrlError,
  validateAndNormalizeStoreUrl,
} from "./parsers/ssrf.ts";
import { buildPatches, type PatchInput } from "./patches.ts";
import { RULE_PACKS } from "./registry.ts";
import type { AuditFinding, AuditMode, AuditOptions, AuditReport, AuditRequestLog, AuditRunStatus, RulePackId, StatusCounts } from "./types.ts";

export const VERSION = "0.2.0";
export const USER_AGENT = `BaskonBot/1.0 (+https://baskon.app/en/how-it-works) baskon-audit/${VERSION}`;
export const MAX_REQUESTS = 15;
export const MIN_SPACING_MS = 2000;
const DEADLINE_MS = 180_000;
const REQUEST_TIMEOUT_MS = 15_000;
const MAX_CRAWL_DELAY_S = 30;

/** Invalid options or input, as opposed to a refused or failed request. */
export class AuditInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuditInputError";
  }
}

const FORBIDDEN_SEGMENT = /^(?:carts?(?:\.(?:js|json|php))?|checkouts?|orders?|accounts?|my-account|basket|payments?|logout|login|signin|sign-in|admin|wp-admin)$/i;
const HANDLE_PARENT = /^(?:products?|product-page|items?|goods)$/i;
const WRITE_PARAMS = ["add-to-cart", "add_to_cart", "remove_item", "wc-ajax"];

/** URLs the audit never requests: they belong to a shopper or can change state. */
export function isForbiddenUrl(url: string): boolean {
  let u: URL;
  let segments: string[];
  try {
    u = new URL(url);
    segments = decodeURIComponent(u.pathname).split("/").filter(Boolean);
  } catch {
    return true;
  }
  // "/products/cart" (final handle segment) is a product handle, not "/cart" or "/products/cart/add".
  if (
    segments.some(
      (s, i) =>
        FORBIDDEN_SEGMENT.test(s.split(";")[0]!) &&
        !(i === segments.length - 1 && HANDLE_PARENT.test(segments[i - 1] ?? "")),
    )
  ) {
    return true;
  }
  return [...u.searchParams.keys()].some((k) => WRITE_PARAMS.includes(k.toLowerCase()));
}

export function checkPacks(packs: RulePackId[] | undefined): RulePackId[] {
  if (!packs) return [...RULE_PACKS];
  const bad = packs.filter((p) => typeof p !== "string" || !RULE_PACKS.includes(p)).map((p) => clean(String(p), 32));
  if (bad.length || !packs.length) throw new AuditInputError(`unknown rule pack: ${bad.slice(0, 6).join(", ") || "(none)"}; use ${RULE_PACKS.join(",")}`);
  return RULE_PACKS.filter((p) => packs.includes(p));
}

function checkPath(path: string | undefined): string | undefined {
  if (path === undefined) return undefined;
  if (!/^\/(?!\/)/.test(path) || /[\\\u0000- ]/.test(path)) throw new AuditInputError(`path must start with a single "/": ${clean(path, 100)}`);
  return path;
}

/** Origin for offline audits. No request is made, so private hosts are fine here. */
function checkOrigin(origin: string | undefined): string | null {
  if (origin === undefined) return null;
  try {
    const u = new URL(origin);
    if ((u.protocol === "http:" || u.protocol === "https:") && u.hostname) return u.origin;
  } catch {
    // reported below
  }
  throw new AuditInputError(`origin must be an http(s) URL: ${clean(origin, 100)}`);
}

function parseUrl(url: string | null | undefined, base?: string): URL | null {
  if (!url) return null;
  try {
    const u = new URL(url, base);
    return u.protocol === "http:" || u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

const inputResource = (body: string): Resource => ({ state: "ok", url: null, httpStatus: null, body, headers: null, reason: null });

function newContext(mode: AuditMode, opts: AuditOptions, origin: string | null): AuditContext {
  return {
    mode,
    checkedAt: opts.checkedAt ?? new Date((opts.now ?? Date.now)()).toISOString(),
    origin,
    platform: "Custom",
    resources: {},
    productFetches: [],
    pages: [],
    parsedRobots: null,
    sitemap: null,
    feed: opts.feed === undefined ? null : parseFeed(opts.feed),
    productPath: opts.path ?? "/",
  };
}

function productObservations(pages: PageData[]): NonNullable<PatchInput["products"]> {
  return pages.flatMap((p) => {
    const product = readProduct(p.doc.jsonLd, extractVisiblePrices(p.doc.visibleText));
    return product ? [{ ...product, pageUrl: p.url }] : [];
  });
}

/** A store name the site states itself. A page title is not a store name. */
function storeName(doc: HtmlDocument | undefined): string | null {
  if (!doc) return null;
  const org = jsonLdNodes(doc.jsonLd).find((n) => n.types.some((t) => t === "Organization" || t === "OnlineStore" || t === "Store"));
  const name = org?.node["name"];
  return doc.siteName ?? (typeof name === "string" ? name : null);
}

function patchInput(ctx: AuditContext, findings: AuditFinding[]): PatchInput {
  // A shipping cost in a feed isn't on the store's pages, so only pages count here.
  const stated = (id: string) => ctx.mode !== "feed" && findings.some((f) => f.id === id && f.status === "pass");
  const home = ctx.pages[0]?.doc;
  const sitemap = ctx.resources.sitemap;
  return {
    origin: ctx.origin,
    platform: ctx.platform,
    storeName: storeName(home),
    storeDescription: home?.metaDescription ?? null,
    products: productObservations(ctx.pages),
    productData: productDataOf(ctx),
    stated: { shipping: stated("commerce.shipping_details"), returns: stated("commerce.return_policy") },
    blockedBots: ctx.parsedRobots
      ? evaluateAiBots(ctx.parsedRobots, ctx.productPath).filter((b) => b.verdict === "blocked").map((b) => b.bot)
      : [],
    sitemapUrls: sitemap?.state === "ok" && sitemap.url && ctx.sitemap?.isSitemap ? [sitemap.url] : [],
  };
}

interface ReportExtras {
  target: string | null;
  packs: RulePackId[];
  /** Restricts single-file audits to the rules that input can answer. */
  only?: (id: string) => boolean;
  status?: AuditRunStatus;
  requests?: AuditRequestLog[];
  notes?: string[];
}

function buildReport(ctx: AuditContext, extra: ReportExtras): AuditReport {
  const all: AuditFinding[] = [...seoPack(ctx), ...geoPack(ctx), ...commercePack(ctx), ...agenticPack(ctx)];
  const findings = all.filter((f) => extra.packs.includes(f.pack) && (extra.only?.(f.id) ?? true));
  const counts: StatusCounts = { pass: 0, gap: 0, unknown: 0, blocked: 0, unreachable: 0, not_applicable: 0 };
  for (const f of findings) counts[f.status]++;
  const notes = [...(extra.notes ?? [])];
  if (!findings.length) notes.push("None of the selected rule packs has a check for this input.");
  return {
    schema: "baskon-audit-report/0.1",
    tool: { name: "@baskon/audit", version: VERSION },
    mode: ctx.mode,
    target: extra.target ? clean(extra.target, 500) : null,
    origin: ctx.origin,
    platform: ctx.platform,
    checkedAt: ctx.checkedAt,
    status: extra.status ?? "complete",
    packs: extra.packs,
    counts,
    findings,
    patches: buildPatches(patchInput(ctx, all)),
    requests: extra.requests ?? [],
    notes,
  };
}

// ---- Offline audits --------------------------------------------------------------

/** Audits one HTML page that the caller already has. */
export function auditHtml(html: string, opts: AuditOptions = {}): AuditReport {
  const packs = checkPacks(opts.packs);
  const path = checkPath(opts.path);
  const doc = parseHtml(html);
  const given = checkOrigin(opts.origin);
  const canonical = parseUrl(doc.canonical);
  const url = given ? new URL(path ?? canonical?.pathname ?? "/", given) : canonical;
  const ctx = newContext("html", opts, url?.origin ?? null);
  ctx.platform = detectPlatform(html, null, doc.generators);
  const pathname = path ?? url?.pathname ?? null;
  const productExpected =
    (pathname !== null && isProductPath(pathname)) ||
    (path !== undefined && path !== "/") ||
    (doc.ogType?.startsWith("product") ?? false) ||
    findProductNodes(doc.jsonLd).length > 0 ||
    // A pasted page with no address and a price on it is most likely a product page.
    (pathname === null && /[$€£¥₩]\s?\d/.test(doc.visibleText));
  ctx.pages = [{ url: url?.href ?? null, httpStatus: null, doc, xRobots: null, productExpected }];
  ctx.productPath = pathname ?? "/";
  return buildReport(ctx, {
    target: opts.target ?? url?.href ?? null,
    packs,
    notes: ["Offline HTML audit: robots.txt, sitemap and discovery files were not checked."],
  });
}

export function auditRobots(robotsTxt: string, opts: AuditOptions = {}): AuditReport {
  const packs = checkPacks(opts.packs);
  checkPath(opts.path);
  const ctx = newContext("robots", opts, checkOrigin(opts.origin));
  ctx.resources.robots = inputResource(robotsTxt);
  ctx.parsedRobots = parseRobots(robotsTxt);
  return buildReport(ctx, {
    target: opts.target ?? null,
    packs,
    only: (id) => id === "geo.robots_ai_bots",
    notes: opts.path ? [] : ['Evaluated on "/". Pass a product path to test product pages.'],
  });
}

export function auditLlmsTxt(markdown: string, opts: AuditOptions = {}): AuditReport {
  const packs = checkPacks(opts.packs);
  const ctx = newContext("llms", opts, checkOrigin(opts.origin));
  ctx.resources.llms = inputResource(markdown);
  return buildReport(ctx, { target: opts.target ?? null, packs, only: (id) => id === "geo.llms_txt" });
}

export function auditFeed(payload: string, opts: AuditOptions = {}): AuditReport {
  const packs = checkPacks(opts.packs);
  const ctx = newContext("feed", { ...opts, feed: payload }, checkOrigin(opts.origin));
  const feed = ctx.feed!;
  ctx.origin ??= parseUrl(feed.rows.find((r) => parseUrl(r.link))?.link)?.origin ?? null;
  ctx.platform = detectPlatform(payload.slice(0, 200_000));
  const notes = [`Parsed ${feed.rows.length} item(s) as ${feed.format.toUpperCase()}${feed.truncated ? "; the feed was truncated" : ""}.`];
  return buildReport(ctx, { target: opts.target ?? null, packs, only: (id) => id.startsWith("commerce."), notes });
}

// ---- Live audit ------------------------------------------------------------------

/** Ends the whole crawl; the message says why. */
class Halt extends Error {}

/** Skips one resource that robots.txt or our own rules do not let us read. */
class Refused extends Error {}

type Kind = "robots" | "entry" | "other";

const skipped = (url: string, reason: string, state: Resource["state"] = "skipped"): Resource => ({
  state,
  url,
  httpStatus: null,
  body: "",
  headers: null,
  reason,
});

export async function auditUrl(rawUrl: string, opts: AuditOptions = {}): Promise<AuditReport> {
  const packs = checkPacks(opts.packs);
  const path = checkPath(opts.path);
  const target = validateAndNormalizeStoreUrl(rawUrl);
  for (const u of [target.url, ...(path ? [new URL(path, target.origin).href] : [])]) {
    if (isForbiddenUrl(u)) throw new UnsafeUrlError("forbidden_path", "refusing to request a cart, checkout, order, account or payment URL");
  }
  if (!opts.fetcher && !("Bun" in globalThis)) {
    throw new UnsafeUrlError("unpinned_runtime", "Non-Bun runtimes require a custom IP-pinned SafeFetcher");
  }

  const now = opts.now ?? Date.now;
  const externalSignal = opts.signal;
  const rawSleep = opts.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const sleep = async (ms: number): Promise<void> => {
    if (!externalSignal) return rawSleep(ms);
    if (externalSignal.aborted) throw halt("cancelled by caller");
    if (opts.sleep) {
      await rawSleep(ms);
      if (externalSignal.aborted) throw halt("cancelled by caller");
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        clearTimeout(timer);
        reject(halt("cancelled by caller"));
      };
      const timer = setTimeout(() => {
        externalSignal.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      externalSignal.addEventListener("abort", onAbort, { once: true });
    });
  };
  const maxRequests = Math.max(1, Math.min(MAX_REQUESTS, opts.maxRequests ?? MAX_REQUESTS));
  const baseSpacing = Math.max(MIN_SPACING_MS, opts.minSpacingMs ?? MIN_SPACING_MS);
  const fetcher: SafeFetcher = opts.fetcher ?? defaultSafeFetcher;
  const startedAt = now();
  const log: AuditRequestLog[] = [];
  const robotsCache = new Map<string, Promise<{ resource: Resource; parsed: ParsedRobots; crawlDelayMs: number }>>();
  let halted: string | null = null;

  const halt = (reason: string): Halt => {
    halted ??= reason;
    return new Halt(halted);
  };

  async function get(url: string, kind: Kind): Promise<Resource> {
    if (externalSignal?.aborted) halt("cancelled by caller");
    if (halted) return skipped(url, `Not requested: ${halted}`);
    let entry: AuditRequestLog | null = null;
    let spacing = baseSpacing;
    try {
      const result = await safeFetchResolved(url, {
        resolver: opts.resolver,
        signal: externalSignal,
        deadlineAt: startedAt + DEADLINE_MS,
        now,
        headers: {
          "user-agent": USER_AGENT,
          accept: kind === "entry" ? "text/html,application/xhtml+xml" : "*/*",
        },
        fetcher: async (req) => {
          const remainingMs = Math.max(1, startedAt + DEADLINE_MS - now());
          const timeout = AbortSignal.timeout(Math.min(REQUEST_TIMEOUT_MS, remainingMs));
          const signal = externalSignal ? AbortSignal.any([timeout, externalSignal]) : timeout;
          const response = await fetcher({ ...req, signal });
          if (entry) entry.httpStatus = response.status;
          return response;
        },
        beforeRequest: async (hop) => {
          if (externalSignal?.aborted) throw halt("cancelled by caller");
          if (isForbiddenUrl(hop.url)) throw new Refused("redirects to a cart, checkout, order, account or payment URL; not followed");
          if (kind !== "robots") {
            const robots = await robotsFor(hop.origin);
            if (halted) throw new Halt(halted);
            const verdict = evaluateRobots(robots.parsed, CHECKER_TOKENS, hop.url.slice(hop.origin.length));
            if (verdict.verdict === "blocked") throw new Refused(`robots.txt disallows BaskonBot (line ${verdict.rule?.line})`);
            spacing = Math.max(baseSpacing, robots.crawlDelayMs);
          }
          if (log.length >= maxRequests) throw halt(`the budget of ${maxRequests} requests is used`);
          if (log.length > 0) await sleep(spacing);
          if (externalSignal?.aborted) throw halt("cancelled by caller");
          if (now() - startedAt >= DEADLINE_MS) throw halt(`the ${DEADLINE_MS / 1000} s deadline was reached`);
          entry = { url: hop.url.slice(0, 500), httpStatus: null, note: null };
          log.push(entry);
        },
      });

      const { response, finalUrl } = result;
      const resource: Resource = { state: "ok", url: finalUrl, httpStatus: response.status, body: "", headers: response.headers, reason: null };
      const status = response.status;
      const challenge = response.headers.get("cf-mitigated");
      if (status === 401 || status === 403 || status === 429 || challenge) {
        await response.body?.cancel().catch(() => {});
        const why = `the store answered HTTP ${status}${challenge ? " (cf-mitigated)" : ""}`;
        (log.at(-1) as AuditRequestLog).note = "stopped: firewall, login or rate limit";
        halt(`${why} and the audit stopped`);
        return { ...resource, state: "blocked", reason: why };
      }
      if (status >= 200 && status < 300) resource.body = await readTextCapped(response);
      else {
        resource.state = status >= 500 ? "unreachable" : "missing";
        await response.body?.cancel().catch(() => {});
      }
      return resource;
    } catch (err) {
      if (externalSignal?.aborted) {
        halt("cancelled by caller");
        const last = log.at(-1);
        if (last && last.httpStatus === null && !last.note) last.note = "cancelled";
        return skipped(url, "Not requested: cancelled by caller");
      }
      if (err instanceof Halt) return skipped(url, `Not requested: ${err.message}`);
      if (err instanceof Refused) return skipped(url, err.message, "blocked");
      if (err instanceof UnsafeUrlError) {
        if (err.reason === "unpinned_runtime") throw err;
        const network = err.reason === "dns_failed" || err.reason === "dns_empty" || err.reason === "dns_too_many" || err.reason.includes("redirect");
        // A target that is itself unsafe is an error for the caller, not a finding.
        if (!network && log.length === 0) throw err;
        if (err.reason === "non_public_ip") halt("a request resolved to a non-public address");
        return skipped(url, `Refused: ${err.reason}`, network ? "unreachable" : "blocked");
      }
      const name = (err as Error)?.name === "TimeoutError" ? "timed out" : "network error";
      const last = log.at(-1);
      if (last) last.note = name;
      return skipped(url, name, "unreachable");
    }
  }

  function robotsFor(origin: string) {
    let cached = robotsCache.get(origin);
    if (!cached) {
      cached = (async () => {
        const resource = await get(`${origin}/robots.txt`, "robots");
        // RFC 9309: if robots.txt cannot be read, assume nothing is allowed. Only a plain 4xx means "no rules".
        if (resource.state === "unreachable" || resource.state === "blocked") halt("robots.txt could not be fetched");
        const parsed = parseRobots(resource.state === "ok" && !looksLikeHtml(resource) ? resource.body : "");
        const delay = evaluateRobots(parsed, CHECKER_TOKENS, "/").crawlDelay ?? 0;
        if (delay > MAX_CRAWL_DELAY_S) halt(`robots.txt asks for a ${delay} s Crawl-delay, longer than this audit waits`);
        return { resource, parsed, crawlDelayMs: delay * 1000 };
      })();
      robotsCache.set(origin, cached);
    }
    return cached;
  }

  const has = (...wanted: RulePackId[]) => wanted.some((p) => packs.includes(p));
  const ctx = newContext("url", opts, target.origin);
  const res = ctx.resources;

  const robots = await robotsFor(target.origin);
  res.robots = robots.resource;
  const readPage = (r: Resource, productExpected: boolean | null): PageData => {
    const doc = parseHtml(r.body);
    const u = new URL(r.url!);
    return {
      url: r.url,
      httpStatus: r.httpStatus,
      doc,
      xRobots: r.headers?.get("x-robots-tag") ?? null,
      productExpected:
        productExpected ?? (isProductPath(u.pathname) || (doc.ogType?.startsWith("product") ?? false) || findProductNodes(doc.jsonLd).length > 0),
    };
  };

  // Nothing past robots.txt is requested when it stopped us: the entry page inherits its state.
  res.entry =
    halted && (robots.resource.state === "blocked" || robots.resource.state === "unreachable")
      ? { ...robots.resource, reason: `Not requested: ${halted}` }
      : await get(target.url, "entry");

  const entryState = res.entry.state;
  if (entryState === "blocked") halted ??= res.entry.reason ?? "the entry page is blocked";
  if (entryState === "unreachable") halted ??= "the store did not answer";

  let origin = target.origin;
  if (entryState === "ok") {
    origin = new URL(res.entry.url!).origin;
    ctx.origin = origin;
    const final = await robotsFor(origin);
    res.robots = final.resource;
    ctx.pages.push(readPage(res.entry, path && new URL(path, origin).pathname === new URL(res.entry.url!).pathname ? true : null));
    ctx.platform = detectPlatform(res.entry.body, res.entry.headers, ctx.pages[0]!.doc.generators);
  }
  const rules = (await robotsFor(origin)).parsed;
  if (res.robots.state === "ok" && !looksLikeHtml(res.robots)) ctx.parsedRobots = rules;

  if (has("seo")) {
    const declared = rules.sitemaps.find((s) => parseUrl(s)?.origin === origin);
    res.sitemap = await get(declared ?? `${origin}/sitemap.xml`, "other");
    if (res.sitemap.state === "ok") {
      let parsed = parseSitemap(res.sitemap.body);
      const info = { isSitemap: parsed.isSitemap, isIndex: parsed.isIndex, total: 0, productUrls: [] as string[] };
      if (parsed.isIndex) {
        const child = parsed.locs.find((l) => /product/i.test(l)) ?? parsed.locs[0];
        if (child && parseUrl(child)?.origin === origin) {
          const r = await get(child, "other");
          parsed = r.state === "ok" ? parseSitemap(r.body) : { isSitemap: false, isIndex: false, locs: [] };
        } else parsed = { isSitemap: false, isIndex: false, locs: [] };
      }
      info.total = parsed.locs.length;
      info.productUrls = parsed.locs.filter((l) => {
        const u = parseUrl(l);
        return u?.origin === origin && isProductPath(u.pathname);
      });
      ctx.sitemap = info;
    }
  }

  const wantsProduct = path !== undefined || has("commerce");
  if (wantsProduct && entryState !== "blocked" && entryState !== "unreachable") {
    const entryUrl = res.entry.url ?? target.url;
    let candidates: string[] = [];
    if (path) candidates = [new URL(path, origin).href];
    else if (!ctx.pages[0]?.productExpected) {
      const linked = ctx.pages[0] ? productLinks(ctx.pages[0].doc.anchors, entryUrl) : [];
      candidates = [...new Set([...linked.slice(0, 1), ...(ctx.sitemap?.productUrls ?? [])])];
    }
    for (const url of candidates.filter((u) => u !== entryUrl && !isForbiddenUrl(u)).slice(0, 2)) {
      const r = await get(url, "other");
      ctx.productFetches.push(r);
      if (r.state === "ok") ctx.pages.push(readPage(r, true));
    }
  }
  const productPage = ctx.pages.find((p) => p.productExpected);
  ctx.productPath = path ?? new URL(productPage?.url ?? res.entry.url ?? target.url).pathname.slice(0, 500);

  const files: Array<[ResourceName, string, boolean]> = [
    ["llms", "/llms.txt", has("geo")],
    ["llmsFull", "/llms-full.txt", has("geo")],
    ["agents", "/agents.md", has("geo")],
    ["ucp", "/.well-known/ucp", has("agentic")],
    ["mcp", "/.well-known/mcp", has("agentic")],
  ];
  for (const [name, file, wanted] of files) if (wanted) res[name] = await get(`${origin}${file}`, "other");

  const status: AuditRunStatus =
    res.entry.state === "blocked" ? "blocked" : res.entry.state === "unreachable" ? "unreachable" : halted ? "partial" : "complete";
  return buildReport(ctx, {
    target: target.url,
    packs,
    status,
    requests: log,
    notes: [
      ...(halted ? [`Stopped early: ${halted}.`] : []),
      ...ctx.productFetches.filter((r) => r.state === "missing").map((r) => `Product page ${clean(r.url ?? "", 300)} answered HTTP ${r.httpStatus}.`),
    ],
  });
}
