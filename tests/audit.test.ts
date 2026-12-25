import { afterAll, describe, expect, test } from "bun:test";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import * as selfRoot from "@baskon/audit";
import * as selfRegistry from "@baskon/audit/registry";
import * as selfMcp from "@baskon/audit/mcp";
import * as selfCompare from "@baskon/audit/compare";
import * as selfPatches from "@baskon/audit/patches";
import * as selfHtml from "@baskon/audit/parsers/html";
import * as selfHtmlSrc from "@baskon/audit/src/parsers/html.ts";
import * as selfSeo from "@baskon/audit/packs/seo";
import selfAiBotsJson from "@baskon/audit/registry/ai-bots.json";
import selfRulesJson from "@baskon/audit/registry/rules.json";
import selfPlatformsJson from "@baskon/audit/registry/platforms.json";
import selfProtocolsJson from "@baskon/audit/registry/agentic-protocols.json";
import selfPkg from "@baskon/audit/package.json";
import { runCli } from "../src/cli.ts";
import {
  AI_BOTS,
  auditFeed,
  auditHtml,
  auditLlmsTxt,
  auditRobots,
  auditUrl,
  type AuditOptions,
  type AuditReport,
  buildPatches,
  CHECKER_TOKENS,
  AGENTIC_PROTOCOLS,
  compareOffers,
  evaluateRobots,
  formatMarkdown,
  formatSarif,
  formatTable,
  isForbiddenUrl,
  isPublicIp,
  parseFeed,
  parseHtml,
  parseLlmsTxt,
  parseRobots,
  PLATFORMS,
  RULES,
  type SafeFetcher,
  safeFetchResolved,
  UnsafeUrlError,
  validateAndNormalizeStoreUrl,
  VERSION,
} from "../src/index.ts";
import pkg from "../package.json";
import { getPlatform } from "../src/registry.ts";
import { createLiveQueue, createMessageReader, handleMcpRequest } from "../src/mcp.ts";
import { comparePrice, extractVisiblePrices, readProduct } from "../src/parsers/html.ts";
import { defaultSafeFetcher } from "../src/parsers/ssrf.ts";

const PUBLIC_IP = "93.184.216.34";
const ORIGIN = "https://shop.example.com";
const CLI = join(import.meta.dir, "..", "src", "cli.ts");
const MCP = join(import.meta.dir, "..", "src", "mcp.ts");
const AT = "2026-12-13T00:00:00.000Z";

const scratch = await mkdtemp(join(tmpdir(), "baskon-audit-test-"));
afterAll(() => rm(scratch, { recursive: true, force: true }));

// ---- Fixtures --------------------------------------------------------------------

const PRODUCT_LD = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "Cedar Mug",
  sku: "MUG-1",
  gtin13: "4006381333931",
  brand: { "@type": "Brand", name: "Northwind" },
  offers: {
    "@type": "Offer",
    price: "24.00",
    priceCurrency: "USD",
    availability: "https://schema.org/InStock",
    shippingDetails: { "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value: "5.00", currency: "USD" } },
    hasMerchantReturnPolicy: { "@type": "MerchantReturnPolicy", merchantReturnDays: 30 },
  },
};
const PARAGRAPH = "The Cedar Mug holds 350 ml, is glazed inside and out, and ships from our Portland studio.";

function page(opts: { path?: string; ld?: unknown; body?: string; head?: string } = {}): string {
  const path = opts.path ?? "/products/cedar-mug";
  const ld = opts.ld === undefined ? PRODUCT_LD : opts.ld;
  return `<!doctype html><html><head><title>Cedar Mug | Northwind</title>
<meta name="description" content="A hand glazed cedar coloured mug.">
<meta property="og:site_name" content="Northwind">
<link rel="canonical" href="${ORIGIN}${path}">${opts.head ?? ""}
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Northwind"}</script>
${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ""}
</head><body><h1>Cedar Mug</h1><p>${PARAGRAPH}</p><p>Price $24.00</p>${opts.body ?? ""}</body></html>`;
}

const LLMS = `# Northwind
> Handmade ceramics shipped from Portland.

## Catalog
- [Sitemap](${ORIGIN}/sitemap.xml)
- [Shipping policy](${ORIGIN}/policies/shipping)
- [Returns and refunds](${ORIGIN}/policies/refunds)
- [Privacy](${ORIGIN}/policies/privacy)
`;

type Route = { status?: number; body?: string; headers?: Record<string, string> };

function healthyRoutes(): Record<string, Route> {
  const text = { "content-type": "text/plain" };
  const json = { "content-type": "application/json" };
  const html = { "content-type": "text/html" };
  return {
    "/robots.txt": { body: `User-agent: *\nDisallow: /cart\nSitemap: ${ORIGIN}/sitemap.xml\n`, headers: text },
    "/": {
      headers: html,
      body: page({
        path: "/",
        ld: null,
        body: `<a href="/cart">Cart</a><a href="/checkout">Pay</a><a href="/account/login">Me</a><a href="/products/cedar-mug">Mug</a>${"<p>Small batch ceramics for everyday tables, fired twice.</p>".repeat(4)}`,
      }),
    },
    "/sitemap.xml": { body: `<?xml version="1.0"?><sitemapindex><sitemap><loc>${ORIGIN}/sitemap_products_1.xml</loc></sitemap></sitemapindex>` },
    "/sitemap_products_1.xml": {
      body: `<urlset><url><loc>${ORIGIN}/products/cedar-mug</loc></url><url><loc>${ORIGIN}/products/oak-bowl</loc></url></urlset>`,
    },
    "/products/cedar-mug": { body: page({ body: "<p>Care: dishwasher safe, microwave safe and food safe glaze for daily use at home.</p>".repeat(3) }), headers: html },
    "/products/oak-bowl": { body: page({ path: "/products/oak-bowl" }), headers: html },
    "/llms.txt": { body: LLMS, headers: text },
    "/agents.md": { body: "# Agents\nRead only.", headers: text },
    "/.well-known/ucp": { body: '{"ucp":{"version":"2026-01-01"}}', headers: json },
    "/.well-known/mcp": { body: '{"servers":[]}', headers: json },
  };
}

function harness(routes: Record<string, Route>) {
  const calls: Array<{ url: string; method: string; ua: string | undefined; ip: string }> = [];
  const sleeps: number[] = [];
  const fetcher: SafeFetcher = async (req) => {
    calls.push({ url: req.url, method: req.method, ua: req.headers["user-agent"], ip: req.resolvedIp });
    const u = new URL(req.url);
    const route = routes[u.pathname] ?? { status: 404 };
    return new Response(route.body ?? "", { status: route.status ?? 200, headers: route.headers });
  };
  const options = {
    fetcher,
    resolver: async () => [PUBLIC_IP],
    sleep: async (ms: number) => void sleeps.push(ms),
    now: () => Date.parse(AT),
  } satisfies AuditOptions;
  return { calls, sleeps, options, paths: () => calls.map((c) => new URL(c.url).pathname) };
}

const byId = (report: AuditReport, id: string) => {
  const f = report.findings.find((x) => x.id === id);
  if (!f) throw new Error(`no finding ${id}`);
  return f;
};

// ---- Registry ----------------------------------------------------------------------

describe("open registry", () => {
  test("AI bot roster and checker tokens are complete and well-formed", () => {
    expect(AI_BOTS.length).toBe(12);
    expect(new Set(AI_BOTS.map((b) => b.token)).size).toBe(AI_BOTS.length);
    for (const token of ["oai-searchbot", "chatgpt-user", "gptbot", "perplexitybot", "claude-searchbot"]) {
      expect(AI_BOTS.some((b) => b.token === token)).toBe(true);
    }
    expect(CHECKER_TOKENS).toContain("baskonbot");
    for (const bot of AI_BOTS) {
      expect(bot.recommendedAccess).toBe(bot.purpose === "training" ? "owner_choice" : "allow");
      expect(bot.notes.length).toBeGreaterThan(0);
    }
  });

  test("platforms, rules and the agentic protocols reference are consistent", () => {
    expect(VERSION).toBe(pkg.version);
    expect(PLATFORMS.map((p) => p.id)).toEqual([
      "Shopify", "SHOPLINE", "WooCommerce", "CYBERBIZ", "91APP", "Wix", "Squarespace", "BigCommerce", "Custom",
    ]);
    for (const p of PLATFORMS) expect(Object.keys(p.ownership).sort()).toEqual(["edge", "product_schema", "protocol", "robots", "root_files"]);
    const ids = RULES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of RULES) expect(r.id.startsWith(`${r.pack}.`)).toBe(true);
    const referenced = [
      ...AGENTIC_PROTOCOLS.recommendedChecks,
      ...AGENTIC_PROTOCOLS.discoveryFiles.map((f) => f.ruleId),
    ];
    for (const id of referenced) expect(ids).toContain(id);
  });
});

// ---- SSRF --------------------------------------------------------------------------

describe("SSRF defense", () => {
  test.each([
    "http://127.0.0.1/", "http://169.254.169.254/latest/meta-data/", "http://[::1]/", "file:///etc/passwd", "ftp://example.com/",
    "http://localhost/", "http://2130706433/", "http://0x7f.0.0.1/", "http://10.0.0.5/", "https://user:pw@example.com/",
    "https://example.com:22/", "http://printer.local/", "http://metadata.google.internal/", "javascript:alert(1)", "https://example.com\\@127.0.0.1/",
  ])("refuses %s before any request", async (url) => {
    const h = harness({});
    await expect(auditUrl(url, h.options)).rejects.toBeInstanceOf(UnsafeUrlError);
    expect(h.calls).toEqual([]);
  });

  test("classifies private, link-local, CGNAT, ULA and mapped addresses as non-public", () => {
    for (const ip of [
      "127.0.0.1", "10.1.2.3", "172.31.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "198.18.0.100", "224.0.0.1",
      "::", "::1", "fe80::1", "fc00::1", "fd12:3456::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "64:ff9b::7f00:1", "2002:7f00:1::", "fe80::1%eth0",
    ]) {
      expect([ip, isPublicIp(ip)]).toEqual([ip, false]);
    }
    for (const ip of [PUBLIC_IP, "8.8.8.8", "2606:4700:4700::1111"]) expect([ip, isPublicIp(ip)]).toEqual([ip, true]);
  });

  test("refuses a hostname when any resolved address is private", async () => {
    const h = harness(healthyRoutes());
    await expect(auditUrl(ORIGIN, { ...h.options, resolver: async () => [PUBLIC_IP, "127.0.0.1"] })).rejects.toThrow("non-public");
    expect(h.calls).toEqual([]);
  });

  test("does not follow a redirect to a metadata address", async () => {
    const h = harness({ "/": { status: 302, headers: { location: "http://169.254.169.254/latest" } } });
    const report = await auditUrl(ORIGIN, h.options);
    expect(h.calls.every((c) => new URL(c.url).hostname === "shop.example.com")).toBe(true);
    expect(byId(report, "seo.http_reachability").status).toBe("blocked");
  });

  test("re-resolves every redirect hop and passes the validated IP to the fetcher", async () => {
    const seen: string[] = [];
    const fetcher: SafeFetcher = async (req) => {
      seen.push(`${req.hostname} ${req.resolvedIp}`);
      return req.hostname === "a.example.com" ? new Response("", { status: 301, headers: { location: "https://b.example.com/" } }) : new Response("ok");
    };
    const resolver = async (host: string) => [host === "a.example.com" ? "8.8.8.8" : "1.1.1.1"];
    const result = await safeFetchResolved("https://a.example.com/", { fetcher, resolver });
    expect(seen).toEqual(["a.example.com 8.8.8.8", "b.example.com 1.1.1.1"]);
    expect(result.finalUrl).toBe("https://b.example.com/");
  });

  test("the default fetcher connects to the pinned IP and keeps the Host header", async () => {
    const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: (r) => new Response(r.headers.get("host")) });
    try {
      // shop.invalid cannot resolve, so a response proves the pinned IP was used.
      const res = await defaultSafeFetcher({
        url: `http://shop.invalid:${server.port}/`, hostname: "shop.invalid", resolvedIp: "127.0.0.1", method: "GET", headers: {}, redirect: "manual",
      });
      expect(await res.text()).toBe(`shop.invalid:${server.port}`);
    } finally {
      server.stop(true);
    }
  });

  test("normalizes and keeps public URLs", () => {
    expect(validateAndNormalizeStoreUrl("Shop.Example.com.:443/a?b=1#c").url).toBe("https://shop.example.com/a?b=1");
  });
});

// ---- Live audit --------------------------------------------------------------------

describe("live audit", () => {
  test("is polite, read only and runs every rule in all four packs", async () => {
    const h = harness(healthyRoutes());
    const report = await auditUrl(ORIGIN, h.options);
    expect(report.status).toBe("complete");
    expect(report.findings.map((f) => f.id).sort()).toEqual(RULES.map((r) => r.id).sort());
    expect(h.calls.length).toBeLessThanOrEqual(15);
    expect(report.requests.length).toBe(h.calls.length);
    expect(h.sleeps.length).toBe(h.calls.length - 1);
    expect(h.sleeps.every((ms) => ms >= 2000)).toBe(true);
    expect(h.calls.every((c) => c.method === "GET" && c.ua!.startsWith("BaskonBot/") && c.ip === PUBLIC_IP)).toBe(true);
    expect(h.paths().some((p) => /cart|checkout|account|order|payment/.test(p))).toBe(false);
    expect(h.paths()[0]).toBe("/robots.txt");
    const failing = report.findings.filter((f) => f.status !== "pass").map((f) => `${f.id}:${f.status}`);
    // No feed was supplied, so feed agreement cannot be judged on a live run.
    expect(failing).toEqual(["commerce.feed_consistency:unknown"]);
    expect("score" in report).toBe(false);
  });

  test("stops at once on a WAF 403 and never retries", async () => {
    const routes = healthyRoutes();
    routes["/"] = { status: 403, body: "Access denied" };
    const h = harness(routes);
    const report = await auditUrl(ORIGIN, h.options);
    expect(h.paths()).toEqual(["/robots.txt", "/"]);
    expect(report.status).toBe("blocked");
    for (const id of ["seo.http_reachability", "seo.title_meta", "commerce.product_jsonld"]) expect(byId(report, id).status).toBe("blocked");
    expect(byId(report, "geo.llms_txt").status).toBe("unknown");
    expect(byId(report, "agentic.ucp_profile").status).toBe("unknown");
    expect(report.findings.some((f) => f.status === "gap")).toBe(false);
  });

  test.each([
    ["429", { status: 429 }],
    ["cf-mitigated", { status: 200, headers: { "cf-mitigated": "challenge" } }],
    ["5xx", { status: 503 }],
  ] as Array<[string, Route]>)("requests nothing after robots.txt answers %s", async (_name, route) => {
    const h = harness({ ...healthyRoutes(), "/robots.txt": route });
    const report = await auditUrl(ORIGIN, h.options);
    expect(h.paths()).toEqual(["/robots.txt"]);
    expect(["blocked", "unreachable"]).toContain(report.status);
    expect(byId(report, "seo.http_reachability").status).toBe(report.status === "blocked" ? "blocked" : "unreachable");
  });

  test("stops mid-crawl when a later request is rate limited", async () => {
    const h = harness({ ...healthyRoutes(), "/sitemap.xml": { status: 429 } });
    const report = await auditUrl(ORIGIN, h.options);
    expect(h.paths()).toEqual(["/robots.txt", "/", "/sitemap.xml"]);
    expect(report.status).toBe("partial");
    expect(byId(report, "seo.sitemap_products").status).toBe("blocked");
    expect(byId(report, "geo.llms_txt").status).toBe("unknown");
  });

  test("respects a robots.txt that disallows the checker", async () => {
    const h = harness({ ...healthyRoutes(), "/robots.txt": { body: "User-agent: BaskonBot\nDisallow: /\n" } });
    const report = await auditUrl(ORIGIN, h.options);
    expect(h.paths()).toEqual(["/robots.txt"]);
    expect(report.status).toBe("blocked");
    expect(byId(report, "seo.http_reachability").evidence.observed).toContain("robots.txt disallows");
  });

  test("does not wait out an extreme Crawl-delay by ignoring it", async () => {
    const h = harness({ ...healthyRoutes(), "/robots.txt": { body: "User-agent: *\nCrawl-delay: 600\n" } });
    const report = await auditUrl(ORIGIN, h.options);
    expect(h.paths()).toEqual(["/robots.txt"]);
    expect(report.notes.join(" ")).toContain("Crawl-delay");
  });

  test("honors a moderate Crawl-delay", async () => {
    const routes = healthyRoutes();
    routes["/robots.txt"] = { body: "User-agent: *\nCrawl-delay: 5\n" };
    const h = harness(routes);
    await auditUrl(ORIGIN, h.options);
    expect(h.sleeps.every((ms) => ms >= 5000)).toBe(true);
  });

  test("caps the request budget and cannot be made less polite", async () => {
    const small = harness(healthyRoutes());
    const report = await auditUrl(ORIGIN, { ...small.options, maxRequests: 3, minSpacingMs: 0 });
    expect(small.calls.length).toBe(3);
    expect(small.sleeps).toEqual([2000, 2000]);
    expect(report.status).toBe("partial");

    const big = harness(healthyRoutes());
    await auditUrl(ORIGIN, { ...big.options, maxRequests: 500 });
    expect(big.calls.length).toBeLessThanOrEqual(15);
  });

  test("never requests shopper or state-changing URLs", async () => {
    for (const u of ["/cart", "/en/cart/add", "/cart.js", "/checkouts/abc", "/%63heckout", "/my-account", "/orders/1", "/?add-to-cart=5"]) {
      expect([u, isForbiddenUrl(ORIGIN + u)]).toEqual([u, true]);
    }
    expect(isForbiddenUrl(`${ORIGIN}/products/cart`)).toBe(false);
    const h = harness({ "/": { status: 302, headers: { location: "/cart" } } });
    await auditUrl(ORIGIN, h.options);
    expect(h.paths()).not.toContain("/cart");
    await expect(auditUrl(`${ORIGIN}/checkout`, h.options)).rejects.toBeInstanceOf(UnsafeUrlError);
  });

  test("says when the requested product path does not exist", async () => {
    const h = harness({ "/": { body: page({ path: "/", ld: null }).replace("Price $24.00", ""), headers: { "content-type": "text/html" } } });
    const report = await auditUrl(ORIGIN, { ...h.options, path: "/products/gone" });
    expect(byId(report, "commerce.product_jsonld")).toMatchObject({ status: "unknown", evidence: { httpStatus: 404 } });
    expect(report.notes.join(" ")).toContain("/products/gone answered HTTP 404");
  });

  test("links the page address when JSON-LD has a relative url", () => {
    const report = auditHtml(page({ ld: { ...PRODUCT_LD, url: "/products/cedar-mug" } }), { origin: ORIGIN, path: "/products/cedar-mug" });
    expect(report.patches.llmsTxt).toContain(`- [Cedar Mug](${ORIGIN}/products/cedar-mug): 24.00 USD`);
  });

  test("fetches only what the selected packs need", async () => {
    const h = harness(healthyRoutes());
    const report = await auditUrl(ORIGIN, { ...h.options, packs: ["seo"] });
    expect(h.paths()).not.toContain("/llms.txt");
    expect(h.paths()).not.toContain("/.well-known/mcp");
    expect(report.findings.every((f) => f.pack === "seo")).toBe(true);
  });
});

// ---- Offline HTML and packs ----------------------------------------------------------

describe("offline HTML audit", () => {
  test("passes page checks and reports unfetched files as unknown", () => {
    const report = auditHtml(page(), { origin: ORIGIN, checkedAt: AT });
    for (const id of ["seo.title_meta", "seo.canonical_hreflang", "seo.heading_h1", "geo.entity_schema", "commerce.offer_fields", "commerce.price_alignment"]) {
      expect([id, byId(report, id).status]).toEqual([id, "pass"]);
    }
    for (const id of ["geo.robots_ai_bots", "seo.sitemap_products", "agentic.ucp_profile", "commerce.feed_consistency"]) {
      expect([id, byId(report, id).status]).toEqual([id, "unknown"]);
    }
    expect(byId(report, "seo.http_reachability").status).toBe("not_applicable");
  });

  test("finds gaps: empty SPA shell, noindex, missing product data", () => {
    const report = auditHtml('<html><head><meta name="robots" content="noindex,follow"></head><body><div id="root"></div><script src="/a.js"></script></body></html>', {
      origin: ORIGIN, path: "/products/x",
    });
    for (const id of ["seo.title_meta", "seo.meta_robots", "seo.ssr_raw_html", "commerce.product_jsonld", "geo.answer_extractability"]) {
      expect([id, byId(report, id).status]).toEqual([id, "gap"]);
    }
    expect(byId(report, "commerce.offer_fields").status).toBe("unknown");
  });

  test("flags a visible price that disagrees with JSON-LD and checks a supplied feed", () => {
    const ld = { ...PRODUCT_LD, offers: { ...PRODUCT_LD.offers, price: "19.00" } };
    const feed = "id,title,price,availability,link\nMUG-1,Cedar Mug,24.00 USD,out_of_stock,https://shop.example.com/products/cedar-mug";
    const report = auditHtml(page({ ld }), { origin: ORIGIN, feed });
    expect(byId(report, "commerce.price_alignment").status).toBe("gap");
    const consistency = byId(report, "commerce.feed_consistency");
    expect(consistency.status).toBe("gap");
    expect(consistency.evidence.samples!.join(" ")).toContain("price 19.00 vs 24.00");
    expect(consistency.evidence.samples!.join(" ")).toContain("availability");
  });

  test("ignores shipping thresholds, discounts, and multi-pack promo copy during price alignment", () => {
    const shoplineLd = {
      ...PRODUCT_LD,
      offers: { ...PRODUCT_LD.offers, price: "249.00", priceCurrency: "HKD" },
    };
    // Only promo/threshold text rendered in raw HTML (main price JS-rendered): must be unknown, not a false gap.
    const promoOnlyHtml = page({ ld: shoplineLd }).replace("Price $24.00", "優惠 12盒/$199 滿$250免運費 現折$30 滿$1000折$100");
    expect(byId(auditHtml(promoOnlyHtml, { origin: ORIGIN }), "commerce.price_alignment").status).toBe("unknown");

    // English "Free shipping on orders $50+", "$50 USD", and explicit coupon instructions alone must be unknown, not a false mismatch.
    for (const copy of ["Free shipping on orders $50+", "Free shipping on orders of $50 USD", "Save $5 USD · $10 USD off", "$10 coupon applied", "Use $10 coupon at checkout", "Get $10 coupon available today"]) {
      const thresholdOnly = page().replace("Price $24.00", copy);
      expect(byId(auditHtml(thresholdOnly, { origin: ORIGIN }), "commerce.price_alignment").status).toBe("unknown");
    }

    // Real product price alongside promo/threshold text: must align cleanly.
    const promoWithRealPrice = page({ ld: shoplineLd }).replace("Price $24.00", "8折 HK$249 免運費 · 12盒/$199 · 滿$250免運費");
    expect(byId(auditHtml(promoWithRealPrice, { origin: ORIGIN }), "commerce.price_alignment").status).toBe("pass");

    // English shipping threshold and discount copy alongside real product price.
    const enPromoHtml = page().replace("Price $24.00", "Price $24.00 - Instant $10 discount available at checkout · Free shipping over $50 · Free shipping on orders of $50 USD · $50+ free shipping · Claim $10 coupon · $10 coupon applied · Save $5 · $10 off first order");
    expect(byId(auditHtml(enPromoHtml, { origin: ORIGIN }), "commerce.price_alignment").status).toBe("pass");

    // Legitimate product prices next to adjacent shipping, coupon, or variant-color labels must NOT be discarded.
    for (const copy of ["Price $24 Free shipping", "Price $24 + Free shipping", "Price $24 USD + Free shipping", "Price $24 Coupon available", "Price $24 plus $10 coupon", "Price $24 -plus $10 coupon", "Cedar Mug $24 Off White", "Cedar Mug $24 Coupon code: SAVE10", "Cedar Mug Plus $24 Coupon available"]) {
      const adj = page().replace("Price $24.00", copy);
      expect(byId(auditHtml(adj, { origin: ORIGIN }), "commerce.price_alignment").status).toBe("pass");
    }
    for (const copy of ["Price $29 Coupon available. Was $24", "Price $29 Off White. Was $24", "Cedar Mug $29 Off White. Was $24", "Cedar Mug $29 Coupon code: SAVE10. Was $24"]) {
      const multi = page().replace("Price $24.00", copy);
      expect(byId(auditHtml(multi, { origin: ORIGIN }), "commerce.price_alignment").status).toBe("unknown");
    }
    for (const copy of ["Price $29 Coupon available", "Cedar Mug $29 Coupon code: SAVE10", "Cedar Mug $29 - Use $24 coupon at checkout", "Cedar Mug $29 - Instant $24 discount available today", "Cedar Mug $29 plus $24 discount", "Cedar Mug $29 -PLUS $24 discount"]) {
      const mismatch = page().replace("Price $24.00", copy);
      expect(byId(auditHtml(mismatch, { origin: ORIGIN }), "commerce.price_alignment").status).toBe("gap");
    }

    // Truncated scan (real price past the 400-match scan cap) must yield unknown, never a false mismatch.
    const truncatedHtml = page().replace("Price $24.00", `$29 ${"Save $5 ".repeat(399)} $24`);
    expect(byId(auditHtml(truncatedHtml, { origin: ORIGIN }), "commerce.price_alignment").status).toBe("unknown");
  });

  test("preserves origin, query variant identity, and SKU mismatch when matching feed rows", () => {
    const blueLd = {
      ...PRODUCT_LD,
      sku: "BLUE",
      url: `${ORIGIN}/products/shirt?variant=blue`,
      offers: { ...PRODUCT_LD.offers, price: "20.00" },
    };
    const redFeed = `id,title,price,availability,link\nRED,Shirt Red,10.00 USD,in_stock,${ORIGIN}/products/shirt?variant=red`;
    const variantReport = auditHtml(page({ path: "/products/shirt?variant=blue", ld: blueLd }), {
      origin: ORIGIN,
      path: "/products/shirt?variant=blue",
      feed: redFeed,
    });
    expect(byId(variantReport, "commerce.feed_consistency").status).toBe("unknown");

    // Different origin must never match on pathname alone
    const otherOriginFeed = "id,title,price,availability,link\n,Cedar Mug,99.00 USD,in_stock,https://other.example/products/cedar-mug";
    const noSkuLd = { ...PRODUCT_LD, sku: undefined };
    const crossOrigin = auditHtml(page({ ld: noSkuLd }), { origin: ORIGIN, path: "/products/cedar-mug", feed: otherOriginFeed });
    expect(byId(crossOrigin, "commerce.feed_consistency").status).toBe("unknown");

    // Exact same origin + path + query (even reordered) with no conflicting SKU still matches
    const sameVariantFeed = `id,title,price,availability,link\n,Shirt Blue,20.00 USD,in_stock,${ORIGIN}/products/shirt?size=m&variant=blue`;
    const sameVariant = auditHtml(page({ path: "/products/shirt?variant=blue&size=m", ld: { ...blueLd, sku: undefined, url: `${ORIGIN}/products/shirt?variant=blue&size=m` } }), {
      origin: ORIGIN,
      path: "/products/shirt?variant=blue&size=m",
      feed: sameVariantFeed,
    });
    expect(byId(sameVariant, "commerce.feed_consistency").status).toBe("pass");
  });

  test("does not call a non-product page a product gap", () => {
    const report = auditHtml(page({ path: "/about", ld: null }).replace("Price $24.00", "About us"), { origin: ORIGIN });
    expect(byId(report, "commerce.product_jsonld").status).toBe("not_applicable");
  });

  test("assigns platform-owned fixes to the platform", () => {
    const html = page({ ld: null, head: '<script src="https://cdn.91app.com/x.js"></script>' });
    const report = auditHtml(html, { origin: ORIGIN });
    expect(report.platform).toBe("91APP");
    expect(byId(report, "commerce.product_jsonld")).toMatchObject({ status: "gap", owner: "shared" });
  });

  test("reads noindex from meta and bot-prefixed directives only", () => {
    const status = (content: string) => byId(auditHtml(page({ head: `<meta name="robots" content="${content}">` })), "seo.meta_robots").status;
    expect(status("max-image-preview:none, max-snippet:-1")).toBe("pass");
    expect(status("index, nofollow")).toBe("pass");
    expect(status("none")).toBe("gap");
    expect(status("googlebot: noindex")).toBe("gap");
  });

  test("rejects bad options", () => {
    expect(() => auditHtml("", { packs: ["nope" as never] })).toThrow("unknown rule pack");
    expect(() => auditHtml("", { path: "//evil.example" })).toThrow("path must start");
  });
});

describe("patches", () => {
  const code = (jsonld: string) => {
    const printed = jsonld.replace("{{ shop.currency | json }}", '"HKD"');
    return JSON.parse(printed.slice(printed.lastIndexOf('ld+json">') + 9, printed.lastIndexOf("</script>")));
  };

  test("never invent merchant terms", () => {
    const patches = buildPatches({ origin: null, platform: "Custom" });
    const { hasShippingService, hasMerchantReturnPolicy, ...store } = code(patches.jsonld);
    expect(store).toEqual({ "@context": "https://schema.org", "@type": "OnlineStore" });
    const { shippingRate, shippingDestination } = hasShippingService.shippingConditions;
    for (const blank of [shippingRate.value, shippingRate.currency, shippingDestination.addressCountry, ...Object.values(hasMerchantReturnPolicy).slice(1)]) {
      expect(blank).toMatch(/^<[^<>]+>$/);
    }
    expect(patches.llmsTxt).toContain("<rates, regions and delivery times");
  });

  test("hold no product's own data, on any platform, so one paste is right for every product", () => {
    for (const { id } of PLATFORMS) {
      for (const productData of ["complete", "incomplete", undefined] as const) {
        const products = auditedProduct(page());
        const { jsonld, where } = buildPatches({ origin: ORIGIN, platform: id, products, productData });
        for (const value of ["Cedar Mug", "MUG-1", "4006381333931", "24.00", "InStock", '"Product"', '"Offer"']) expect([id, jsonld.includes(value)]).toEqual([id, false]);
        expect(jsonld.includes("{{ product | structured_data }}")).toBe(id === "Shopify" && productData === "incomplete");
        const { jsonld: store, productData: product } = getPlatform(id).editLocations;
        const [place, ...onlySome] = (id === "Shopify" && productData === "incomplete" ? product : store).split("\n");
        const said = where.jsonld.split("\n");
        // The line that says to save or send it names the blanks. Whoever builds a site of their own has nothing to save.
        const [before] = place!.split(/,? and (?:save|publish|apply)\./);
        expect(said[0]).toStartWith(before!);
        if (id !== "Custom") expect(said[0]).toMatch(/fill in each <\.\.\.> as explained below(, and (save|publish|apply)\.|\. Then ask|, then send)/i);
        expect(said[1]).toContain("the < and > too");
        // Both addresses left in would say that the shop takes returns and that it doesn't.
        expect(said[1]).toMatch(/keep only the first web address .* keep only the second/);
        expect(said).toEqual(expect.arrayContaining(onlySome));
        expect(product.split(/ and save\.|\n/).every((part) => where.jsonld.includes(part))).toBe(productData === "incomplete");
      }
    }
  });

  test("name the store's own currency next to the cost: printed by Shopify, read from the page elsewhere", () => {
    const rate = (platform: "Shopify" | "Wix", priceCurrency: string | null) => {
      const products = [{ ...auditedProduct(page())[0]!, priceCurrency }];
      return code(buildPatches({ origin: ORIGIN, platform, products }).jsonld).hasShippingService.shippingConditions.shippingRate;
    };
    expect(buildPatches({ origin: ORIGIN, platform: "Shopify", products: auditedProduct(page()) }).jsonld).toContain('"currency": {{ shop.currency | json }}');
    expect(rate("Wix", "eur")).toMatchObject({ currency: "EUR", value: expect.stringContaining("in EUR") });
    for (const [written, iso] of [["RMB", "CNY"], ["NTD", "TWD"], ["YEN", "JPY"]] as const) {
      expect(rate("Wix", written)).toMatchObject({ currency: iso, value: expect.stringContaining(`in ${iso}`) });
      const products = [{ ...auditedProduct(page())[0]!, priceCurrency: written, url: `${ORIGIN}/products/mug` }];
      expect(buildPatches({ origin: ORIGIN, platform: "Wix", products }).llmsTxt).toContain(`: 24.00 ${iso}\n`);
    }
    // The one value Shopify fills in is swapped in after the store's own text was made safe, so a name can't take its place.
    const named = buildPatches({ origin: ORIGIN, platform: "Shopify", storeName: '"currency": "SHOP_CURRENCY" {{ 7 }}', products: auditedProduct(page()), productData: "incomplete" }).jsonld;
    expect(named).toStartWith('<script type="application/ld+json">\n  {{ product | structured_data }}\n</script>');
    expect(code(named)).toMatchObject({ name: '"currency": "SHOP_CURRENCY" {{ 7 }}', hasShippingService: { shippingConditions: { shippingRate: { currency: "HKD" } } } });
    for (const unknown of [null, "{{ 7 }}"]) {
      expect(rate("Wix", unknown).currency).toMatch(/^<currency code/);
      // Another product on the store may still say it.
      const products = [unknown, "HKD"].map((priceCurrency) => ({ ...auditedProduct(page())[0]!, priceCurrency }));
      expect(buildPatches({ origin: ORIGIN, platform: "Wix", products }).jsonld).toContain('"currency": "HKD"');
    }
  });

  test("on Shopify, robots.txt is a template that keeps the shop's own rules", () => {
    const { robotsTxt } = buildPatches({ origin: ORIGIN, platform: "Shopify", blockedBots: ["OAI-SearchBot"], sitemapUrls: [`${ORIGIN}/{{ 7 }}.xml`] });
    expect(robotsTxt).toStartWith("{% for group in robots.default_groups %}");
    expect(robotsTxt).toContain("User-agent: OAI-SearchBot");
    expect(robotsTxt).not.toContain("{{ 7");
    expect(buildPatches({ origin: ORIGIN, platform: "WooCommerce", sitemapUrls: [`${ORIGIN}/s.xml`] }).robotsTxt).toContain(`Sitemap: ${ORIGIN}/s.xml`);
  });

  test("escape values that would break out of the script block or start a template tag", () => {
    const name = `</script><script>alert(1)</script><!-- {{ 7 | times: 7 }}{% raw %}{# x #} <?php echo 1 ?> <% evil %>`;
    for (const { id } of PLATFORMS) {
      const { jsonld } = buildPatches({ origin: ORIGIN, platform: id, storeName: name });
      expect(jsonld.match(/<\/script/g)).toHaveLength(1);
      expect(jsonld.replace("{{ shop.currency | json }}", "")).not.toMatch(/\{[{%#]|<[?%]|<!--/);
      expect(code(jsonld).name).toBe(name);
    }
    // The same name, read from a page.
    const html = `<meta property="og:site_name" content="${name.replace(/</g, "&lt;").replace(/>/g, "&gt;")}">`;
    expect(code(auditHtml(html, { origin: ORIGIN, path: "/products/x" }).patches.jsonld).name).toBe(name);
  });

  test("keep a name or a price from adding a link of its own to llms.txt", () => {
    const link = "Mug](https://evil.example) [here <b>";
    const products = [{ ...auditedProduct(page())[0]!, name: `Mug (blue) ${link}`, price: link, priceCurrency: link, pageUrl: `${ORIGIN}/products/mug` }];
    const { llmsTxt } = buildPatches({ origin: ORIGIN, platform: "Custom", storeName: link, storeDescription: link, products, sitemapUrls: [`${ORIGIN}/s.xml`] });
    expect(llmsTxt).toStartWith("# Mug(https://evil.example) here b\n> Mug(https://evil.example) here b\n");
    expect(llmsTxt).toContain("- [Mug (blue) Mug(https://evil.example) here b](");
    // The product and the sitemap.
    expect(llmsTxt.match(/\]\(/g)).toHaveLength(2);
  });

  test("start no tag in llms.txt, which is a Liquid template on Shopify and a page of raw HTML on BigCommerce", () => {
    const tag = "{{ 7 }}{% raw %}<img src=x onerror=alert(1)><script>";
    const products = [{ ...auditedProduct(page())[0]!, name: `Mug ${tag}`, price: tag, priceCurrency: tag, url: `${ORIGIN}/products/${tag}` }];
    for (const platform of ["Shopify", "BigCommerce"] as const) {
      const { llmsTxt } = buildPatches({ origin: ORIGIN, platform, storeName: tag, storeDescription: tag, products, sitemapUrls: [`${ORIGIN}/${tag}.xml`] });
      expect(llmsTxt).toContain("## Products");
      expect(llmsTxt).not.toMatch(/[{}]/);
      // Every < that is left opens one of the draft's own blanks.
      expect(llmsTxt.match(/<\w*/g)).toEqual(["<rates", "<return", "<link", "<support"]);
    }
  });

  test("name who writes llms.txt already, and the one place for text of your own", () => {
    const place = (id: Parameters<typeof getPlatform>[0]) => getPlatform(id).editLocations.llmsTxt;
    for (const id of ["Shopify", "Wix", "SHOPLINE"] as const) expect(place(id)).toMatch(/writes (\/)?llms\.txt for/);
    // The platform's own file already has a title, so only the draft's lists go below it.
    for (const id of ["Wix", "SHOPLINE"] as const) expect(place(id)).toContain("from the first ## line on, below what is already there");
    expect(place("Shopify")).toContain("Themes > ... > Edit code, right-click the Templates folder, choose New File and name it llms.txt.liquid");
    expect(place("Wix")).toMatch(/Edit file > Continue\. Paste this.* and choose Save Changes\./);
    // A new robots.txt.liquid takes the place of Shopify's own rules, so it needs the whole text. A file that is there has them already.
    expect(getPlatform("Shopify").editLocations.robotsTxt).toMatch(/isn't there yet.* paste this in place of anything already in it, and save\..* is already there, add only the lines from the first # on/);
    expect(place("Squarespace")).toContain("SEO Settings > LLMS.txt");
    expect(place("BigCommerce")).toContain("enter /llms.txt as the Page URL");
    for (const { id, ownership } of PLATFORMS) {
      expect(place(id)).not.toMatch(/WebDAV|\/content\/|Content > Files|cannot host/);
      // Where the merchant can add or edit it, it isn't the platform's alone.
      expect([id, ownership.root_files === "platform"]).toEqual([id, id === "91APP"]);
    }
  });

  test("a store isn't named after the brands in its feed, however many there are", () => {
    const feed = (...brands: string[]) => auditFeed(`id,title,price,brand\n${brands.map((b, i) => `${i},Mug,5 USD,${b}`).join("\n")}`).patches.jsonld;
    for (const brands of [["Northwind", "Northwind"], ["Northwind", "Contoso"]]) expect(code(feed(...brands))).not.toHaveProperty("name");
  });
});

/** The product a page describes, as the report hands it to the patches. */
const auditedProduct = (html: string) => {
  const blocks = parseHtml(html);
  return [readProduct(blocks.jsonLd, extractVisiblePrices(blocks.visibleText))!];
};

describe("shipping and returns", () => {
  const { shippingDetails, hasMerchantReturnPolicy, ...bare } = PRODUCT_LD.offers;
  const product = { ...PRODUCT_LD, offers: bare };
  const block = (...data: unknown[]) => data.map((d) => `<script type="application/ld+json">${JSON.stringify(d)}</script>`).join("");
  const verdicts = (html: string) => {
    const report = auditHtml(html, { origin: ORIGIN });
    return [byId(report, "commerce.shipping_details").status, byId(report, "commerce.return_policy").status];
  };
  const fill = (code: string) =>
    code
      .replace("{{ shop.currency | json }}", '"USD"')
      .replace(/<shipping cost[^<>]*>/, "5.00")
      .replace(/<currency code[^<>]*>/, "USD")
      .replace(/<two-letter[^<>]*>/g, "US")
      .replace(/<return days[^<>]*>/, "30")
      .replace(/<https:[^<>]*>/, "https://schema.org/MerchantReturnFiniteReturnWindow");

  test("paste the fix, audit again, and both gaps are closed on every platform", () => {
    expect(verdicts(page({ ld: product }))).toEqual(["gap", "gap"]);
    for (const { id } of PLATFORMS) {
      const { jsonld } = buildPatches({ origin: ORIGIN, platform: id, storeName: "Northwind", productData: "complete" });
      expect([id, ...verdicts(page({ ld: product, body: fill(jsonld) }))]).toEqual([id, "pass", "pass"]);
    }
  });

  test("the fix asks only for the terms the page doesn't state yet, so the two can't contradict each other", () => {
    const shipping = { "@type": "OnlineStore", hasShippingService: { shippingConditions: { shippingRate: { value: 5, currency: "USD" } } } };
    const returns = { "@type": "OnlineStore", hasMerchantReturnPolicy };
    const asked = (jsonld: string) => ["hasShippingService", "hasMerchantReturnPolicy"].filter((term) => jsonld.includes(term));
    for (const [platform, head] of [["Custom", ""], ["Shopify", '<script src="https://cdn.shopify.com/s/files/theme.js"></script>']] as const) {
      const patches = (ld: unknown, ...stated: unknown[]) => auditHtml(page({ ld, head, body: block(...stated) }), { origin: ORIGIN }).patches;
      for (const [stated, missing, advice, silent] of [
        [returns, "hasShippingService", /several countries/, /return rule/],
        [shipping, "hasMerchantReturnPolicy", /return rule/, /several countries/],
      ] as const) {
        const { jsonld, where } = patches(product, stated);
        expect([where.platform, ...asked(jsonld)]).toEqual([platform, missing]);
        expect(where.jsonld).toMatch(advice);
        expect(where.jsonld).not.toMatch(silent);
        expect(verdicts(page({ ld: product, head, body: block(stated) + fill(jsonld) }))).toEqual(["pass", "pass"]);
      }
      const both = patches(product, shipping, returns);
      expect(both.jsonld).toBe("<!-- Nothing to paste: your store already states its shipping and returns. -->");
      expect(both.where.jsonld).toBe("Nothing to paste: your store already states its shipping and returns.");
      // Missing product data is still explained. Only Shopify has code for it.
      const noProduct = patches(null, shipping, returns);
      expect(noProduct.where.jsonld).toContain(getPlatform(platform).editLocations.productData);
      expect([noProduct.jsonld.includes("{{ product | structured_data }}"), asked(noProduct.jsonld)]).toEqual([platform === "Shopify", []]);
    }
  });

  test("a shipping cost that is only in the feed still has to go on the pages", () => {
    const { findings, patches } = auditFeed("id,title,price,availability,shipping\nMUG-1,Cedar Mug,24.00 USD,in_stock,US:Standard:5.00 USD");
    expect(findings.find((f) => f.id === "commerce.shipping_details")?.status).not.toBe("gap");
    expect(patches.jsonld).toContain("hasShippingService");
  });

  test("a blank that was never filled in doesn't count, and the report says so", () => {
    const pasted = buildPatches({ origin: ORIGIN, platform: "Wix" }).jsonld;
    const report = auditHtml(page({ ld: product, body: pasted }), { origin: ORIGIN });
    for (const id of ["commerce.shipping_details", "commerce.return_policy"]) {
      expect(byId(report, id)).toMatchObject({ status: "gap", evidence: { observed: expect.stringMatching(/blank to fill in.*take that code out before you paste again/) } });
    }
    // The old patch, pasted as it was, used to pass.
    const old = { ...PRODUCT_LD, sku: "<your SKU>", offers: { ...bare, price: "<price, digits only, as shown to shoppers>", shippingDetails: { shippingRate: { value: "<shipping cost>", currency: "USD" } } } };
    const stale = auditHtml(page({ ld: old }), { origin: ORIGIN });
    expect([byId(stale, "commerce.offer_fields").status, byId(stale, "commerce.shipping_details").status]).toEqual(["gap", "gap"]);
  });

  test("an empty term says nothing; free shipping and a link to the policy are answers", () => {
    for (const empty of [{}, [], { "@type": "MerchantReturnPolicy" }, { "@id": "#elsewhere" }, { shippingRate: { currency: "USD" } }, { doesNotShip: "false" }]) {
      expect(verdicts(page({ ld: { ...PRODUCT_LD, offers: { ...bare, shippingDetails: empty, hasMerchantReturnPolicy: empty } } }))).toEqual(["gap", "gap"]);
    }
    const terms = { shippingDetails: { shippingRate: { value: 0, currency: "USD" } }, hasMerchantReturnPolicy: { merchantReturnLink: `${ORIGIN}/returns` } };
    expect(verdicts(page({ ld: { ...PRODUCT_LD, offers: { ...bare, ...terms } } }))).toEqual(["pass", "pass"]);
  });

  test("stated once on the homepage, they count for the product pages too", async () => {
    const store = { "@type": "OnlineStore", hasShippingService: { shippingConditions: { shippingRate: { value: 5, currency: "USD" } } }, hasMerchantReturnPolicy };
    const routes = healthyRoutes();
    routes["/products/cedar-mug"] = { ...routes["/products/cedar-mug"], body: page({ ld: product }) };
    const statuses = async (home: string) => {
      const report = await auditUrl(ORIGIN, harness({ ...routes, "/": { ...routes["/"], body: home } }).options);
      return ["commerce.shipping_details", "commerce.return_policy"].map((id) => byId(report, id));
    };
    const home = routes["/"]!.body!;
    expect((await statuses(home)).map((f) => f.status)).toEqual(["gap", "gap"]);
    for (const f of await statuses(home + block(store))) expect(f).toMatchObject({ status: "pass", evidence: { observed: expect.stringContaining("whole store on /") } });
  });

  test("a product page that says nothing counts as one that doesn't state them", async () => {
    const routes = healthyRoutes();
    const withBowl = async (ld: unknown) => {
      const bowl = { ...routes["/products/oak-bowl"], body: page({ path: "/products/oak-bowl", ld }) };
      const report = await auditUrl(ORIGIN, harness({ ...routes, "/products/oak-bowl": bowl }).options);
      return { finding: byId(report, "commerce.return_policy"), asked: report.patches.jsonld.includes("hasMerchantReturnPolicy") };
    };
    expect(await withBowl(PRODUCT_LD)).toMatchObject({ finding: { status: "pass" }, asked: false });
    expect(await withBowl(null)).toMatchObject({ finding: { status: "gap", evidence: { observed: expect.stringContaining("1 of 2 product page(s)") } }, asked: true });
  });

  test("without product data there is nothing to judge, unless the page states them for the store", () => {
    expect(verdicts(page({ ld: null }))).toEqual(["unknown", "unknown"]);
    expect(verdicts(page({ ld: null, body: block({ "@type": "OnlineStore", hasMerchantReturnPolicy }) }))).toEqual(["unknown", "pass"]);
  });
});

describe("products sold in variants, and prices kept in a list", () => {
  const offer = (price: string, more: object = {}) => ({ "@type": "Offer", price, priceCurrency: "USD", availability: "https://schema.org/InStock", ...more });
  const read = (ld: unknown, visible: string) => auditHtml(page({ ld }).replace("Price $24.00", visible), { origin: ORIGIN });
  const statuses = (report: AuditReport) => ["commerce.offer_fields", "commerce.price_alignment"].map((id) => byId(report, id).status);

  test("the variant on the page is the one that is read", () => {
    const group = { "@type": "ProductGroup", name: "Mug", hasVariant: [{ "@type": "Product", sku: "S", offers: offer("10.00") }, { "@type": "Product", sku: "L", offers: offer("12.50") }] };
    expect(statuses(read(group, "$12.50"))).toEqual(["pass", "pass"]);
    expect(statuses(read(group, "$99"))).toEqual(["pass", "gap"]);
    const range = { "@type": "Product", name: "Mug", offers: { "@type": "AggregateOffer", lowPrice: "10.00", highPrice: "12.50", priceCurrency: "USD", offers: [offer("10.00"), offer("12.50")] } };
    expect(statuses(read(range, "From $10"))).toEqual(["pass", "pass"]);
    // Kept in blocks of their own, and pointed at.
    const graph = { "@graph": [{ "@type": "ProductGroup", name: "Mug", hasVariant: [{ "@id": "#s" }] }, { "@type": "Product", "@id": "#s", offers: { "@id": "#o" } }, { "@id": "#o", ...offer("10.00") }] };
    expect(statuses(read(graph, "$10"))).toEqual(["pass", "pass"]);
  });

  // Google documents this next to listing the variants on their product:
  // https://developers.google.com/search/docs/appearance/structured-data/product-variants
  test("variants that each point back at their product are read too, whichever comes first", () => {
    const mug = { "@type": "ProductGroup", "@id": "#mug", name: "Mug", brand: { name: "Northwind" } };
    const [small, large] = [["S", "10.00"], ["L", "12.50"]].map(([sku, price]) => ({ "@type": "Product", name: `Mug ${sku}`, sku, isVariantOf: { "@id": "#mug" }, offers: offer(price!) }));
    for (const nodes of [[mug, small, large], [small, large, mug]]) expect(statuses(read(nodes, "$12.50"))).toEqual(["pass", "pass"]);
    const alone = read({ ...small, isVariantOf: { ...mug, hasVariant: [{ url: "/products/mug-l" }] } }, "$10");
    expect([...statuses(alone), byId(alone, "commerce.identifiers").evidence.observed]).toEqual(["pass", "pass", expect.not.stringContaining("brand")]);
  });

  test("a price range is read from its lowest price, and no price inside it is called wrong", () => {
    const range = (offers?: object[]) => ({ "@type": "Product", name: "Mug", offers: { "@type": "AggregateOffer", lowPrice: "10.00", highPrice: "20.00", priceCurrency: "USD", availability: "https://schema.org/InStock", ...(offers && { offers }) } });
    for (const [text, status] of [["$10.00", "pass"], ["$10.00 – $20.00", "pass"], ["$15.00", "unknown"], ["$20.00", "unknown"], ["$9.00", "gap"], ["$25.00", "gap"]] as const) {
      expect([text, ...statuses(read(range(), text))]).toEqual([text, "pass", status]);
    }
    const report = read(range(), "$25.00");
    expect(byId(report, "commerce.price_alignment").evidence.observed).toContain("JSON-LD price 10.00 to 20.00; visible: $25.00");
    expect(report.patches.llmsTxt).toContain(": 10.00 to 20.00 USD");
    // Offers with a price of their own are read one by one, and only the others share the range.
    expect(statuses(read(range([offer("10.00"), offer("20.00")]), "$20.00"))).toEqual(["pass", "pass"]);
    expect(statuses(read(range([{ "@type": "Offer", url: "/products/mug?v=1" }]), "$15.00"))).toEqual(["pass", "unknown"]);
  });

  // WooCommerce 9.5 to 10.8 prints a simple product's price only in this list, next to the crossed-out one.
  test("a crossed-out or members' price is not taken for the price", () => {
    const spec = (price: string, more: object = {}) => ({ "@type": "UnitPriceSpecification", price, priceCurrency: "EUR", ...more });
    const [now, crossedOut] = [spec("48.00"), spec("64.00", { priceType: "https://schema.org/ListPrice" })];
    const members = spec("40.00", { validForMemberTier: { name: "Gold" } });
    const listed = (priceSpecification: object[]) =>
      statuses(read({ "@type": "Product", name: "Mug", offers: [{ "@type": "Offer", priceSpecification, availability: "https://schema.org/InStock" }] }, "48,00&nbsp;€"));
    for (const list of [[now], [now, crossedOut], [crossedOut, now], [members, now], [crossedOut, spec("48.00", { priceType: "https://schema.org/RegularPrice" })]]) {
      expect(listed(list)).toEqual(["pass", "pass"]);
    }
    // Without the price a shopper pays, the list holds no price.
    for (const list of [[crossedOut], [members], [members, crossedOut]]) expect(listed(list)[0]).toBe("gap");
  });

  test("a review app's thinner copy of the product doesn't hide the full one", () => {
    const full = `<script type="application/ld+json">${JSON.stringify(PRODUCT_LD)}</script>`;
    // The second one doesn't say which product it rates.
    for (const named of [{ name: " cedar mug " }, { "@id": "#reviews" }]) {
      const thin = { "@type": "Product", ...named, aggregateRating: { ratingValue: 4.8 } };
      expect(byId(auditHtml(page({ ld: thin }), { origin: ORIGIN }), "commerce.product_jsonld").status).toBe("gap");
      const both = auditHtml(page({ ld: thin, body: full }), { origin: ORIGIN });
      expect(["commerce.product_jsonld", "commerce.offer_fields"].map((id) => byId(both, id).status)).toEqual(["pass", "pass"]);
    }
  });
});

describe("prices, however they are written", () => {
  const verdict = (price: string, text: string) => comparePrice(price, extractVisiblePrices(parseHtml(`<p>${text}</p>`).visibleText));

  test("on the page", () => {
    const shown: Array<[string, string]> = [
      ["US$1,299.00", "1299.00"], ["NT$1,280", "1280"], ["$64", "64.00"], ["€19,99", "19.99"], ["€ 1.299", "1299"], ["€ 1.299,00", "1299.00"],
      ["R$ 149,90", "149.90"], ["1.299,00 EUR", "1299.00"], ["EUR 1 299,00", "1299.00"], ["19,99 €", "19.99"], ["19,99&nbsp;&euro;", "19.99"],
      ["1 299,00 €", "1299.00"], ["1&#8239;299 €", "1299"], ["1 299 EUR", "1299"], ["£0.99", "0.99"], ["$64 128 reviews", "64"],
      ["1 299.00 EUR", "1299.00"], ["1'299.00 EUR", "1299.00"], ["€1’299.00", "1299.00"],
    ];
    for (const [text, price] of shown) expect([text, verdict(price, text)]).toEqual([text, "aligned"]);
  });

  test("in the data", () => {
    for (const [price, text] of [["19,99", "€19,99"], ["1.299,00", "€ 1.299,00"], ["1,299.00", "$1,299.00"], ["1'299.00", "€1'299.00"], ["1\n299,00", "€ 1.299,00"]] as const) {
      expect([price, verdict(price, text)]).toEqual([price, "aligned"]);
    }
    // A program reads 1.299 in the data as one and a bit, so a shop that means 1299 has to know.
    for (const [price, text] of [["18.99", "€19,99"], ["1.299", "€ 1.299"], ["1.299", "€ 1.299 Gift wrap €5"], ["65", "US$64.00"], ["65", "Now $64 in stock"]] as const) expect([price, verdict(price, text)]).toEqual([price, "mismatch"]);
    // Digits that are part of another number, or a percentage, aren't that price.
    for (const [price, text] of [["299", "$1,299.00"], ["19", "$19.99"], ["25", "$20.00 with 25% off"], ["24", "$29 with a discount of $24"]] as const) expect([text, verdict(price, text)]).toEqual([text, "mismatch"]);
  });

  test("a price that can be read another way is never called wrong", () => {
    for (const [price, text] of [["19.99", "19,99 € 24,99 €"], ["19.99", "Kostenloser Versand ab 50 €"], ["1299", "€ 1 299"], ["299", "Größe 42 299 €"], ["299", "Größe 42 299.00 EUR"], ["129900", "$1,29,900"]] as const) {
      expect([text, verdict(price, text)]).toEqual([text, "unknown"]);
    }
    // Small raised cents.
    for (const text of ["$19<sup>99</sup>", "$19<sup>.99</sup>", "$19<span>.</span><span>99</span>", "19<sup>€99</sup>", "19€99", "19<sup>99</sup> USD"]) {
      expect([text, verdict("19.99", text)]).toEqual([text, "unknown"]);
    }
    // The right price in a way of writing we don't read, next to an amount we do. And a price on request is often 0 in the data.
    for (const [price, text] of [["199.00", "199 kr Gift wrap €5"], ["1299", "$1<span>,</span>299 Gift wrap $5"], ["49", "49,- € Gift card €10"], ["12.500", "KWD 12.500 Gift wrap $5"], ["12.345", "KWD 12.345 Gift wrap $5"], ["0", "$64.00"]] as const) {
      expect([text, verdict(price, text)]).toEqual([text, "unknown"]);
    }
    // "Discount" can end the words in front of the price.
    for (const [price, text] of [["19.99", "Was $24.99 Price after discount $19.99"], ["199", "原價 NT$249 折扣 NT$199"]] as const) expect([text, verdict(price, text)]).toEqual([text, "unknown"]);
    // A list of amounts without the text they were read from can't show that a price is missing from that text.
    expect(comparePrice("199.00", [...extractVisiblePrices("199 kr Gift wrap €5")])).toBe("unknown");
  });

  test("an amount that belongs to another product on the page isn't held against this one", () => {
    const shirt = (name: string, price: string) => ({ "@type": "Product", name, offers: { "@type": "Offer", price, priceCurrency: "USD", availability: "InStock" } });
    const status = (shown: string, ...data: object[]) => {
      const html = `<title>Shirt</title>${data.map((d) => `<script type="application/ld+json">${JSON.stringify(d)}</script>`).join("")}<p>${shown}</p>`;
      return byId(auditHtml(html, { origin: ORIGIN, path: "/products/shirt" }), "commerce.price_alignment").status;
    };
    expect(status("$64.00", shirt("Shirt, red", "19.99"), shirt("Shirt, blue", "64.00"))).toBe("unknown");
    // The colours can share one name, and either of them can come first.
    for (const [first, second] of [["19.99", "64.00"], ["64.00", "19.99"]] as const) {
      expect(["unknown", "pass"]).toContain(status("$64.00", shirt("Shirt", first), shirt("Shirt", second)));
      expect(status("$24.99", shirt("Shirt", first), shirt("Shirt", second))).toBe("gap");
    }
    expect(status("$24.99", shirt("Shirt, red", "19.99"), shirt("Shirt, blue", "64.00"))).toBe("gap");
  });

  test("in a feed", () => {
    const amounts = ["19,99 EUR", "1.299,00 EUR", "1 299,00 EUR", "1'299.00 CHF", "1’299.00 CHF", "1,299.00 USD", "380.00 HKD", "HKD 380", "1.299.000 VND"];
    expect(parseFeed(`id\tprice\n${amounts.map((a, i) => `${i}\t${a}`).join("\n")}`).rows.map((r) => r.priceAmount)).toEqual(["19.99", "1299", "1299", "1299", "1299", "1299.00", "380.00", "380", "1299000"]);
    const feed = "id,title,price,availability\nMUG-1,Cedar Mug,\"24,00 USD\",in_stock";
    expect(byId(auditHtml(page(), { origin: ORIGIN, feed }), "commerce.feed_consistency").status).toBe("pass");
  });
});

// ---- Single-file audits ----------------------------------------------------------------

describe("robots, llms and feed audits", () => {
  test("blocking a search agent is a gap; blocking only training crawlers is not", () => {
    const blocked = auditRobots("User-agent: OAI-SearchBot\nDisallow: /products/\n", { path: "/products/x" });
    expect(blocked.findings.map((f) => f.id)).toEqual(["geo.robots_ai_bots"]);
    expect(blocked.findings[0]!.status).toBe("gap");
    expect(blocked.patches.robotsTxt).toContain("User-agent: OAI-SearchBot\nAllow: /products/");
    const training = auditRobots("User-agent: GPTBot\nDisallow: /\n", { path: "/products/x" });
    expect(training.findings[0]!.status).toBe("pass");
    expect(training.findings[0]!.evidence.observed).toContain("your choice");
  });

  test("applies longest match, Allow on ties, wildcards and anchors", () => {
    const robots = parseRobots("User-agent: *\nDisallow: /a\nAllow: /a\nDisallow: /*.pdf$\n");
    expect(evaluateRobots(robots, "x", "/a").verdict).toBe("allowed");
    expect(evaluateRobots(robots, "x", "/docs/f.pdf").verdict).toBe("blocked");
    expect(evaluateRobots(robots, "x", "/docs/f.pdf?v=1").verdict).toBe("default");
  });

  test("decodes RFC 9309 unreserved percent escapes while preserving reserved escapes", () => {
    const robots = parseRobots("User-agent: BaskonBot\nDisallow: /private\nDisallow: /%7euser\nAllow: /private/\n");
    // %70 = 'p' (unreserved) must match Disallow: /private
    expect(evaluateRobots(robots, "BaskonBot", "/%70rivate").verdict).toBe("blocked");
    // %7e = '~' (unreserved) in pattern must match literal /~user
    expect(evaluateRobots(robots, "BaskonBot", "/~user/profile").verdict).toBe("blocked");
    // Normalized length: Allow /private/ (9) must beat Disallow /%70rivate (raw 10, normalized 8)
    const encodedRule = parseRobots("User-agent: BaskonBot\nDisallow: /%70rivate\nAllow: /private/\n");
    expect(evaluateRobots(encodedRule, "BaskonBot", "/private/ok").verdict).toBe("allowed");
    // Reserved %2f ('/') must NOT decode into '/'
    expect(evaluateRobots(robots, "BaskonBot", "/%2fprivate").verdict).toBe("default");
    // Reserved %2a ('*') in rule must NOT become a wildcard
    const literalStar = parseRobots("User-agent: *\nDisallow: /%2a\n");
    expect(evaluateRobots(literalStar, "x", "/anything").verdict).toBe("default");
    expect(evaluateRobots(literalStar, "x", "/%2A").verdict).toBe("blocked");
  });

  test("validates llms.txt structure", () => {
    expect(auditLlmsTxt(LLMS).findings).toMatchObject([{ id: "geo.llms_txt", status: "pass" }]);
    const bad = auditLlmsTxt("## A\n- [x](/relative)\n- [y](http://a.example/)\n- [z](/relative)\n").findings[0]!;
    expect(bad.status).toBe("gap");
    expect(bad.evidence.observed).toContain("missing H1");
    expect(bad.evidence.observed).toContain("3 link(s) are not absolute https");
    expect(bad.evidence.observed).toContain("duplicated");
    expect(auditLlmsTxt("<!doctype html><html></html>").findings[0]!.status).toBe("gap");
    expect(parseLlmsTxt("```\n# not a title\n```\n").title).toBeNull();
  });

  test("a file without a summary line passes: Shopify writes every store's that way, and only the title is required", () => {
    const { status, evidence } = auditLlmsTxt(LLMS.replace(/^>.*\n/m, "")).findings[0]!;
    expect([status, evidence.observed]).toEqual(["pass", expect.stringContaining("not mentioned (recommended): summary")]);
  });

  test("Markdown sent as a web page counts, the only way BigCommerce has, and a page of the shop doesn't", async () => {
    for (const [body, status] of [[LLMS, "pass"], [page({ path: "/llms.txt" }), "gap"], ["Page # not found", "gap"]] as const) {
      const route = { body, headers: { "content-type": "text/html; charset=UTF-8" } };
      const report = await auditUrl(ORIGIN, harness({ ...healthyRoutes(), "/llms.txt": route, "/llms-full.txt": route }).options);
      const { status: found, evidence } = byId(report, "geo.llms_txt");
      expect([body.slice(0, 20), found, /served instead of a text file/.test(evidence.observed)]).toEqual([body.slice(0, 20), status, status === "gap"]);
      if (status === "pass") expect(evidence.observed).toContain("llms-full.txt present");
    }
  });

  test("parses XML, CSV and TSV feeds", () => {
    const xml = `<?xml version="1.0"?><rss><channel><title>Store</title><item><g:id>1</g:id><g:title><![CDATA[Mug & Co]]></g:title>
<g:price>12.00 USD</g:price><g:availability>in_stock</g:availability><g:link>https://a.example/p/1</g:link><g:brand>N</g:brand>
<g:gtin>4006381333931</g:gtin><g:shipping><g:country>US</g:country><g:price>5.00 USD</g:price></g:shipping></item></channel></rss>`;
    expect(parseFeed(xml).rows).toMatchObject([
      { id: "1", title: "Mug & Co", priceAmount: "12.00", priceCurrency: "USD", shipping: "US:5.00 USD" },
    ]);
    expect(parseFeed('id,title,price\n1,"Mug, blue",HKD 380').rows[0]).toMatchObject({ title: "Mug, blue", priceCurrency: "HKD", priceAmount: "380" });
    expect(parseFeed("id\ttitle\tprice\n1\tMug\t$64").rows[0]).toMatchObject({ priceAmount: "64", priceCurrency: null });

    const report = auditFeed(xml);
    expect(report.origin).toBe("https://a.example");
    expect(report.findings.every((f) => f.pack === "commerce")).toBe(true);
    expect(byId(report, "commerce.offer_fields").status).toBe("pass");
    expect(byId(report, "commerce.return_policy").status).toBe("unknown");
  });

  test("reports conflicting duplicate feed ids", () => {
    const report = auditFeed("id,title,price,availability\n1,A,5 USD,in_stock\n1,A,6 USD,in_stock");
    expect(byId(report, "commerce.feed_consistency").status).toBe("gap");
  });

  test("compares offers only when identity and price context match", () => {
    const base = { store: "shop.example.com", sku: "1", market: "US", priceType: "regular", period: "always", tax: "excluded", currency: "USD" };
    expect(compareOffers({ page: { ...base, price: "10.00" }, feed: { ...base, price: "10" } }).price.status).toBe("match");
    expect(compareOffers({ page: { ...base, price: "10" }, schema: { ...base, price: "11" } }).price.status).toBe("conflict");
    const different = compareOffers({ page: { ...base, price: "10" }, schema: { ...base, market: "HK", price: "11" } });
    expect(different.price.status).not.toBe("conflict");
    expect(different.excluded).toEqual([{ source: "schema", reason: "market" }]);
  });
});

// ---- Adversarial input -------------------------------------------------------------

describe("hostile input stays linear", () => {
  const n = 40_000;
  const within = (ms: number, fn: () => unknown) => {
    const start = performance.now();
    fn();
    expect(performance.now() - start).toBeLessThan(ms);
  };

  test.each([
    ["unclosed tags", "<a href=".repeat(n)],
    ["unterminated quotes", `<meta content="${"<meta x='".repeat(n)}`],
    ["unclosed comments", "<!--".repeat(n)],
    ["unclosed scripts", "<script type=application/ld+json>".repeat(n)],
    ["closing tag prefixes", `<script>${"</scriptx".repeat(n)}`],
    ["nested headings", "<h1><p>".repeat(n)],
    ["angle brackets", "<".repeat(n * 4)],
    ["ampersands", "&#".repeat(n * 4)],
    ["digit runs", `<p>${"1".repeat(n * 4)}</p>`],
    ["price-like runs", `<p>${"$1,".repeat(n)}</p>`],
    ["spaced digits", `<p>${"1 234 € ".repeat(n)}${"1 234 ".repeat(n)}</p>`],
    ["one term, many pointers", `<script type="application/ld+json">${JSON.stringify([
      ...Array.from({ length: 8_000 }, () => ({ "@type": "Offer", hasMerchantReturnPolicy: { "@id": "#big" } })),
      { "@type": "MerchantReturnPolicy", "@id": "#big", days: Array(60_000).fill(0), last: "<blank>" },
    ])}</script>`],
    ["deep JSON-LD", `<script type="application/ld+json">${"[".repeat(5000)}${"]".repeat(5000)}</script>`],
  ])("HTML: %s", (_name, html) => {
    within(3000, () => auditHtml(html, { origin: ORIGIN, path: "/products/x" }));
  });

  test("feed, llms, robots and sitemap", () => {
    within(3000, () => auditFeed("<item><g:shipping>".repeat(n)));
    within(3000, () => auditFeed(`<rss>${"<item>".repeat(n)}${"</nope>".repeat(n)}`));
    within(3000, () => auditFeed(`id,title\n"${"a,".repeat(n)}`));
    within(3000, () => auditLlmsTxt("[".repeat(n * 4)));
    within(3000, () => auditLlmsTxt("](".repeat(n * 2)));
    within(3000, () => auditRobots(`User-agent: *\nDisallow: /${"*a".repeat(200)}\n`.repeat(200), { path: `/${"a".repeat(400)}b` }));
    within(3000, () => parseHtml("<loc>".repeat(n)));
  });
});

// ---- Formatters --------------------------------------------------------------------

describe("formatters", () => {
  const hostile = () =>
    auditHtml(`<title>@octocat \u001b[31m \`</title><h1>x</h1>`, { origin: ORIGIN, path: "/products/x", checkedAt: AT, target: "pages/product.html" });

  test("SARIF 2.1.0 has rules, indexed results and repository-relative locations", () => {
    const report = hostile();
    const sarif = JSON.parse(formatSarif(report));
    expect(sarif.version).toBe("2.1.0");
    expect(sarif.$schema).toContain("sarif-2.1.0");
    const { tool, results } = sarif.runs[0];
    expect(tool.driver.name).toBe("baskon-audit");
    expect(results.length).toBe(report.counts.gap);
    for (const result of results) {
      expect(tool.driver.rules[result.ruleIndex].id).toBe(result.ruleId);
      expect(["error", "warning", "note"]).toContain(result.level);
      expect(result.locations[0].physicalLocation.artifactLocation.uri).toBe("pages/product.html");
      expect(result.message.text.length).toBeGreaterThan(0);
    }
    const live = JSON.parse(formatSarif({ ...report, target: `${ORIGIN}/a b?q=1` }));
    expect(live.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri).toBe("audit-target/shop.example.com/a%20b");
  });

  test("Markdown brief groups fixes and keeps observed text inert", () => {
    const report = hostile();
    const md = formatMarkdown(report);
    expect(md).toContain("# Store audit: developer handoff");
    expect(md).toContain("- [ ] **Product JSON-LD**");
    expect(md).toContain("### Store team");
    expect(md).toContain("### JSON-LD to paste");
    // GitHub drops a bare tag, and the instruction would lose its point.
    expect(md).toContain("The shared `<head>` of your site");
    // It also joins lines, so each step needs a blank line around it.
    expect(md).toContain("for every @.\n\nReplace each `<...>`");
    expect(md).not.toContain("\u001b");
    // Every mention sits inside a code span.
    for (const line of md.split("\n")) {
      if (line.includes("@octocat") && !line.startsWith(" ")) expect(line).toMatch(/`[^`]*@octocat[^`]*`/);
    }
  });

  test("a gap in a feed is filled in the feed, so its brief holds no code for the pages", () => {
    const feed = auditFeed("id,title,price\n1,Mug,5 USD");
    const md = formatMarkdown(feed);
    expect(md).toContain("**Shipping details**");
    expect(md).toContain("Do: Fill in the shipping column");
    expect(md).toContain("Do: Give every row its price with the ISO currency code");
    expect(md).not.toContain("JSON-LD to paste");
    // On a page the same gap is filled with the code. SARIF says what to do in two places.
    const { shippingDetails, ...offers } = PRODUCT_LD.offers;
    for (const [report, advice] of [[feed, "Fill in the shipping column"], [auditHtml(page({ ld: { ...PRODUCT_LD, offers } }), { origin: ORIGIN }), "JSON-LD to paste"]] as const) {
      const { tool, results } = JSON.parse(formatSarif(report)).runs[0];
      const shipping = (x: { id?: string; ruleId?: string }) => (x.id ?? x.ruleId) === "commerce.shipping_details";
      expect([tool.driver.rules.find(shipping).help.text, results.find(shipping).message.text]).toEqual([expect.stringContaining(advice), expect.stringContaining(advice)]);
    }
  });

  test("table output strips terminal control sequences", () => {
    const table = formatTable(hostile());
    expect(table).not.toContain("\u001b");
    expect(table).toContain("seo.title_meta");
  });
});

// ---- CLI ---------------------------------------------------------------------------

async function cli(...args: string[]) {
  const proc = Bun.spawn([process.execPath, CLI, ...args], { cwd: scratch, stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { stdout, stderr, code };
}

describe("CLI", () => {
  test("lists rules as JSON", async () => {
    const { stdout, code } = await cli("rules", "--format", "json", "--packs=agentic");
    expect(code).toBe(0);
    expect(JSON.parse(stdout).map((r: { pack: string }) => r.pack)).toEqual(["agentic", "agentic"]);
  });

  test("audits a file, writes extra outputs and honors --fail-on", async () => {
    await Bun.write(join(scratch, "bad.html"), "<html><body></body></html>");
    const failing = await cli("html", "bad.html", "--fail-on", "gap", "--format=markdown", "--sarif-out", "out.sarif", "--markdown-out", "out.md");
    expect(failing.code).toBe(1);
    expect(failing.stdout).toContain("## To fix");
    expect(JSON.parse(await Bun.file(join(scratch, "out.sarif")).text()).version).toBe("2.1.0");
    expect(await Bun.file(join(scratch, "out.md")).text()).toContain("## To fix");
    expect((await cli("html", "bad.html")).code).toBe(0);
    expect((await cli("html", "bad.html", "--fail-on", "blocked")).code).toBe(0);
  });

  test("runs the offline feed, robots, llms and compare commands", async () => {
    await Bun.write(join(scratch, "feed.csv"), "id,title,price\n1,A,5 USD");
    await Bun.write(join(scratch, "robots.txt"), "User-agent: *\nDisallow:\n");
    await Bun.write(join(scratch, "llms.txt"), LLMS);
    await Bun.write(join(scratch, "offers.json"), JSON.stringify({
      page: { store: "a.example", sku: "1", market: "US", priceType: "regular", period: "always", tax: "excluded", price: "24.00", currency: "USD", stock: "in_stock" },
      feed: { store: "a.example", sku: "1", market: "US", priceType: "regular", period: "always", tax: "excluded", price: "19.00", currency: "USD", stock: "in_stock" },
    }));
    await Bun.write(join(scratch, "offers-ok.json"), JSON.stringify({
      page: { store: "a.example", sku: "1", market: "US", priceType: "regular", period: "always", tax: "excluded", price: "24.00", currency: "USD", stock: "in_stock" },
      feed: { store: "a.example", sku: "1", market: "US", priceType: "regular", period: "always", tax: "excluded", price: "24.00", currency: "USD", stock: "in_stock" },
    }));
    for (const [command, file] of [["feed", "feed.csv"], ["robots", "robots.txt"], ["llms", "llms.txt"]] as const) {
      const run = await cli(command, file, "--format", "json");
      expect([command, run.code, JSON.parse(run.stdout).mode]).toEqual([command, 0, command]);
    }
    const cmpConflict = await cli("compare", "offers.json", "--fail-on", "gap");
    expect(cmpConflict.code).toBe(1);
    expect(JSON.parse(cmpConflict.stdout).price.status).toBe("conflict");
    const cmpOk = await cli("compare", "offers-ok.json", "--fail-on", "gap");
    expect(cmpOk.code).toBe(0);
    expect(JSON.parse(cmpOk.stdout).price.status).toBe("match");
  });

  test.each([
    [[], 2],
    [["nope"], 2],
    [["check"], 2],
    [["rules", "--bogus"], 2],
    [["rules", "--format", "xml"], 2],
    [["rules", "extra"], 2],
    [["html", "missing.html"], 2],
    [["html", "x", "--fail-on", "warning"], 2],
    [["check", "http://127.0.0.1/"], 3],
    [["check", "file:///etc/passwd"], 3],
    [["--help"], 0],
  ] as Array<[string[], number]>)("exits with the right code for %j", async (args, expected) => {
    expect((await cli(...args)).code).toBe(expected);
  });

  test("check reports a blocked store and fails on blocked", async () => {
    const h = harness({ "/": { status: 403 } });
    const out: string[] = [];
    const code = await runCli(["check", ORIGIN, "--fail-on", "blocked", "--format", "json"], {
      out: (t) => void out.push(t),
      err: () => {},
      auditOptions: h.options,
    });
    expect(code).toBe(1);
    expect(JSON.parse(out.join("")).status).toBe("blocked");
  });
});

// ---- MCP ---------------------------------------------------------------------------

const rpc = (id: number, method: string, params?: unknown) => ({ jsonrpc: "2.0" as const, id, method, params });
const callText = (res: Awaited<ReturnType<typeof handleMcpRequest>>) => (res!.result!["content"] as Array<{ text: string }>)[0]!.text;

describe("MCP server", () => {
  test("initialize, ping and tools/list", async () => {
    const init = await handleMcpRequest(rpc(1, "initialize", { protocolVersion: "2025-03-26" }));
    expect(init!.result).toMatchObject({ protocolVersion: "2025-03-26", serverInfo: { name: "baskon-audit" }, capabilities: { tools: {} } });
    expect((await handleMcpRequest(rpc(2, "ping")))!.result).toEqual({});
    expect(await handleMcpRequest({ jsonrpc: "2.0", method: "notifications/initialized" })).toBeNull();
    const list = (await handleMcpRequest(rpc(3, "tools/list")))!.result!["tools"] as Array<{ name: string; annotations: Record<string, boolean> }>;
    expect(list.map((t) => t.name)).toEqual([
      "audit_url", "audit_html", "audit_robots", "audit_llms_txt", "audit_feed", "compare_offers", "list_rules", "get_registry",
    ]);
    expect(list.every((t) => t.annotations["readOnlyHint"] === true && t.annotations["destructiveHint"] === false)).toBe(true);
  });

  test("tools/call runs audits and registry reads", async () => {
    const call = (name: string, args: unknown, deps = {}) => handleMcpRequest(rpc(1, "tools/call", { name, arguments: args }), deps);
    expect(JSON.parse(callText(await call("audit_robots", { robotsTxt: "" }))).mode).toBe("robots");
    expect(JSON.parse(callText(await call("audit_html", { html: page(), origin: ORIGIN }))).mode).toBe("html");
    expect(callText(await call("audit_llms_txt", { markdown: LLMS, format: "markdown" }))).toContain("# Store audit");
    expect(JSON.parse(callText(await call("audit_feed", { feed: "id,title\n1,A" }))).mode).toBe("feed");
    const offerBase = { store: "shop.example.com", sku: "SKU-1", market: "US", priceType: "regular", period: "always", tax: "excluded", currency: "USD", stock: "in_stock" };
    const cmp = JSON.parse(callText(await call("compare_offers", { page: { ...offerBase, price: "24.00" }, feed: { ...offerBase, price: "19.00" } })));
    expect(cmp.price.status).toBe("conflict");
    expect(cmp.stock.status).toBe("match");
    // Empty input and invalid enum values degrade cleanly without throwing.
    const cmpEmpty = JSON.parse(callText(await call("compare_offers", {})));
    expect([cmpEmpty.price.status, cmpEmpty.currency.status, cmpEmpty.stock.status]).toEqual(["unknown", "unknown", "unknown"]);
    const cmpBadEnum = JSON.parse(callText(await call("compare_offers", { page: { ...offerBase, priceType: "bogus", price: "24.00" }, feed: { ...offerBase, price: "19.00" } })));
    expect(cmpBadEnum.price.status).toBe("unknown");
    expect(JSON.parse(callText(await call("list_rules", { pack: "geo" })))).toHaveLength(5);
    expect(JSON.parse(callText(await call("get_registry", {}))).protocols.schema).toBe("baskon-agentic-protocols/0.1");

    const h = harness(healthyRoutes());
    const live = JSON.parse(callText(await call("audit_url", { url: ORIGIN }, { auditOptions: h.options, runLive: <T>(fn: () => Promise<T>) => fn() })));
    expect(live.status).toBe("complete");
    expect(h.calls.every((c) => c.method === "GET")).toBe(true);
  });

  test("refuses unsafe targets and bad arguments", async () => {
    const h = harness({});
    const deps = { auditOptions: h.options, runLive: <T>(fn: () => Promise<T>) => fn() };
    const unsafe = await handleMcpRequest(rpc(1, "tools/call", { name: "audit_url", arguments: { url: "http://169.254.169.254/" } }), deps);
    expect(unsafe!.result!["isError"]).toBe(true);
    expect(h.calls).toEqual([]);
    for (const args of [{}, { robotsTxt: 5 }, { robotsTxt: "", file: "/etc/passwd" }]) {
      const res = await handleMcpRequest(rpc(1, "tools/call", { name: "audit_robots", arguments: args }));
      expect(res!.result!["isError"]).toBe(true);
    }
    for (const args of [
      { unknown: {} },
      { page: "bad" },
      { page: { extra: "nope" } },
      { page: { price: 12 } },
      { page: { sku: "x".repeat(600) } },
    ]) {
      const res = await handleMcpRequest(rpc(1, "tools/call", { name: "compare_offers", arguments: args }));
      expect(res!.result!["isError"]).toBe(true);
    }
    expect((await handleMcpRequest(rpc(1, "tools/call", { name: "write_file" })))!.error!.code).toBe(-32602);
    expect((await handleMcpRequest(rpc(1, "resources/list")))!.error!.code).toBe(-32601);
    expect((await handleMcpRequest([]))!.error!.code).toBe(-32600);
  });

  test("serializes live audits with spacing between them", async () => {
    const events: string[] = [];
    let now = 0;
    const queue = createLiveQueue(() => now, async (ms) => void events.push(`sleep ${ms}`));
    await Promise.all([
      queue(async () => void events.push("a")),
      queue(async () => void events.push("b")),
    ]);
    expect(events).toEqual(["a", "sleep 2000", "b"]);
  });

  test("reads newline and Content-Length messages split across chunks", () => {
    const got: Array<[string, boolean]> = [];
    let oversize = 0;
    const reader = createMessageReader((t, framed) => got.push([t, framed]), () => oversize++, 64);
    const framed = (body: string) => `Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`;
    const stream = `{"a":1}\n${framed('{"b":"é\n"}')}{"c":3}\r\n${framed('{"d":4}')}${"x".repeat(200)}\n${framed("y".repeat(200))}{"e":5}`;
    for (const byte of Buffer.from(stream)) reader.push(Uint8Array.of(byte));
    reader.end();
    expect(got).toEqual([['{"a":1}', false], ['{"b":"é\n"}', true], ['{"c":3}', false], ['{"d":4}', true], ['{"e":5}', false]]);
    expect(oversize).toBe(2);
  });

  test("speaks both framings over stdio", async () => {
    const proc = Bun.spawn([process.execPath, MCP], { stdin: "pipe", stdout: "pipe", stderr: "pipe" });
    const init = JSON.stringify(rpc(1, "initialize", {}));
    const call = JSON.stringify(rpc(2, "tools/call", { name: "audit_robots", arguments: { robotsTxt: "User-agent: *\nDisallow:" } }));
    proc.stdin.write(`Content-Length: ${Buffer.byteLength(init)}\r\n\r\n${init}`);
    proc.stdin.write(`${call}\nnot json\n`);
    proc.stdin.end();
    const output = await new Response(proc.stdout).text();
    expect(await proc.exited).toBe(0);
    // The framed request gets a framed answer; newline requests get newline answers.
    expect(output).toMatch(/Content-Length: \d+\r\n\r\n\{"jsonrpc":"2.0","id":1,/);
    const messages: Array<{ m: { id: number | null; result?: any; error?: { code: number } }; framed: boolean }> = [];
    const reader = createMessageReader((text, framed) => messages.push({ m: JSON.parse(text), framed }), () => {});
    reader.push(Buffer.from(output));
    reader.end();
    expect(messages.find((x) => x.m.id === 1)).toMatchObject({ framed: true });
    expect(messages.find((x) => x.m.id === 2)!.m.result.content[0].text).toContain("geo.robots_ai_bots");
    expect(messages.find((x) => x.m.id === 2)!.framed).toBe(false);
    expect(messages.some((x) => x.m.error?.code === -32700)).toBe(true);
  });
});

describe("review-hardening security & boundary regressions", () => {
  test("IPv4-first multi-IP fallback retries second validated IP on connect error and blocks special-purpose ranges", async () => {
    expect(isPublicIp("192.31.196.1")).toBe(false);
    expect(isPublicIp("192.52.193.1")).toBe(false);
    expect(isPublicIp("192.175.48.1")).toBe(false);
    expect(isPublicIp("2001:2::1")).toBe(false);
    expect(isPublicIp("2001:20::1")).toBe(false);
    expect(isPublicIp("3fff::1")).toBe(false);

    const tried: string[] = [];
    const res = await safeFetchResolved("https://dual.example/products/a", {
      resolver: async () => ["2606:2800:220:1:248:1893:25c8:1946", "93.184.216.34"],
      fetcher: async (req) => {
        tried.push(req.resolvedIp);
        if (tried.length === 1) throw new Error("connect EHOSTUNREACH");
        return new Response("ok", { status: 200 });
      },
    });
    expect(res.response.status).toBe(200);
    // IPv4 is tried first before falling back to IPv6.
    expect(tried).toEqual(["93.184.216.34", "2606:2800:220:1:248:1893:25c8:1946"]);
  });

  test("safeFetchResolved strips sensitive headers on cross-origin redirect and blocks https->http downgrade", async () => {
    const seenHeaders: Record<string, string>[] = [];
    await safeFetchResolved("https://a.example/start", {
      resolver: async () => ["93.184.216.34"],
      headers: { Authorization: "Bearer secret", Cookie: "sid=1", "User-Agent": "BaskonBot/1.0" },
      fetcher: async (req) => {
        seenHeaders.push(req.headers);
        if (req.hostname === "a.example") return new Response("", { status: 302, headers: { location: "https://b.example/end" } });
        return new Response("ok", { status: 200 });
      },
    });
    expect(seenHeaders[0]!["Authorization"]).toBe("Bearer secret");
    expect(seenHeaders[1]!["Authorization"]).toBeUndefined();
    expect(seenHeaders[1]!["Cookie"]).toBeUndefined();
    expect(seenHeaders[1]!["User-Agent"]).toBe("BaskonBot/1.0");

    await expect(
      safeFetchResolved("https://a.example/start", {
        resolver: async () => ["93.184.216.34"],
        fetcher: async () => new Response("", { status: 302, headers: { location: "http://a.example/insecure" } }),
      }),
    ).rejects.toThrow("https_downgrade");
  });

  test("isForbiddenUrl handles malformed URLs safely and blocks admin/login and nested /products/cart/add", () => {
    expect(isForbiddenUrl("not a url")).toBe(true);
    expect(isForbiddenUrl("https://shop.example/login")).toBe(true);
    expect(isForbiddenUrl("https://shop.example/wp-admin")).toBe(true);
    expect(isForbiddenUrl("https://shop.example/products/cart")).toBe(false);
    expect(isForbiddenUrl("https://shop.example/products/cart/add")).toBe(true);
  });

  test("MCP bounds live queue depth, honors notifications/cancelled, hides private IPs, validates packs, and handles Content-Type header first", async () => {
    // Queue depth cap
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const queue = createLiveQueue(() => 0, async () => {}, 2);
    const p1 = queue(() => gate);
    const p2 = queue(async () => "second");
    await expect(queue(async () => "third")).rejects.toThrow("too many pending live audits");
    release();
    await Promise.all([p1, p2]);

    // notifications/cancelled aborts active controller (typed key avoids 1 vs "1" collision)
    const controllers = new Map<string, AbortController>();
    const ac = new AbortController();
    const strAc = new AbortController();
    controllers.set("number:42", ac);
    controllers.set("string:42", strAc);
    await handleMcpRequest({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 42 } }, { activeControllers: controllers });
    expect(ac.signal.aborted).toBe(true);
    expect(strAc.signal.aborted).toBe(false);

    // UnsafeUrlError does not leak resolved private IP over MCP
    const privRes = await handleMcpRequest(
      rpc(10, "tools/call", { name: "audit_url", arguments: { url: "https://internal-dns.example/" } }),
      { auditOptions: { resolver: async () => ["10.99.88.77"] }, runLive: (fn) => fn() },
    );
    expect(privRes?.result?.["isError"]).toBe(true);
    const errText = (privRes?.result?.["content"] as Array<{ text: string }>)[0]!.text;
    expect(errText).toContain("non_public_ip");
    expect(errText).not.toContain("10.99.88.77");

    // Invalid packs rejected cleanly in readArgs without echoing arbitrary huge strings
    const badPacks = await handleMcpRequest(
      rpc(11, "tools/call", { name: "audit_html", arguments: { html: "<h1>x</h1>", packs: ["x".repeat(500)] } }),
    );
    expect(badPacks?.result?.["isError"]).toBe(true);
    expect((badPacks?.result?.["content"] as Array<{ text: string }>)[0]!.text).toContain("packs entries must be one of");

    // LSP-style Content-Type before Content-Length, even split byte-by-byte across chunks
    const got: Array<[string, boolean]> = [];
    const reader = createMessageReader((t, framed) => got.push([t, framed]), () => {});
    const body = '{"jsonrpc":"2.0","id":1,"method":"ping"}';
    const rawMsg = Buffer.from(`Content-Type: application/vscode-jsonrpc; charset=utf-8\r\nContent-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
    for (const byte of rawMsg) reader.push(Uint8Array.of(byte));
    reader.end();
    expect(got).toEqual([[body, true]]);
  });

  test("recheck regressions: IP retry cap/no-timeout-retry, unpinned_runtime rethrow, abort reason, MCP duplicate/cancel, Markdown note isolation, CLI equal outs", async () => {
    // L11: IP retries capped at 2 by default; no retry on TimeoutError; >64 DNS answers rejected
    const fiveTried: string[] = [];
    await expect(
      safeFetchResolved("https://many.example/p", {
        resolver: async () => ["93.184.216.1", "93.184.216.2", "93.184.216.3", "93.184.216.4", "93.184.216.5"],
        fetcher: async (req) => {
          fiveTried.push(req.resolvedIp);
          throw new Error("connect ECONNREFUSED");
        },
      }),
    ).rejects.toThrow("connect ECONNREFUSED");
    expect(fiveTried).toEqual(["93.184.216.1", "93.184.216.2"]);

    const timeoutTried: string[] = [];
    await expect(
      safeFetchResolved("https://slow.example/p", {
        resolver: async () => ["93.184.216.1", "93.184.216.2"],
        fetcher: async (req) => {
          timeoutTried.push(req.resolvedIp);
          const e = new Error("timed out");
          e.name = "TimeoutError";
          throw e;
        },
      }),
    ).rejects.toThrow("timed out");
    expect(timeoutTried).toEqual(["93.184.216.1"]);

    await expect(
      safeFetchResolved("https://flood.example/p", {
        resolver: async () => Array.from({ length: 65 }, (_, i) => `93.184.216.${(i % 200) + 1}`),
      }),
    ).rejects.toThrow("dns_too_many");

    // L12: unpinned_runtime rethrows unconditionally even after beforeRequest logged an entry
    await expect(
      auditUrl(ORIGIN, {
        resolver: async () => ["93.184.216.34"],
        fetcher: async () => {
          throw new UnsafeUrlError("unpinned_runtime", "Non-Bun runtimes require a custom IP-pinned SafeFetcher");
        },
      }),
    ).rejects.toMatchObject({ name: "UnsafeUrlError", reason: "unpinned_runtime" });

    // L14: abort during fetch halts with "cancelled by caller" instead of "the store did not answer"
    const ac = new AbortController();
    const cancelledReport = await auditUrl(ORIGIN, {
      resolver: async () => ["93.184.216.34"],
      signal: ac.signal,
      sleep: async () => {},
      fetcher: async (req) => {
        if (req.url.endsWith("/robots.txt")) return new Response("User-agent: *\nDisallow:\n", { status: 200 });
        ac.abort();
        throw new DOMException("Aborted", "AbortError");
      },
    });
    expect(cancelledReport.status).toBe("partial");
    expect(cancelledReport.notes.join(" ")).toContain("cancelled by caller");
    expect(cancelledReport.notes.join(" ")).not.toContain("the store did not answer");

    // L13: duplicate in-flight MCP id rejected with -32600; cancelled call returns null without clobbering
    let releaseCall!: () => void;
    const hold = new Promise<void>((r) => { releaseCall = r; });
    const liveControllers = new Map<string, AbortController>();
    const pendingCall = handleMcpRequest(
      rpc(77, "tools/call", { name: "audit_url", arguments: { url: ORIGIN } }),
      {
        activeControllers: liveControllers,
        runLive: async (fn, sig) => {
          await hold;
          if (sig?.aborted) throw new Error("aborted");
          return await fn(sig);
        },
      },
    );
    const dupRes = await handleMcpRequest(
      rpc(77, "tools/call", { name: "audit_url", arguments: { url: ORIGIN } }),
      { activeControllers: liveControllers },
    );
    expect(dupRes?.error?.code).toBe(-32600);
    await handleMcpRequest(
      { jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 77 } },
      { activeControllers: liveControllers },
    );
    releaseCall();
    expect(await pendingCall).toBeNull();
    expect(liveControllers.size).toBe(0);

    // L15 & patches advisory: Markdown notes wrap store URLs in code spans, and null-origin sitemap URLs are escaped
    const missingUrl = `${ORIGIN}/products/@octocat[click](https://evil.example)`;
    const h = harness({
      "/robots.txt": { body: `User-agent: *\nDisallow:\nSitemap: ${ORIGIN}/sitemap.xml\n` },
      "/": { body: `<html><head><title>Store</title></head><body><h1>Store</h1><a href="${missingUrl}">P</a></body></html>` },
      "/sitemap.xml": { body: `<?xml version="1.0"?><urlset><url><loc>${missingUrl}</loc></url></urlset>` },
    });
    const noteReport = await auditUrl(ORIGIN, h.options);
    const md = formatMarkdown(noteReport);
    const notesSection = md.slice(md.indexOf("## Notes"));
    expect(notesSection).toMatch(/- `Product page https:\/\/shop\.example\.com\/products\/@octocat\[click\]\(https:\/\/evil\.example\) answered HTTP 404\.`/);
    expect(buildPatches({ origin: null, platform: "Custom", sitemapUrls: ["https://a.example/s(1).xml"] }).llmsTxt).toContain("s%281%29.xml");

    // CLI advisory: rejects identical --sarif-out and --markdown-out
    const errOut: string[] = [];
    const sameOutCode = await runCli(["html", "any.html", "--sarif-out", "same.out", "--markdown-out", "same.out"], {
      out: () => {},
      err: (s) => void errOut.push(s),
    });
    expect(sameOutCode).toBe(2);
    expect(errOut.join("\n")).toContain("must be different files");
  });

  test("CLI rejects inapplicable flags on rules/compare, rejects non-object compare JSON, and prevents overwriting input file", async () => {
    const capture = async (argv: string[]) => {
      const out: string[] = [];
      const err: string[] = [];
      const code = await runCli(argv, { out: (s) => void out.push(s), err: (s) => void err.push(s) });
      return { code, out: out.join("\n"), err: err.join("\n") };
    };
    expect((await capture(["rules", "--packs", "seo,bogus"])).code).toBe(2);
    expect((await capture(["rules", "--sarif-out", "out.sarif"])).code).toBe(2);
    expect((await capture(["compare", "dummy.json", "--fail-on", "blocked"])).code).toBe(2);
    const tmp = join(tmpdir(), `baskon-audit-cli-guard-${Date.now()}.json`);
    await Bun.write(tmp, "123");
    try {
      expect((await capture(["compare", tmp])).code).toBe(2);
      expect((await capture(["html", tmp, "--sarif-out", tmp])).code).toBe(2);
    } finally {
      await rm(tmp, { force: true });
    }
  });
});

// ---- Package export contract & LF hygiene ------------------------------------------

describe("package export contract and LF hygiene", () => {
  const repoRoot = join(import.meta.dir, "..");

  async function listFiles(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const out: string[] = [];
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        out.push(...(await listFiles(full)));
      } else if (entry.isFile()) {
        out.push(full);
      }
    }
    return out;
  }

  test("package metadata and self-referenced subpath exports resolve cleanly", () => {
    expect(pkg.name).toBe("@baskon/audit");
    expect(pkg.types).toBe("./src/index.ts");
    expect(selfPkg.name).toBe("@baskon/audit");
    expect(selfRoot.VERSION).toBe(VERSION);
    expect(selfRoot.auditHtml).toBe(auditHtml);
    expect(selfRegistry.AI_BOTS).toBe(AI_BOTS);
    expect(selfMcp.handleMcpRequest).toBe(handleMcpRequest);
    expect(selfCompare.compareOffers).toBe(compareOffers);
    expect(selfPatches.buildPatches).toBe(buildPatches);
    expect(selfHtml.parseHtml).toBe(parseHtml);
    expect(selfHtmlSrc.parseHtml).toBe(parseHtml);
    expect(typeof selfSeo.seoPack).toBe("function");
    expect(selfAiBotsJson.bots.length).toBe(AI_BOTS.length);
    expect(selfRulesJson.rules.length).toBe(RULES.length);
    expect(selfPlatformsJson.platforms.length).toBe(PLATFORMS.length);
    expect(selfProtocolsJson.name).toBe(AGENTIC_PROTOCOLS.name);
  });

  test("every src/*.ts and registry/*.json file maps through package.json exports to an existing target", async () => {
    const exportsMap = pkg.exports as Record<string, string | { types?: string; default?: string }>;
    const resolveTarget = (subpath: string): string | null => {
      const exact = exportsMap[subpath];
      if (exact) {
        return typeof exact === "string" ? exact : (exact.default ?? exact.types ?? null);
      }
      for (const [pattern, value] of Object.entries(exportsMap)) {
        const star = pattern.indexOf("*");
        if (star === -1) continue;
        const prefix = pattern.slice(0, star);
        const suffix = pattern.slice(star + 1);
        if (subpath.startsWith(prefix) && subpath.endsWith(suffix) && subpath.length >= prefix.length + suffix.length) {
          const match = subpath.slice(prefix.length, subpath.length - suffix.length);
          const rawTarget = typeof value === "string" ? value : (value.default ?? value.types ?? "");
          return rawTarget.replace("*", match);
        }
      }
      return null;
    };

    const srcFiles = (await listFiles(join(repoRoot, "src"))).filter((f) => f.endsWith(".ts"));
    expect(srcFiles.length).toBeGreaterThan(0);
    for (const file of srcFiles) {
      const rel = relative(repoRoot, file).replaceAll("\\", "/");
      const target = resolveTarget(`./${rel}`);
      expect(target, `missing export for ./${rel}`).toBe(`./${rel}`);
      expect(await Bun.file(join(repoRoot, target!)).exists()).toBe(true);
    }

    const registryFiles = (await listFiles(join(repoRoot, "registry"))).filter((f) => f.endsWith(".json"));
    expect(registryFiles.length).toBeGreaterThan(0);
    for (const file of registryFiles) {
      const rel = relative(repoRoot, file).replaceAll("\\", "/");
      const target = resolveTarget(`./${rel}`);
      expect(target, `missing export for ./${rel}`).toBe(`./${rel}`);
      expect(await Bun.file(join(repoRoot, target!)).exists()).toBe(true);
    }
  });

  test("source, registry, test, governance, and core config files use LF line endings", async () => {
    const dirs = ["src", "registry", "tests", ".harness", "spec"];
    const files = [
      join(repoRoot, "package.json"),
      join(repoRoot, "tsconfig.json"),
      join(repoRoot, ".gitattributes"),
      join(repoRoot, "LICENSE"),
    ];
    for (const dir of dirs) {
      files.push(...(await listFiles(join(repoRoot, dir))));
    }
    const crlfFiles: string[] = [];
    for (const file of files) {
      const bytes = new Uint8Array(await readFile(file));
      if (bytes.includes(0x0d)) {
        crlfFiles.push(relative(repoRoot, file).replaceAll("\\", "/"));
      }
    }
    expect(crlfFiles).toEqual([]);
  });
});
